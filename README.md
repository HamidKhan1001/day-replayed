# The Day, Replayed

Replay a conference as a floor plan: people drift between rooms, photos appear where they were taken, and each person gets their own route, the people in their frames, and their **near misses** (same room, same time, never in one photo).

The public demo uses **invented people and drawn photos**. Real photos are never committed here.

```
npm install
npm run demo        # synthetic data -> public/demo
npm run dev
```

## Using real photos
1. Put photos in `inbox/` and fill `inbox/photos.csv` (`file,room,people,caption`), edit `inbox/rooms.json`.
2. `npm run build:data` resizes, strips metadata (incl. GPS), writes gitignored `public/event/`.
3. `npm run build`, then deploy `dist/` somewhere that is not this public repo (e.g. Cloudflare Pages direct upload).

Only include people who agreed to appear. Presence is *inferred* from photos, so the app says "around", not "exactly".
