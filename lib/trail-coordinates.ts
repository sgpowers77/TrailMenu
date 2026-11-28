// Trailhead positions for the catalog map. Decimal pairs are the published
// pins. The rest are the place named in the trailhead list.

export type LngLat = {
  lng: number;
  lat: number;
};

export const trailCoordinates: Record<string, LngLat> = {
  "a-mountain": { lng: -106.69802, lat: 32.29304 },
  "dripping-springs": { lng: -106.57388, lat: 32.32256 },
  "hermit-cave": { lng: -106.57388, lat: 32.32256 },
  "fillmore-canyon": { lng: -106.57388, lat: 32.32256 },
  "juniper-saddle": { lng: -106.57388, lat: 32.32256 },
  "organ-needle": { lng: -106.57388, lat: 32.32256 },
  soledad: { lng: -106.5918, lat: 32.3067 },
  "bar-mountain": { lng: -106.5918, lat: 32.3067 },
  "south-ridge": { lng: -106.5918, lat: 32.3067 },
  "ruby-mine": { lng: -106.6145198, lat: 32.3647661 },
  "southern-comfort-wall": { lng: -106.6145198, lat: 32.3647661 },
  "achenbach-canyon": { lng: -106.6019126, lat: 32.2877522 },
  "slot-canyon": { lng: -106.8964438, lat: 32.4452689 },
  "baylor-pass-west": { lng: -106.6141, lat: 32.3914 },
  "baylor-pass-east": { lng: -106.5567608, lat: 32.36666667 },
  "pine-tree-trail": { lng: -106.5567608, lat: 32.36666667 },
  "picacho-peak": { lng: -106.88195, lat: 32.33287 },
  "high-point": { lng: -106.789952, lat: 32.458765 },
  "dona-ana-peak": { lng: -106.789952, lat: 32.458765 },
  arches: { lng: -106.8455192, lat: 32.4399953 },
  "radio-hill": { lng: -106.771259, lat: 32.4097427 },
  "frog-mountain": { lng: -106.6101773, lat: 32.1869555 },
  "discovery-site": { lng: -106.89902, lat: 32.37026 },
  "robledo-ridgeline": { lng: -106.89902, lat: 32.37026 },
  "la-llorona-trail": { lng: -106.8247, lat: 32.31112 },
  // North of La Llorona. The listed street address did not geocode.
  "outfall-channel-trail": { lng: -106.822, lat: 32.328 },
  "la-mesilla-del-norte": { lng: -106.8223366, lat: 32.2643598 },
  "triviz-trail": { lng: -106.76747, lat: 32.343975 },
  "university-trail": { lng: -106.748579, lat: 32.285168 },
  "aden-crater": { lng: -107.05855, lat: 32.07032 },
  "b-36-wreck": { lng: -106.5000008, lat: 31.8077772 },
  "aquatic-dwellings": { lng: -105.8602633, lat: 32.9461723 },
  "osha-trail": { lng: -105.74337, lat: 32.95999 },
  // Cloudcroft area. This trail has no trailhead in the deck.
  "boundary-trail": { lng: -105.752, lat: 32.964 },
  "horse-ridge": { lng: -105.8853066, lat: 32.9484329 },
  "ortega-peak": { lng: -105.8853066, lat: 32.9484329 },
};
