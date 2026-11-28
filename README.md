# Trail Menu

A browsable catalog of Southwest Peaks and Trails, the trails in and around Doña Ana county, grouped by area in deck order.

Each trail keeps the drive time, vehicle access, fee, time on trail, and notes, plus its photos. The Whaling list is its own page. Difficulty uses the deck’s four marks: green circle, blue square, white diamond, and doubled diamond.

The catalog page opens with a map of every trailhead in the current filter. A pin uses the trail’s lowest mark, with a white stroke. Selecting it opens the same drive, vehicle, fee, and time facts as the trail card. Layers, location, and full screen sit at the bottom right. Map tiles are Esri’s, so the page needs a network connection to draw the ground.

## Run locally

```bash
npm install
npm run dev
```

Open the URL Next prints. Production files are a static export:

```bash
npm run build
npm run preview
```

`npm run preview` serves the `out/` directory with Wrangler Pages.

## Cloudflare Pages

The production site is [https://trail-menu.pages.dev](https://trail-menu.pages.dev), project `trail-menu` on the `sgpowers77@gmail.com` account. [`wrangler.jsonc`](wrangler.jsonc) points Pages at the static export in `out/`.

Deploy again from a machine that is already logged in to Cloudflare:

```bash
npm run deploy
```

The Cloudflare MCP server for this project is in [`.cursor/mcp.json`](.cursor/mcp.json) at `https://mcp.cloudflare.com/mcp`. Cursor asks for Cloudflare OAuth the first time that server is used.
