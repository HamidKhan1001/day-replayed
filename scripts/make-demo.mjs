// Generates a fully synthetic demo event: invented people, invented rooms, drawn "photos". No real data.
import sharp from 'sharp';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';

let seed = 20240615; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const pick = a => a[Math.floor(rnd() * a.length)];
const out = 'public/demo'; rmSync(out, { recursive: true, force: true }); mkdirSync(out + '/photos', { recursive: true }); mkdirSync(out + '/thumbs', { recursive: true });

const rooms = [
  { id: 'lobby', name: 'Lobby', x: 20, y: 20, w: 220, h: 170, hue: 35 },
  { id: 'main', name: 'Main Hall', x: 260, y: 20, w: 480, h: 250, hue: 20 },
  { id: 'cafe', name: 'Café', x: 760, y: 20, w: 220, h: 170, hue: 45 },
  { id: 'a', name: 'Track A', x: 20, y: 210, w: 220, h: 170, hue: 200 },
  { id: 'b', name: 'Track B', x: 20, y: 400, w: 220, h: 180, hue: 260 },
  { id: 'work', name: 'Workshop', x: 260, y: 290, w: 230, h: 290, hue: 150 },
  { id: 'expo', name: 'Expo', x: 510, y: 290, w: 230, h: 290, hue: 330 },
  { id: 'terr', name: 'Terrace', x: 760, y: 210, w: 220, h: 370, hue: 100 },
];
const first = 'Ada Bram Cleo Dara Elio Faye Gus Hana Ivo Juno Kai Lena Milo Nia Omar Pia Quin Rhea Sol Tess Uri Vera Wren Xia Yuri Zane Amos Beck Cato Dina'.split(' ');
const last = 'Alder Birch Cove Dune Ember Fenn Glade Heath Isle Jett Knoll Lark Moss Nettle Oak Pike Quill Reed Sage Thorn'.split(' ');
const colors = ['#f2a33a', '#7fd1ae', '#8fb4ff', '#ff8a7a', '#d0a6ff', '#ffd36e', '#6fd3e8', '#e6a0c8'];
const people = first.map((f, i) => ({ id: 'p' + i, name: f + ' ' + last[(i * 7) % last.length], color: colors[i % colors.length] }));

// schedule: [from, to, rooms people choose from]
const slots = [[540, 570, ['lobby', 'cafe']], [570, 640, ['main']], [640, 660, ['cafe', 'expo', 'lobby']], [660, 730, ['a', 'b', 'work']],
  [730, 810, ['cafe', 'terr', 'expo']], [810, 880, ['a', 'b', 'work', 'main']], [880, 905, ['cafe', 'expo']], [905, 970, ['a', 'b', 'work']],
  [970, 1040, ['main']], [1040, 1080, ['terr', 'lobby', 'cafe']]];
const caps = ['The line for coffee was the real keynote','Someone found the good stickers','Demo gods were kind this time','"One quick question" (it was not)','Group shot, mid-blink','Hallway track, best track','The wifi password, finally','Golden hour on the terrace','Debugging together, out loud','Slides: 3 minutes. Q&A: 30','Charging-cable diplomacy','Lanyards everywhere'];

const where = people.map(() => slots.map(s => pick(s[2])));       // each person's room per slot
const photos = []; let n = 0;
for (let si = 0; si < slots.length; si++) {
  const [a, b] = slots[si], count = Math.round((b - a) / 9);
  for (let k = 0; k < count; k++) {
    const t = Math.round(a + (k + rnd()) * (b - a) / count), room = pick([...new Set(people.map((_, i) => where[i][si]))]);
    const here = people.filter((_, i) => where[i][si] === room); if (here.length < 2) continue;
    const ppl = [...here].sort(() => rnd() - .5).slice(0, 2 + Math.floor(rnd() * 3)).map(p => p.id);
    photos.push({ id: 'ph' + n, file: `d${String(n).padStart(3, '0')}.jpg`, t, room, people: ppl, caption: pick(caps) }); n++;
  }
}
const R = Object.fromEntries(rooms.map(r => [r.id, r]));
const svg = (ph, w, h) => {
  const hue = R[ph.room].hue, dots = ph.people.map((_, i) => {
    const x = w * (.2 + .6 * ((i + .5) / ph.people.length)) + (rnd() - .5) * 30, y = h * (.55 + rnd() * .1), r = h * (.09 + rnd() * .03);
    return `<circle cx="${x}" cy="${y - r * 1.6}" r="${r * .6}" fill="hsl(${(hue + 30 + i * 40) % 360} 35% 78%)"/><rect x="${x - r}" y="${y - r}" width="${r * 2}" height="${h}" rx="${r}" fill="hsl(${(hue + i * 55) % 360} 40% 30%)"/>`; }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 45% 22%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360} 50% 10%)"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/>${dots}<text x="${w * .04}" y="${h * .1}" font-family="monospace" font-size="${h * .045}" fill="#fff" fill-opacity=".6">DEMO · ${R[ph.room].name.toUpperCase()}</text></svg>`;
};
for (const ph of photos) { const s = Buffer.from(svg(ph, 1000, 667));
  await sharp(s).jpeg({ quality: 80 }).toFile(`${out}/photos/${ph.file}`); await sharp(s).resize(320).jpeg({ quality: 70 }).toFile(`${out}/thumbs/${ph.file}`); }

writeFileSync(out + '/event.json', JSON.stringify({ name: 'Demo DevFest', date: 'Invented people, drawn photos', start: 540, end: 1080, rooms, people, photos }));
console.log(`demo: ${people.length} people, ${photos.length} photos`);
