// Turns inbox/ (your real photos + a CSV) into public/event/ (resized, metadata-stripped, gitignored).
import sharp from 'sharp'; import exifr from 'exifr';
import { readFileSync, mkdirSync, writeFileSync, rmSync, statSync, existsSync } from 'node:fs';
const csvPath = 'inbox/photos.csv'; if (!existsSync(csvPath)) { console.error('Missing inbox/photos.csv (see inbox/photos.template.csv)'); process.exit(1); }
const meta = JSON.parse(readFileSync('inbox/rooms.json', 'utf8'));
const out = 'public/event'; rmSync(out, { recursive: true, force: true }); mkdirSync(out + '/photos', { recursive: true }); mkdirSync(out + '/thumbs', { recursive: true });
const rows = readFileSync(csvPath, 'utf8').split(/\r?\n/).slice(1).filter(Boolean).map(l => { const c = l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map(x => x.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"')); return { file: c[0], room: c[1], people: (c[2] || '').split(';').map(s => s.trim()).filter(Boolean), caption: c[3] || '' }; });
const ids = {}, people = [], colors = ['#f2a33a', '#7fd1ae', '#8fb4ff', '#ff8a7a', '#d0a6ff', '#ffd36e', '#6fd3e8', '#e6a0c8'];
const pid = name => ids[name] ||= (people.push({ id: 'p' + people.length, name, color: colors[people.length % colors.length] }), 'p' + (people.length - 1));
const photos = [];
for (const [i, r] of rows.entries()) {
  const src = 'inbox/' + r.file; if (!existsSync(src)) { console.warn('skip, missing', r.file); continue; }
  let d = null; try { d = (await exifr.parse(src, ['DateTimeOriginal']))?.DateTimeOriginal; } catch {}
  d ||= statSync(src).mtime; const t = d.getHours() * 60 + d.getMinutes();
  const file = `r${String(i).padStart(3, '0')}.jpg`, img = sharp(src).rotate();                // rotate() applies EXIF orientation; output has no metadata
  await img.clone().resize({ width: 1400, withoutEnlargement: true }).jpeg({ quality: 78 }).toFile(`${out}/photos/${file}`);
  await img.clone().resize({ width: 320 }).jpeg({ quality: 70 }).toFile(`${out}/thumbs/${file}`);
  photos.push({ id: 'ph' + i, file, t, room: r.room, people: r.people.map(pid), caption: r.caption });
}
writeFileSync(out + '/event.json', JSON.stringify({ ...meta, start: meta.start ?? 540, end: meta.end ?? 1080, people, photos }));
console.log(`event: ${people.length} people, ${photos.length} photos -> ${out}`);
