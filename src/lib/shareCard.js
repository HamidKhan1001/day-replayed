import { fmt, route } from './engine.js';

// Draws a 1080x1350 "my day" card on a canvas and downloads it as a PNG.
export async function downloadCard(model, person, miss, stars) {
  try { await document.fonts.ready; } catch {}
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#0b0c0f'; g.fillRect(0, 0, W, H);
  // floor plan mini
  const rooms = Object.values(model.rooms), sx = (W - 160) / 1000, sy = 330 / 600, ox = 80, oy = 560;
  rooms.forEach(r => { g.beginPath(); g.roundRect(ox + r.x * sx, oy + r.y * sy, r.w * sx, r.h * sy, 8); g.fillStyle = 'rgba(255,255,255,0.04)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.16)'; g.stroke(); });
  const pts = person.sight.map(s => model.rooms[s.room]).filter(Boolean).map(r => ({ x: ox + r.cx * sx, y: oy + r.cy * sy }));
  if (pts.length) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.setLineDash([8, 8]); g.strokeStyle = '#ffd24a'; g.lineWidth = 3; g.stroke(); g.setLineDash([]); pts.forEach(p => { g.beginPath(); g.arc(p.x, p.y, 6, 0, 7); g.fillStyle = '#ffd24a'; g.fill(); }); }
  g.fillStyle = 'rgba(236,233,225,0.55)'; g.font = '500 24px "Bricolage Grotesque", sans-serif'; g.fillText((model.ev.name || 'THE DAY').toUpperCase() + '  /  ' + (model.ev.date || ''), 80, 100);
  g.fillStyle = '#ece9e1'; g.font = '800 124px "Bricolage Grotesque", sans-serif'; g.fillText('My day,', 80, 250);
  g.font = '800 124px "Bricolage Grotesque", sans-serif'; g.fillText('replayed.', 80, 370);
  g.fillStyle = '#ffd24a'; g.font = '500 44px "DM Sans", sans-serif'; g.fillText(person.name, 80, 450);
  const rt = route(person), top = miss[0];
  g.fillStyle = '#ece9e1'; g.font = '500 30px "DM Sans", sans-serif';
  const lines = [`${person.sight.length} photos  ·  ${new Set(person.sight.map(s => s.room)).size} rooms  ·  ${stars.length} people in my frames`];
  if (rt.length) lines.push(`${fmt(rt[0].from)} ${model.rooms[rt[0].room].name}  →  ${fmt(rt[rt.length - 1].to)} ${model.rooms[rt[rt.length - 1].room].name}`);
  g.fillText(lines[0], 80, 505);
  g.fillStyle = 'rgba(236,233,225,0.8)'; if (lines[1]) g.fillText(lines[1], 80, 930);
  if (top) {
    const o = model.people[top.id]; g.fillStyle = '#ffd24a'; g.font = '500 24px "Bricolage Grotesque", sans-serif'; g.fillText('NEAR MISS', 80, 1030);
    g.fillStyle = '#ece9e1'; g.font = '800 56px "Bricolage Grotesque", sans-serif';
    wrap(g, `${fmt(top.t)}, ${model.rooms[top.room].name}: me and ${o.name}. Never in the same frame.`, 80, 1100, W - 160, 74);
  }
  g.fillStyle = 'rgba(236,233,225,0.45)'; g.font = '500 22px "Bricolage Grotesque", sans-serif'; g.fillText('The Day, Replayed', 80, H - 60);
  const url = c.toDataURL('image/png'), a = document.createElement('a'); a.href = url; a.download = `my-day-${person.id}.png`; a.click();
}
function wrap(g, text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else line = t; }
  g.fillText(line, x, y);
}
