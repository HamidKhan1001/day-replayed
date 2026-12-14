import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { prepare, fmt, route, coStars, nearMisses } from './lib/engine.js';
import { downloadCard } from './lib/shareCard.js';
import FloorPlan from './components/FloorPlan.jsx';
import Constellation from './components/Constellation.jsx';

const BASE = import.meta.env.BASE_URL;

export default function App() {
  const [model, setModel] = useState(null), [dir, setDir] = useState('demo'), [err, setErr] = useState(false);
  const [view, setView] = useState(new URLSearchParams(location.search).get('view') || 'floor'), [sel, setSel] = useState(null), [photo, setPhoto] = useState(null);
  const [playing, setPlaying] = useState(false), [speed, setSpeed] = useState(1), [t, setT] = useState(540), [q, setQ] = useState('');
  const tRef = useRef(540), playRef = useRef({ playing: false, speed: 1 });
  playRef.current = { playing, speed };

  useEffect(() => { (async () => {
    for (const d of ['event', 'demo']) {                      // real data first (gitignored), demo as the public fallback
      try { const r = await fetch(`${BASE}${d}/event.json`); if (r.ok && (r.headers.get('content-type') || '').includes('json')) { const m = prepare(await r.json()); setModel(m); setDir(d); tRef.current = m.start + 60; setT(m.start + 60); return; } } catch {}
    }
    setErr(true);
  })(); }, []);

  useEffect(() => {                                           // play loop (sim minutes per real second)
    if (!model) return; let raf, last = performance.now();
    const loop = now => { raf = requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const { playing, speed } = playRef.current; if (!playing) return;
      let n = tRef.current + dt * 8 * speed; if (n >= model.end) { n = model.end; setPlaying(false); }
      tRef.current = n; setT(n); };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, [model]);

  const seek = useCallback(v => { tRef.current = v; setT(v); }, []);
  const assetBase = `${BASE}${dir}/`;
  const matches = useMemo(() => { if (!model || !q.trim()) return []; const s = q.trim().toLowerCase(); return Object.values(model.people).filter(p => p.name.toLowerCase().includes(s)).slice(0, 6); }, [model, q]);
  const hist = useMemo(() => { if (!model) return []; const bins = Array(Math.ceil((model.end - model.start) / 10)).fill(0); model.photos.forEach(p => { const i = Math.floor((p.t - model.start) / 10); if (bins[i] != null) bins[i]++; }); return bins; }, [model]);

  if (err) return <div className="boot">Couldn't load event data. Run <code>npm run demo</code>.</div>;
  if (!model) return <div className="boot">Loading the day…</div>;

  const recent = model.photos.filter(p => t - p.t >= 0 && t - p.t < 30).slice(-8).reverse();
  const person = sel && model.people[sel];
  const pick = id => { setSel(id); setQ(''); };

  return (
    <div className="app">
      <header>
        <div className="brand"><h1><i>The Day,</i> Replayed</h1><span className="mono">{model.ev.name} · {model.ev.date}{dir === 'demo' ? ' · DEMO DATA' : ''}</span></div>
        <div className="search">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Find yourself…" aria-label="Find a person" />
          {matches.length > 0 && <ul>{matches.map(p => <li key={p.id}><button onClick={() => pick(p.id)}><i style={{ background: p.color }} />{p.name}</button></li>)}</ul>}
        </div>
        <nav aria-label="View">
          <button className={view === 'floor' ? 'on' : ''} onClick={() => setView('floor')}>Floor</button>
          <button className={view === 'stars' ? 'on' : ''} onClick={() => setView('stars')}>Constellation</button>
          <button className={view === 'real' ? 'on' : ''} onClick={() => setView('real')}>The real day</button>
        </nav>
      </header>

      <main>
        <section className="stage">
          {view === 'real' ? <RealDay />
            : view === 'floor'
            ? <FloorPlan model={model} tRef={tRef} selected={sel} onSelect={setSel} onPhoto={setPhoto} assetBase={assetBase} />
            : <Constellation model={model} selected={sel} onSelect={setSel} />}
        </section>

        <aside>
          {person ? <PersonPanel model={model} person={person} pick={pick} close={() => setSel(null)} /> : (
            <div className="now">
              <h2 className="mono">{view === 'floor' ? 'JUST DEVELOPED' : 'HOW TO READ THIS'}</h2>
              {view === 'floor' ? (recent.length ? <div className="grid">{recent.map(p => <button key={p.id} onClick={() => setPhoto(p.id)}><img src={`${assetBase}thumbs/${p.file}`} alt={p.caption || 'event photo'} loading="lazy" /></button>)}</div>
                : <p className="dim">Press play, or drag the timeline. Photos appear in the room they were taken, and people drift between rooms as the photos place them. Click a dot to follow someone.</p>)
                : <p className="dim">Each star is a person. A line means they shared a photo. Click a star to see who was in their frames, and who was in the same rooms without ever sharing one.</p>}
            </div>)}
        </aside>
      </main>

      {view === 'floor' && (
        <footer>
          <button className="play" onClick={() => { if (t >= model.end - 0.5) seek(model.start); setPlaying(p => !p); }} aria-label={playing ? 'Pause' : 'Play'}>{playing ? '❚❚' : '▶'}</button>
          <div className="clock">{fmt(t)}</div>
          <div className="track">
            <div className="hist" aria-hidden="true">{hist.map((n, i) => <i key={i} style={{ height: Math.min(100, n * 22) + '%' }} />)}</div>
            <input type="range" min={model.start} max={model.end} step="0.5" value={t} onChange={e => { setPlaying(false); seek(+e.target.value); }} aria-label="Time of day" />
          </div>
          <button className="spd mono" onClick={() => setSpeed(s => s >= 4 ? 1 : s * 2)} aria-label="Playback speed">{speed}×</button>
        </footer>
      )}

      {photo && <Lightbox model={model} id={photo} assetBase={assetBase} onClose={() => setPhoto(null)} pick={id => { setPhoto(null); pick(id); }} />}
    </div>
  );
}

function RealDay() {
  const [items, setItems] = useState([]);
  useEffect(() => { fetch(`${BASE}real/real.json`).then(r => r.json()).then(setItems).catch(() => {}); }, []);
  return (
    <div className="real">
      <p className="mono dim">DEVFEST PESHAWAR · REAL PHOTOS</p>
      <div className="wall">{items.map((it, i) => (
        <figure key={it.file} style={{ '--r': (i % 2 ? 1.6 : -1.8) + 'deg' }}>
          <img src={`${BASE}real/${it.file}`} alt={it.caption} loading="lazy" />
          <figcaption><span className="mono">{it.tag}</span><em>{it.caption}</em></figcaption>
        </figure>))}
      </div>
    </div>
  );
}

function PersonPanel({ model, person, pick, close }) {
  const rt = route(person), stars = coStars(model, person.id), miss = nearMisses(model, person.id);
  return (
    <div className="person">
      <button className="x" onClick={close} aria-label="Close">✕</button>
      <h2><i style={{ background: person.color }} />{person.name}</h2>
      <p className="mono dim">{person.sight.length} PHOTOS · {new Set(person.sight.map(s => s.room)).size} ROOMS</p>
      <h3 className="mono">YOUR DAY</h3>
      <ol className="route">{rt.map((r, i) => <li key={i}><span className="mono">{fmt(r.from)}</span> {model.rooms[r.room].name}</li>)}</ol>
      {stars.length > 0 && <><h3 className="mono">IN YOUR FRAMES</h3><div className="chips">{stars.slice(0, 8).map(s => <button key={s.id} onClick={() => pick(s.id)}>{model.people[s.id].name}{s.c > 1 && <b>×{s.c}</b>}</button>)}</div></>}
      <h3 className="mono">NEAR MISSES</h3>
      {miss.length ? <ul className="miss">{miss.map(m => <li key={m.id}><button onClick={() => pick(m.id)}>{model.people[m.id].name}</button><span>{model.rooms[m.room].name} around {fmt(m.t)}. Never in one frame.</span></li>)}</ul> : <p className="dim">No near misses. You met everyone you crossed paths with.</p>}
      <button className="share" onClick={() => downloadCard(model, person, miss, stars)}>Save my day as an image</button>
    </div>
  );
}

function Lightbox({ model, id, assetBase, onClose, pick }) {
  const ph = model.byId[id]; useEffect(() => { const k = e => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onClose]);
  if (!ph) return null;
  return (
    <div className="lb" onClick={onClose} role="dialog" aria-modal="true">
      <figure onClick={e => e.stopPropagation()}>
        <img src={`${assetBase}photos/${ph.file}`} alt={ph.caption || 'event photo'} />
        <figcaption><span className="mono">{fmt(ph.t)} · {model.rooms[ph.room]?.name}</span>{ph.caption && <em> — {ph.caption}</em>}
          <div className="chips">{ph.people.map(pid => <button key={pid} onClick={() => pick(pid)}>{model.people[pid]?.name}</button>)}</div></figcaption>
      </figure>
    </div>
  );
}
