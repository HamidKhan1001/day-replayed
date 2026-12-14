// Generates a fully synthetic demo event: invented people, invented rooms, drawn "photos". No real data.
import sharp from 'sharp';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';

let seed = 20240615; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const pick = a => a[Math.floor(rnd() * a.length)];
const out = 'public/demo'; rmSync(out, { recursive: true, force: true }); mkdirSync(out + '/photos', { recursive: true }); mkdirSync(out + '/thumbs', { recursive: true });

const rooms = [
  { id: 'lobby', name: 'Registration', x: 20, y: 20, w: 220, h: 170, hue: 35 },
  { id: 'main', name: 'Main Auditorium', x: 260, y: 20, w: 480, h: 250, hue: 20 },
  { id: 'cafe', name: 'Chai Corner', x: 760, y: 20, w: 220, h: 170, hue: 45 },
  { id: 'a', name: 'Hall A', x: 20, y: 210, w: 220, h: 170, hue: 200 },
  { id: 'b', name: 'Hall B', x: 20, y: 400, w: 220, h: 180, hue: 260 },
  { id: 'work', name: 'Workshop Lab', x: 260, y: 290, w: 230, h: 290, hue: 150 },
  { id: 'expo', name: 'Sponsor Booths', x: 510, y: 290, w: 230, h: 290, hue: 330 },
  { id: 'terr', name: 'Lawn', x: 760, y: 210, w: 220, h: 370, hue: 100 },
];
const first = 'Ahmad Bilal Danish Faisal Hamza Ibrahim Junaid Kamran Luqman Mansoor Nauman Omer Qasim Rehan Sami Talha Usman Waqar Yasir Zeeshan Aiman Areeba Dua Fatima Hira Iqra Maryam Noor Rabia Sana Sidra Zainab Hassan Ismail Rizwan Shahid Tariq Wasim Adnan Haris'.split(' ');
const last = 'Khan Afridi Yousafzai Shinwari Orakzai Marwat Khattak Mohmand Bangash Durrani Wazir Tareen Swati Mehsud Gul Shah Jan Ali Ahmad Rehman'.split(' ');
const colors = ['#f2a33a', '#7fd1ae', '#8fb4ff', '#ff8a7a', '#d0a6ff', '#ffd36e', '#6fd3e8', '#e6a0c8'];
const people = first.slice(0, 44).map((f, i) => ({ id: 'p' + i, name: f + ' ' + last[(i * 7 + (i >> 2)) % last.length], color: colors[i % colors.length] }));

// schedule: [from, to, rooms people choose from]
const slots = [[540, 570, ['lobby', 'cafe']], [570, 640, ['main']], [640, 660, ['cafe', 'expo', 'lobby']], [660, 730, ['a', 'b', 'work']],
  [730, 810, ['cafe', 'terr', 'expo']], [810, 880, ['a', 'b', 'work', 'main']], [880, 905, ['cafe', 'expo']], [905, 970, ['a', 'b', 'work']],
  [970, 1040, ['main']], [1040, 1080, ['terr', 'lobby', 'cafe']]];
const caps = ['Opening keynote, hall already full','Registration line, moving fast','Chai break, the real networking','Workshop lab, laptops everywhere','Sponsor booth, swag table','Q&A, hands up all over','Between sessions on the lawn','Back row, still taking notes','Hallway conversation that ran long','Last session of the day'];

const where = people.map(() => slots.map(s => pick(s[2])));       // each person's room per slot
const photos = []; let n = 0;
for (let si = 0; si < slots.length; si++) {
  const [a, b] = slots[si], count = Math.round((b - a) / 5);
  for (let k = 0; k < count; k++) {
    const t = Math.round(a + (k + rnd()) * (b - a) / count), room = pick([...new Set(people.map((_, i) => where[i][si]))]);
    const here = people.filter((_, i) => where[i][si] === room); if (here.length < 2) continue;
    const ppl = [...here].sort(() => rnd() - .5).slice(0, 2 + Math.floor(rnd() * 3)).map(p => p.id);
    photos.push({ id: 'ph' + n, file: `d${String(n).padStart(3, '0')}.jpg`, t, room, people: ppl, caption: pick(caps) }); n++;
  }
}
const R = Object.fromEntries(rooms.map(r => [r.id, r]));
const svg = (ph, w, h) => {
  const hue = R[ph.room].hue, r = (a, b) => a + rnd() * (b - a);
  const bokeh = Array.from({ length: 22 }, () => `<circle cx="${r(0, w)}" cy="${r(0, h * .6)}" r="${r(14, 60)}" fill="hsl(${(hue + r(-40, 60) + 360) % 360} 80% ${r(45, 70)}%)" opacity="${r(.15, .5)}"/>`).join('');
  const crowd = Array.from({ length: 11 }, (_, i) => { const x = (i + .5) * w / 11 + r(-20, 20), y = h * r(.68, .86), rr = r(34, 52), tone = Math.floor(r(8, 26));
    return `<ellipse cx="${x}" cy="${y + rr * 1.9}" rx="${rr * 1.7}" ry="${rr * 1.5}" fill="hsl(${hue} 20% ${tone}%)"/><ellipse cx="${x}" cy="${y}" rx="${rr * .75}" ry="${rr * .9}" fill="hsl(${r(15, 35)} 30% ${Math.floor(r(6, 18))}%)"/>`; }).join('');
  const glow = `<rect x="${w * r(.25, .5)}" y="${h * .3}" width="${w * .3}" height="${h * .22}" fill="hsl(${(hue + 20) % 360} 90% 78%)" opacity=".85" filter="url(#s)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue} 45% 14%)"/><stop offset="1" stop-color="hsl(${(hue + 30) % 360} 40% 30%)"/></linearGradient><filter id="b"><feGaussianBlur stdDeviation="14"/></filter><filter id="s"><feGaussianBlur stdDeviation="6"/></filter><filter id="n"><feTurbulence baseFrequency=".9" numOctaves="2" seed="${Math.floor(r(1, 99))}"/><feColorMatrix values="0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .22 0"/></filter></defs><rect width="${w}" height="${h}" fill="url(#g)"/><g filter="url(#b)">${bokeh}</g>${glow}<g filter="url(#s)" opacity=".92">${crowd}</g><rect width="${w}" height="${h}" filter="url(#n)"/></svg>`;
};
for (const ph of photos) { const s = Buffer.from(svg(ph, 1000, 667));
  await sharp(s).jpeg({ quality: 80 }).toFile(`${out}/photos/${ph.file}`); await sharp(s).resize(320).jpeg({ quality: 70 }).toFile(`${out}/thumbs/${ph.file}`); }

writeFileSync(out + '/event.json', JSON.stringify({ name: 'Sample conference', date: 'invented people · generated images', start: 540, end: 1080, rooms, people, photos }));
console.log(`demo: ${people.length} people, ${photos.length} photos`);
