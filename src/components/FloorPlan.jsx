import { useEffect, useRef } from 'react';
import { hash, presence, slot } from '../lib/engine.js';

const W = 1000, H = 600;

export default function FloorPlan({ model, tRef, selected, onSelect, onPhoto, assetBase }) {
  const cv = useRef(null);
  const st = useRef({ pos: {}, hits: [], imgs: {}, sel: null, scale: 1, ox: 0, oy: 0 });
  st.current.sel = selected;

  useEffect(() => {
    const c = cv.current, ctx = c.getContext('2d'); let raf, w = 0, h = 0, dpr = 1;
    const fit = () => { const r = c.parentElement.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2); w = r.width; h = r.height; c.width = w * dpr; c.height = h * dpr; c.style.width = w + 'px'; c.style.height = h + 'px'; };
    fit(); const ro = new ResizeObserver(fit); ro.observe(c.parentElement);
    const img = src => { const m = st.current.imgs; if (!m[src]) { const i = new Image(); i.src = src; m[src] = i; } return m[src]; };
    const people = Object.values(model.people), rooms = Object.values(model.rooms);
    let last = performance.now();

    const draw = now => {
      raf = requestAnimationFrame(draw);
      const sec = now / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
      const t = tRef.current, S = st.current, s = Math.min(w / W, h / H), ox = (w - W * s) / 2, oy = (h - H * s) / 2;
      S.scale = s; S.ox = ox; S.oy = oy; S.hits = [];
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h); ctx.translate(ox, oy); ctx.scale(s, s);

      // targets
      const counts = {}; const targets = {};
      for (const p of people) {
        const pr = presence(p, t); if (!pr) continue;
        const A = slot(p, model.rooms[pr.a], sec), B = slot(p, model.rooms[pr.b], sec);
        targets[p.id] = { x: A.x + (B.x - A.x) * pr.k, y: A.y + (B.y - A.y) * pr.k };
        const rid = pr.k > 0.5 ? pr.b : pr.a; counts[rid] = (counts[rid] || 0) + 1;
      }

      // rooms
      ctx.font = '500 11px "JetBrains Mono", monospace'; ctx.textBaseline = 'top';
      for (const r of rooms) {
        const n = counts[r.id] || 0, busy = Math.min(1, n / 14);
        ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.fillStyle = `rgba(217,72,43,${0.03 + busy * 0.16})`; ctx.fill();
        ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(27,26,23,0.07)'; ctx.lineWidth = 1; ctx.beginPath();
        for (let k = -r.h; k < r.w; k += 9) { ctx.moveTo(r.x + k, r.y + r.h); ctx.lineTo(r.x + k + r.h, r.y); } ctx.stroke(); ctx.restore();
        ctx.lineWidth = 2.2; ctx.strokeStyle = '#1b1a17'; ctx.strokeRect(r.x, r.y, r.w, r.h);
        ctx.fillStyle = '#efe8d8'; const lw = ctx.measureText(r.name.toUpperCase()).width + 16; ctx.fillRect(r.x + 10, r.y - 7, lw, 14);
        ctx.fillStyle = '#1b1a17'; ctx.textBaseline = 'middle'; ctx.fillText(r.name.toUpperCase(), r.x + 18, r.y); ctx.textBaseline = 'top';
        if (n) { ctx.font = 'italic 30px "Instrument Serif", serif'; ctx.fillStyle = 'rgba(27,26,23,0.85)'; ctx.textAlign = 'right'; ctx.fillText(String(n), r.x + r.w - 12, r.y + 8); ctx.textAlign = 'left'; ctx.font = '500 11px "JetBrains Mono", monospace'; }
      }

      // selected person's route up to now
      const sel = S.sel && model.people[S.sel];
      if (sel) {
        const pts = sel.sight.filter(x => x.t <= t).map(x => slot(sel, model.rooms[x.room]));
        if (pts.length > 1) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.setLineDash([5, 6]); ctx.strokeStyle = '#d9482b'; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]); }
        pts.forEach(p => { ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, 7); ctx.fillStyle = '#d9482b'; ctx.fill(); });
      }

      // people
      for (const p of people) {
        const tg = targets[p.id]; if (!tg) { delete S.pos[p.id]; continue; }
        const cur = S.pos[p.id] || (S.pos[p.id] = { ...tg });
        const k = 1 - Math.pow(0.0005, dt); cur.x += (tg.x - cur.x) * k; cur.y += (tg.y - cur.y) * k;
        const isSel = p.id === S.sel, r = isSel ? 7.5 : 4.6;
        if (isSel) { ctx.beginPath(); ctx.arc(cur.x, cur.y, 14, 0, 7); ctx.strokeStyle = '#d9482b'; ctx.lineWidth = 2; ctx.stroke(); }
        ctx.beginPath(); ctx.arc(cur.x, cur.y, r, 0, 7); ctx.fillStyle = p.color; ctx.globalAlpha = S.sel && !isSel ? 0.35 : 1; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#efe8d8'; ctx.stroke(); ctx.globalAlpha = 1;
        S.hits.push({ kind: 'p', id: p.id, x: cur.x, y: cur.y, r: 11 });
        if (isSel) { ctx.fillStyle = '#1b1a17'; ctx.font = 'italic 20px "Instrument Serif", serif'; ctx.fillText(p.name, cur.x + 12, cur.y - 10); ctx.font = '500 11px "JetBrains Mono", monospace'; }
      }

      // fresh photos "develop" in their room
      for (const ph of model.photos) {
        const age = t - ph.t; if (age < 0 || age > 25) continue;
        const room = model.rooms[ph.room]; if (!room) continue;
        const px = room.x + 18 + hash(ph.id) * Math.max(10, room.w - 92), py = room.y + room.h - 62 - hash(ph.id + 'y') * Math.max(0, room.h - 120) * 0.5;
        const a = Math.min(1, age / 1.5) * (1 - Math.max(0, (age - 18) / 7)), rot = (hash(ph.id + 'r') - 0.5) * 0.35;
        ctx.save(); ctx.translate(px + 34, py + 26); ctx.rotate(rot); ctx.globalAlpha = a;
        ctx.shadowColor = 'rgba(27,26,23,0.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3; ctx.fillStyle = '#fbf8f0'; ctx.fillRect(-34, -26, 68, 54); ctx.shadowColor = 'transparent';
        ctx.fillStyle = 'rgba(217,72,43,0.55)'; ctx.fillRect(-9, -31, 18, 8); const im = img(`${assetBase}thumbs/${ph.file}`);
        if (im.complete && im.naturalWidth) ctx.drawImage(im, -30, -22, 60, 40); else { ctx.fillStyle = '#c9c3b2'; ctx.fillRect(-30, -22, 60, 40); }
        ctx.restore(); ctx.globalAlpha = 1;
        S.hits.unshift({ kind: 'ph', id: ph.id, x: px + 34, y: py + 26, r: 34 });
      }
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [model, assetBase, tRef]);

  const onClick = e => {
    const S = st.current, b = cv.current.getBoundingClientRect();
    const x = (e.clientX - b.left - S.ox) / S.scale, y = (e.clientY - b.top - S.oy) / S.scale;
    const ph = S.hits.find(h => h.kind === 'ph' && Math.abs(h.x - x) < 36 && Math.abs(h.y - y) < 30);
    if (ph) return onPhoto(ph.id);
    let best = null, bd = 1e9; for (const h of S.hits) if (h.kind === 'p') { const d = Math.hypot(h.x - x, h.y - y); if (d < h.r && d < bd) { best = h; bd = d; } }
    onSelect(best ? best.id : null);
  };
  return <canvas ref={cv} onClick={onClick} aria-label="Venue floor plan with people moving between rooms" />;
}
