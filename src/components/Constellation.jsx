import { useEffect, useRef } from 'react';

// Co-presence graph: people are stars, a line means "shared at least one photo". Simple force layout, no library.
export default function Constellation({ model, selected, onSelect }) {
  const cv = useRef(null), S = useRef({ nodes: [], edges: [], sel: null, hits: [] });
  S.current.sel = selected;

  useEffect(() => {
    const people = Object.values(model.people), idx = Object.fromEntries(people.map((p, i) => [p.id, i]));
    const nodes = people.map((p, i) => { const a = i / people.length * 6.283; return { p, x: Math.cos(a) * 200, y: Math.sin(a) * 140, vx: 0, vy: 0, deg: 0 }; });
    const w = {}; for (const ph of model.photos) for (let i = 0; i < ph.people.length; i++) for (let j = i + 1; j < ph.people.length; j++) { const a = idx[ph.people[i]], b = idx[ph.people[j]]; if (a == null || b == null) continue; const k = a < b ? a + ':' + b : b + ':' + a; w[k] = (w[k] || 0) + 1; }
    const edges = Object.entries(w).map(([k, c]) => { const [a, b] = k.split(':').map(Number); nodes[a].deg += c; nodes[b].deg += c; return { a, b, c }; });
    S.current.nodes = nodes; S.current.edges = edges;
    for (let it = 0; it < 320; it++) {                       // pre-settle so it never looks like a hairball on load
      const cool = 1 - it / 320;
      for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
        let dx = nodes[i].x - nodes[j].x, dy = nodes[i].y - nodes[j].y, d2 = dx * dx + dy * dy + 40; const f = 5200 / d2, d = Math.sqrt(d2);
        nodes[i].vx += dx / d * f; nodes[i].vy += dy / d * f; nodes[j].vx -= dx / d * f; nodes[j].vy -= dy / d * f;
      }
      for (const e of edges) { const A = nodes[e.a], B = nodes[e.b], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) + 0.01, f = (d - 90) * 0.012 * Math.min(3, e.c); A.vx += dx / d * f; A.vy += dy / d * f; B.vx -= dx / d * f; B.vy -= dy / d * f; }
      for (const n of nodes) { n.vx -= n.x * 0.004; n.vy -= n.y * 0.004; n.x += n.vx * cool; n.y += n.vy * cool; n.vx *= 0.6; n.vy *= 0.6; }
    }
    const c = cv.current, ctx = c.getContext('2d'); let raf, w_ = 0, h_ = 0, dpr = 1;
    const fit = () => { const r = c.parentElement.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2); w_ = r.width; h_ = r.height; c.width = w_ * dpr; c.height = h_ * dpr; c.style.width = w_ + 'px'; c.style.height = h_ + 'px'; };
    fit(); const ro = new ResizeObserver(fit); ro.observe(c.parentElement);
    const draw = now => {
      raf = requestAnimationFrame(draw); const sec = now / 1000, st = S.current;
      let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9; for (const n of nodes) { minx = Math.min(minx, n.x); maxx = Math.max(maxx, n.x); miny = Math.min(miny, n.y); maxy = Math.max(maxy, n.y); }
      const sc = Math.min((w_ - 80) / (maxx - minx + 1), (h_ - 80) / (maxy - miny + 1)), cx = (minx + maxx) / 2, cy = (miny + maxy) / 2;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w_, h_); st.hits = [];
      const P = n => ({ x: w_ / 2 + (n.x - cx) * sc + Math.sin(sec * 0.5 + n.p.id.length + n.x) * 1.5, y: h_ / 2 + (n.y - cy) * sc + Math.cos(sec * 0.4 + n.y) * 1.5 });
      const sel = st.sel ? idx[st.sel] : -1, near = new Set();
      for (const e of edges) { if (e.a === sel) near.add(e.b); if (e.b === sel) near.add(e.a); }
      for (const e of edges) { const A = P(nodes[e.a]), B = P(nodes[e.b]), on = e.a === sel || e.b === sel; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.strokeStyle = on ? '#ffd24a' : `rgba(255,250,240,${sel >= 0 ? 0.08 : Math.min(0.7, 0.16 + e.c * 0.09)})`; ctx.lineWidth = on ? 1.6 : 1; ctx.stroke(); }
      ctx.font = '500 12px "DM Sans", sans-serif';
      nodes.forEach((n, i) => {
        const q = P(n), r = 3 + Math.min(6, Math.sqrt(n.deg)), on = i === sel, dim = sel >= 0 && !on && !near.has(i);
        ctx.globalAlpha = dim ? 0.3 : 1; ctx.beginPath(); ctx.arc(q.x, q.y, r + (on ? 2 : 0), 0, 7); ctx.fillStyle = on ? '#ffd24a' : ['#ff6b5a', '#ffd24a', '#5fd08a', '#6ea8ff'][n.p.id.length % 4 === 0 ? 0 : (n.p.id.charCodeAt(n.p.id.length - 1)) % 4]; ctx.fill();
        if (on) { ctx.beginPath(); ctx.arc(q.x, q.y, r + 8, 0, 7); ctx.strokeStyle = '#ffd24a'; ctx.stroke(); }
        if (on || near.has(i)) { ctx.fillStyle = '#fffaf0'; ctx.font = '800 14px "Bricolage Grotesque", sans-serif'; ctx.fillText(n.p.name, q.x + r + 6, q.y + 4); }
        ctx.globalAlpha = 1; st.hits.push({ id: n.p.id, x: q.x, y: q.y, r: Math.max(11, r + 5) });
      });
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [model]);

  const onClick = e => {
    const b = cv.current.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, bd = 1e9;
    for (const h of S.current.hits) { const d = Math.hypot(h.x - x, h.y - y); if (d < h.r && d < bd) { best = h; bd = d; } }
    onSelect(best ? best.id : null);
  };
  return <canvas ref={cv} onClick={onClick} aria-label="Constellation of people connected by shared photos" />;
}
