// Encode photos in trails/*/cover and trails/*/Cover and use them as
// the cover for the matching catalog trail. Other gallery photos stay
// in their current order.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const repoRoot = path.resolve(import.meta.dirname, "..");
const sourceRoot = "D:\\_HikeMenu\\trails";
const webRoot = "D:\\_HikeMenu\\web\\trails";
const manifestPath = "D:\\_HikeMenu\\web\\trails-manifest.json";
const catalogPath = path.join(repoRoot, "data", "catalog.json");
const photoRoot = path.join(repoRoot, "public", "photos");

const slugForFolder = {
  "dona-ana-high-point": "high-point",
};

const imageExts = new Set([".jpg", ".jpeg", ".png", ".webp"]);

function walkCovers(dir, rel = "", found = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const childRel = rel ? `${rel}/${entry.name}` : entry.name;
    const child = path.join(dir, entry.name);
    if (!entry.isDirectory()) continue;
    if (/^cover$/i.test(entry.name)) found.push({ dir: child, rel: childRel, coverName: entry.name });
    else walkCovers(child, childRel, found);
  }
  return found;
}

function catalogSlug(rel) {
  const parents = rel.split("/").slice(0, -1).join("/");
  if (parents.toLowerCase() === "ruby-mine/southern-comfort") return "southern-comfort-wall";
  const top = parents.split("/")[0];
  return slugForFolder[top] ?? top;
}

function captionFromFile(file) {
  const base = path.parse(file).name;
  if (/^(img|dsc|pxl)[_-]?\d+$/i.test(base)) return null;
  if (/^\d{8}[_-]?\d{4,6}$/.test(base)) return null;
  const words = base
    .replace(/[_-]+/g, " ")
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replace(/([A-Za-z])(\d)/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
  if (!/[a-z]/i.test(words)) return null;
  return words.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function magick(input, output) {
  return new Promise((resolve, reject) => {
    const args = [
      input,
      "-auto-orient",
      "-resize",
      "3840x3840>",
      "-quality",
      "88",
      "-define",
      "webp:method=6",
      "-define",
      "webp:use-sharp-yuv=true",
      "-write",
      output,
      "-format",
      "%w %h",
      "info:",
    ];
    const child = spawn("magick", args, { windowsHide: true });
    let out = "";
    let err = "";
    child.stdout.on("data", (chunk) => {
      out += chunk;
    });
    child.stderr.on("data", (chunk) => {
      err += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(err || `magick exited ${code} for ${input}`));
        return;
      }
      const [width, height] = out.trim().split(/\s+/).map(Number);
      if (!width || !height) {
        reject(new Error(`magick gave no size for ${input}: ${out}`));
        return;
      }
      resolve({ width, height, bytes: fs.statSync(output).size });
    });
  });
}

async function pool(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

const raw = fs.readFileSync(catalogPath, "utf8");
const newline = raw.includes("\r\n") ? "\r\n" : "\n";
const catalog = JSON.parse(raw);
const trails = new Map();
for (const area of catalog.areas) {
  for (const trail of area.trails) trails.set(trail.slug, trail);
}

const jobs = [];
const skipped = [];
for (const cover of walkCovers(sourceRoot)) {
  const slug = catalogSlug(cover.rel);
  const files = fs
    .readdirSync(cover.dir)
    .filter((name) => imageExts.has(path.extname(name).toLowerCase()))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true, sensitivity: "base" }));
  if (!trails.has(slug)) {
    skipped.push({ rel: cover.rel, reason: files.length ? "no catalog trail" : "empty", files: files.length });
    continue;
  }
  if (!files.length) {
    skipped.push({ rel: cover.rel, reason: "empty", slug });
    continue;
  }
  for (const file of files) {
    const webpName = `${path.parse(file).name}.webp`;
    const manifestFile = `${cover.rel}/${webpName}`;
    jobs.push({
      slug,
      coverName: cover.coverName,
      source: path.join(cover.dir, file),
      webpName,
      manifestFile,
      manifestFolder: cover.rel.split("/")[0],
      webOut: path.join(webRoot, ...manifestFile.split("/")),
      publicOut: path.join(photoRoot, slug, cover.coverName, webpName),
    });
  }
}

const encoded = await pool(jobs, 4, async (job) => {
  fs.mkdirSync(path.dirname(job.webOut), { recursive: true });
  fs.mkdirSync(path.dirname(job.publicOut), { recursive: true });
  const info = await magick(job.source, job.webOut);
  fs.copyFileSync(job.webOut, job.publicOut);
  return { ...job, ...info };
});

let nextSlide = 0;
function noteSlides(slides) {
  for (const slide of slides ?? []) nextSlide = Math.max(nextSlide, slide.slide || 0);
}
for (const area of catalog.areas) {
  noteSlides(area.slides);
  for (const trail of area.trails) noteSlides(trail.slides);
}
noteSlides(catalog.legend?.slides);
noteSlides(catalog.whaling?.slides);

const bySlug = new Map();
for (const item of encoded) {
  const list = bySlug.get(item.slug) ?? [];
  list.push(item);
  bySlug.set(item.slug, list);
}

function baseOf(file) {
  return path.parse(file).name.toLowerCase();
}

const changes = [];
for (const [slug, items] of bySlug) {
  const trail = trails.get(slug);
  const previous = trail.slides[0]?.src ?? null;
  const coverSlides = items.map((item) => {
    const caption = captionFromFile(item.webpName);
    const existing = trail.slides.find((slide) => baseOf(slide.src) === baseOf(item.webpName));
    return {
      slide: existing?.slide ?? ++nextSlide,
      src: `/photos/${slug}/${item.coverName}/${item.webpName}`,
      alt: caption ? `${trail.name} — ${caption}` : trail.name,
      caption,
      width: item.width,
      height: item.height,
    };
  });
  const coverBases = new Set(coverSlides.map((slide) => baseOf(slide.src)));
  const rest = trail.slides.filter((slide) => !coverBases.has(baseOf(slide.src)));
  trail.slides = [...coverSlides, ...rest];
  changes.push({ slug, from: previous, to: trail.slides[0].src, added: coverSlides.length });
}

for (const area of catalog.areas) {
  const lead = area.trails.find((trail) => bySlug.has(trail.slug) && trail.slides.length);
  if (!lead || !area.slides?.[0]) continue;
  const firstChanged = area.trails.find((trail) => trail.slides?.length);
  if (!firstChanged || firstChanged.slug !== lead.slug) continue;
  area.slides[0].src = lead.slides[0].src;
  area.slides[0].width = lead.slides[0].width;
  area.slides[0].height = lead.slides[0].height;
}

let text = JSON.stringify(catalog, null, 2) + "\n";
if (newline === "\r\n") text = text.replace(/\n/g, "\r\n");
fs.writeFileSync(catalogPath, text);

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const manifestTrails = new Map(manifest.trails.map((trail) => [trail.slug, trail]));
for (const item of encoded) {
  const entry = manifestTrails.get(item.manifestFolder);
  if (!entry) continue;
  entry.images = entry.images.filter((image) => image.file !== item.manifestFile);
  entry.images.push({
    file: item.manifestFile,
    width: item.width,
    height: item.height,
    bytes: item.bytes,
  });
  entry.count = entry.images.length;
}
manifest.encoded = manifest.trails.reduce((sum, trail) => sum + trail.images.length, 0);
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");

const bytes = encoded.reduce((sum, item) => sum + item.bytes, 0);
console.log(
  JSON.stringify(
    {
      changes,
      skipped,
      photos: encoded.length,
      megabytes: Math.round((bytes / 1024 / 1024) * 10) / 10,
    },
    null,
    2,
  ),
);
