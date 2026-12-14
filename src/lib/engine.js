// Pure functions: turn "photos with a time, a room and some people" into positions, routes and near misses.

export const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };
export const fmt = m => { const h = Math.floor(m / 60), mm = Math.floor(m % 60); return String(h).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); };
const TRAVEL = 8;      // minutes spent walking between rooms before the next sighting
const LINGER = 45;     // how long someone is assumed to stay after their last sighting
const EARLY = 30;      // how early someone is assumed to be in the room of their next sighting
const MAXGAP = 150;    // above this gap between sightings we only show people near a sighting
const WINDOW = 15;     // a sighting puts you "in that room" for +/- this many minutes (near-miss logic)

export function prepare(ev) {
  const rooms = Object.fromEntries(ev.rooms.map(r => [r.id, { ...r, cx: r.x + r.w / 2, cy: r.y + r.h / 2 }]));
  const PAL = ['#1b1a17', '#d9482b', '#2a5d5a', '#b07d12', '#4b3f8f', '#8a3b52'];
  const people = Object.fromEntries(ev.people.map(p => [p.id, { ...p, color: PAL[Math.floor(hash(p.id + 'c') * PAL.length)], sight: [] }]));
  const photos = [...ev.photos].sort((a, b) => a.t - b.t);
  for (const ph of photos) for (const pid of ph.people) people[pid]?.sight.push({ t: ph.t, room: ph.room, photo: ph.id });
  for (const p of Object.values(people)) p.sight.sort((a, b) => a.t - b.t);
  const byId = Object.fromEntries(photos.map(p => [p.id, p]));
  return { ev, rooms, people, photos, byId, start: ev.start ?? 540, end: ev.end ?? 1080 };
}

/** Where is this person at minute t? -> {a: roomId, b: roomId, k: 0..1} or null when we have no evidence. */
export function presence(p, t) {
  const s = p.sight; if (!s.length) return null;
  let prev = null, next = null;
  for (const x of s) { if (x.t <= t) prev = x; else { next = x; break; } }
  if (prev && next) {
    const gap = next.t - prev.t;
    if (gap > MAXGAP && t - prev.t > LINGER && next.t - t > EARLY) return null;
    if (prev.room === next.room) return { a: prev.room, b: prev.room, k: 0 };
    const k = Math.min(1, Math.max(0, (t - (next.t - TRAVEL)) / TRAVEL));
    return { a: prev.room, b: next.room, k };
  }
  if (prev) return t - prev.t <= LINGER ? { a: prev.room, b: prev.room, k: 0 } : null;
  if (next) return next.t - t <= EARLY ? { a: next.room, b: next.room, k: 0 } : null;
  return null;
}

/** Where a person stands inside a room (stable per person, so the crowd keeps its shape). */
export function slot(p, room, sec = 0) {
  const a = hash(p.id + room.id) * Math.PI * 2, r = 0.12 + 0.88 * Math.sqrt(hash(room.id + p.id));
  const wob = sec ? Math.sin(sec * 0.7 + hash(p.id) * 9) * 3 : 0, wob2 = sec ? Math.cos(sec * 0.6 + hash(p.id) * 5) * 3 : 0;
  return { x: room.cx + Math.cos(a) * r * room.w * 0.38 + wob, y: room.cy + Math.sin(a) * r * room.h * 0.34 + wob2 };
}

export function route(p) {
  const out = [];
  for (const s of p.sight) { const last = out[out.length - 1]; if (last && last.room === s.room) last.to = s.t; else out.push({ room: s.room, from: s.t, to: s.t }); }
  return out;
}

export function coStars(model, pid) {
  const n = {};
  for (const ph of model.photos) if (ph.people.includes(pid)) for (const q of ph.people) if (q !== pid) n[q] = (n[q] || 0) + 1;
  return Object.entries(n).sort((a, b) => b[1] - a[1]).map(([id, c]) => ({ id, c }));
}

/** People who were in the same room around the same time as you, but never in the same photo. */
export function nearMisses(model, pid, limit = 6) {
  const me = model.people[pid]; if (!me) return [];
  const shared = new Set(); for (const ph of model.photos) if (ph.people.includes(pid)) ph.people.forEach(q => shared.add(q));
  const out = [];
  for (const q of Object.values(model.people)) {
    if (q.id === pid || shared.has(q.id)) continue;
    let best = null, n = 0;
    for (const a of me.sight) for (const b of q.sight) {
      if (a.room !== b.room) continue; const dt = Math.abs(a.t - b.t); if (dt > WINDOW) continue;
      n++; if (!best || dt < best.dt) best = { room: a.room, t: Math.round((a.t + b.t) / 2), dt };
    }
    if (best) out.push({ id: q.id, ...best, n });
  }
  return out.sort((x, y) => y.n - x.n || x.dt - y.dt).slice(0, limit);
}
