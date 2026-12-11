'use strict';
/* Reading, anuncios, vocabulario con repaso espaciado, tarjetas de errores, gráfica y modo sin conexión. */
Object.assign(SEC, {
  'read-complete': 'Reading · Completa las palabras', 'read-daily': 'Reading · Vida diaria',
  'read-academic': 'Reading · Pasaje académico', 'listen-ann': 'Listening · Anuncios',
  'read-news': 'Reading · Noticias', 'read-lit': 'Reading · Literatura', 'video': 'Video · Comprensión'
});
Object.assign(NAV, {
  'vocab': ['🗂 Vocabulario y repaso', 'Tarjetas con repaso espaciado (incluye tus errores)'],
  'read/complete': ['Reading · Completa las palabras', 'Escribe las letras que faltan'],
  'read/daily': ['Reading · Vida diaria', 'Correos, avisos y anuncios cortos'],
  'read/academic': ['Reading · Pasaje académico', 'Textos de ~250 palabras con 5 preguntas'],
  'listen/ann': ['Listening · Anuncios', 'Avisos del campus con preguntas'],
  'video': ['🎬 Videos con preguntas', 'Clases de TED-Ed de 3-6 min con comprensión y vocabulario'],
  'read/news': ['📰 Noticias reales', 'Artículos de VOA Learning English con preguntas tipo TOEFL'],
  'read/lit': ['📚 Literatura clásica', 'Fragmentos de obras en dominio público con preguntas']
});

/* ---------- Reading ---------- */
const GAP = /\{([^|}]*)\|([^}]*)\}/g;
function completeUI(it, done) {
  const ins = [], parts = [];
  let last = 0;
  for (const m of it.text.matchAll(GAP)) {
    const inp = h('input', { class: 'gap', maxlength: m[2].length, size: Math.max(2, m[2].length), autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'letras que faltan' });
    inp.dataset.ans = m[2];
    ins.push(inp); parts.push(it.text.slice(last, m.index), h('span', { class: 'gw' }, m[1], inp));
    last = m.index + m[0].length;
  }
  parts.push(it.text.slice(last));
  const fb = h('div');
  const chk = h('button', {
    class: 'btn primary', onclick: () => {
      chk.disabled = true;
      let ok = 0;
      ins.forEach(i => {
        i.readOnly = true;
        const g = i.value.trim().toLowerCase() === i.dataset.ans.toLowerCase();
        if (g) ok++;
        i.classList.add(g ? 'ok' : 'bad');
        if (!g) i.after(h('sup', { class: 'good' }, i.dataset.ans));
      });
      fb.replaceChildren(h('p', { class: 'big' }, `${ok}/${ins.length}`));
      done(ok, ins.length);
    }
  }, 'Revisar');
  return h('div', { class: 'card' }, h('p', { class: 'muted' }, 'Completa las letras que faltan en cada palabra (~3 min en el examen).'),
    h('p', { class: 'ctext' }, parts), h('div', { class: 'row' }, chk), fb);
}
const QT = { main_idea: 'Idea principal', detail: 'Detalle', vocabulary: 'Vocabulario', inference: 'Inferencia', purpose: 'Propósito', negative_detail: 'EXCEPTO' };
function readUI(it, done) {
  return h('div', {},
    h('div', { class: 'card rtext' }, it.kind ? h('p', { class: 'muted' }, it.kind) : '', h('h2', {}, it.title), String(it.text).split(/\n\n+/).map(p => h('p', {}, p)),
      it.source ? h('p', { class: 'muted' }, 'Fuente: ', it.url ? h('a', { href: it.url, target: '_blank', rel: 'noopener' }, it.source) : it.source) : ''),
    readQs(it, done));
}
function readList(kind, title, sec, ui) {
  const L = (C.reading && C.reading[kind]) || [];
  const seen = id => S.results.some(r => r.sec === sec && r.id === id);
  const view = () => page(title, L.length ? h('div', { class: 'opts' }, L.map(it => h('button', { class: 'opt', onclick: () => open(it) }, (seen(it.id) ? '✓ ' : '') + (it.title || it.id)))) : empty());
  const open = it => {
    const sum = h('div');
    page(it.title || it.id, h('button', { class: 'btn', onclick: view }, '← Lista'),
      ui(it, (s, m) => {
        addResult(sec, it.id, s, m);
        sum.replaceChildren(scoreCard(s, m), h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => open(L[(L.indexOf(it) + 1) % L.length]) }, 'Siguiente texto →')));
      }), sum);
  };
  view();
}

/* ---------- Videos de YouTube con comprensión ---------- */
function videoUI(it, done) {
  const src = cc => `https://www.youtube-nocookie.com/embed/${it.yt}?rel=0&modestbranding=1&hl=es${cc ? '&cc_load_policy=1&cc_lang_pref=en' : ''}`;
  const fr = h('iframe', { src: src(false), title: it.title, allow: 'encrypted-media; picture-in-picture; fullscreen', allowfullscreen: true, loading: 'lazy', style: 'width:100%;aspect-ratio:16/9;border:0;border-radius:8px' });
  let cc = false;
  const ccb = h('button', { class: 'btn', onclick: () => { cc = !cc; fr.src = src(cc); ccb.textContent = cc ? 'Quitar subtítulos' : 'Activar subtítulos en inglés'; } }, 'Activar subtítulos en inglés');
  const qs = h('div', { hidden: true }, readQs(it, done));
  const voc = (it.vocab || []).length ? h('details', { class: 'card' }, h('summary', {}, 'Vocabulario clave (antes de ver)'), h('ul', {}, it.vocab.map(v => h('li', {}, h('b', {}, v.w), ' — ', v.es, ' ', h('button', { class: 'btn', onclick: () => speakWord(v.w) }, '🔊'))))) : '';
  return h('div', {},
    h('p', { class: 'muted' }, `${Math.round(it.dur / 60)} min · ${it.source || ''} · Primero sin subtítulos; si no entiendes, vuelve a verlo con ellos.`),
    fr, h('div', { class: 'row' }, ccb, h('button', { class: 'btn primary', onclick: e => { qs.hidden = false; e.target.disabled = true; } }, 'Ya lo vi: responder')),
    voc, qs, it.summary_es ? h('details', { class: 'card' }, h('summary', {}, 'Resumen en español'), h('p', {}, it.summary_es)) : '');
}
function readQs(it, done) {
  const qs = it.questions || [];
  let n = 0, ok = 0;
  return qs.map((q, i) => h('div', { class: 'card' }, h('b', {}, `${i + 1}. ${q.q}`), q.type ? h('span', { class: 'muted' }, ` · ${QT[q.type] || q.type}`) : '',
    mcq(q.options, q.answer, r => { if (r) ok++; if (++n === qs.length) done(ok, qs.length); })));
}
function videos() {
  const L = C.videos || [], seen = id => S.results.some(r => r.sec === 'video' && r.id === id);
  const view = () => page('Videos con preguntas', h('p', { class: 'muted' }, 'Requiere internet.'), h('div', { class: 'opts' }, L.map(it => h('button', { class: 'opt', onclick: () => open(it) }, (seen(it.id) ? '✓ ' : '') + it.title))));
  const open = it => {
    const sum = h('div');
    page(it.title, h('button', { class: 'btn', onclick: view }, '← Lista'), videoUI(it, (s, m) => {
      addResult('video', it.id, s, m);
      sum.replaceChildren(scoreCard(s, m), h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => open(L[(L.indexOf(it) + 1) % L.length]) }, 'Siguiente video →')));
    }), sum);
  };
  view();
}

/* ---------- Vocabulario y tarjetas (repaso espaciado tipo Leitner) ---------- */
const IV = [0, 1, 3, 7, 16, 35], NEW_PER_DAY = 15;
const dayN = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
const speakWord = t => { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; u.rate = 0.9; speechSynthesis.speak(u); } catch { } };
function srsAll() {
  const mine = (S.cards || []).map(x => ({ k: 'c:' + x.id, front: x.front, back: x.back, say: x.front, mine: true }));
  const voc = (C.vocab || []).map(x => ({ k: 'v:' + x.w, front: x.w, sub: x.pos, back: x.es, def: x.def, ex: x.ex, say: x.w }));
  return [...mine, ...voc];
}
function dueCards() {
  const s = S.srs || {}, t = dayN(), all = srsAll();
  const fresh = Object.values(s).filter(x => x.first === t).length;
  const nu = all.filter(c => !s[c.k]);
  return [...all.filter(c => s[c.k] && s[c.k].due <= t), ...nu.filter(c => c.mine), ...nu.filter(c => !c.mine).slice(0, Math.max(0, NEW_PER_DAY - fresh))];
}
function srsGrade(c, good) {
  S.srs = S.srs || {};
  const t = dayN(), p = S.srs[c.k] || { b: 0, first: t };
  const b = good ? Math.min(IV.length - 1, p.b + 1) : 0;
  S.srs[c.k] = { b, due: t + IV[b], first: p.first, t: Date.now() };
  save();
}
function parseCards(txt) {
  return String(txt).split('\n').filter(l => l.includes('→')).map(l => {
    const i = l.indexOf('→');
    return { front: l.slice(0, i).replace(/^[\s\-*•\d.)]*(❌)?\s*/u, '').replace(/^["“]|["”]$/g, '').trim(), back: l.slice(i + 1).replace(/^\s*(✅)?\s*/u, '').trim() };
  }).filter(c => c.front && c.back);
}
function addCards(txt) {
  S.cards = S.cards || [];
  const have = new Set(S.cards.map(c => c.front));
  let n = 0;
  parseCards(txt).forEach(c => { if (!have.has(c.front)) { have.add(c.front); S.cards.push({ id: hash(c.front).toString(36), ...c, date: new Date().toISOString() }); n++; } });
  if (n) save();
  return n;
}
function cardsBox() {
  const ta = h('textarea', { rows: 4, placeholder: 'Pega las líneas de errores de Claude: ❌ original → ✅ corrección — explicación' }), msg = h('span', { class: 'muted' });
  return h('div', { class: 'card' }, h('h2', {}, 'Convertir mis errores en tarjetas'), ta,
    h('div', { class: 'row' }, h('button', {
      class: 'btn', onclick: () => { const n = addCards(ta.value); msg.textContent = n ? `✔ ${n} tarjeta(s) nuevas en Vocabulario` : 'No encontré líneas con →'; if (n) ta.value = ''; }
    }, 'Crear tarjetas'), msg));
}
function vocab() {
  const q = dueCards(), again = [], s = S.srs || {}, all = srsAll();
  const known = all.filter(c => s[c.k] && s[c.k].b >= 3).length;
  const box = h('div');
  let i = 0;
  const show = () => {
    if (i >= q.length && again.length) q.push(...again.splice(0));
    if (i >= q.length) {
      box.replaceChildren(h('div', { class: 'card' }, h('div', { class: 'big' }, '✔ Repaso de hoy terminado'), h('p', {}, 'Vuelve mañana: las tarjetas regresan cuando estás por olvidarlas.')));
      return;
    }
    const c = q[i];
    const back = h('div', { hidden: true }, h('p', { class: 'big' }, c.back), c.def ? h('p', {}, c.def) : '', c.ex ? h('p', { class: 'muted' }, '“' + c.ex + '” ', h('button', { class: 'btn', onclick: () => speakWord(c.ex) }, '🔊')) : '',
      h('div', { class: 'row' },
        h('button', { class: 'btn danger', onclick: () => { srsGrade(c, false); again.push(c); i++; show(); } }, '✘ Otra vez'),
        h('button', { class: 'btn primary', onclick: () => { srsGrade(c, true); i++; show(); } }, '✔ La sabía')));
    const rev = h('button', { class: 'btn primary', onclick: () => { back.hidden = false; rev.hidden = true; } }, 'Mostrar respuesta');
    box.replaceChildren(h('div', { class: 'muted' }, `${i + 1}/${q.length}${c.mine ? ' · tu error' : ''}`),
      h('div', { class: 'card fc' }, h('p', { class: 'big' }, c.front), c.sub ? h('p', { class: 'muted' }, c.sub) : '',
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => speakWord(c.say) }, '🔊 Escuchar'), rev), back));
  };
  show();
  mount(h('a', { class: 'back', href: '#/' }, '← Inicio'), h('h1', {}, 'Vocabulario y repaso'),
    h('p', { class: 'muted' }, `Dominadas: ${known}/${all.length} · ${NEW_PER_DAY} nuevas al día · tus errores primero`), box, cardsBox());
}
const dueCount = () => { const s = S.srs || {}, t = dayN(); return srsAll().filter(c => s[c.k] && s[c.k].due <= t).length; };

/* ---------- gráfica de simulacros y modo sin conexión ---------- */
function mockChart() {
  const r = S.results.filter(x => x.sec === 'mock').slice(-20);
  if (!r.length) return '';
  const W = 600, H = 180, p = 26, x = i => p + (r.length < 2 ? (W - 2 * p) / 2 : i * (W - 2 * p) / (r.length - 1)), y = v => H - p - (v - 1) / 5 * (H - 2 * p);
  const d = h('div');
  d.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Banda en simulacros">` +
    [1, 2, 3, 4, 5, 6].map(v => `<text x="4" y="${y(v) + 4}" font-size="11" fill="currentColor">${v}</text>`).join('') +
    `<line x1="${p}" x2="${W - p}" y1="${y(4)}" y2="${y(4)}" stroke="currentColor" stroke-dasharray="4 4" opacity=".5"/><text x="${W - p}" y="${y(4) - 5}" text-anchor="end" font-size="12" fill="currentColor">meta B2 = 4</text>` +
    `<polyline points="${r.map((o, i) => `${x(i).toFixed(1)},${y(+o.score).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2.5"/>` +
    r.map((o, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(+o.score).toFixed(1)}" r="4" fill="var(--accent)"/>`).join('') + '</svg>';
  return h('div', { class: 'card' }, h('h2', {}, 'Banda en simulacros'), d);
}
function offlineBtn() {
  const st = h('span', { class: 'muted' });
  const b = h('button', {
    class: 'btn', onclick: async () => {
      if (!('caches' in window)) { st.textContent = 'Tu navegador no permite guardar archivos.'; return; }
      b.disabled = true;
      const ids = new Set();
      const add = it => { if (it && it.id) ids.add(it.id); };
      (C.diagnostic || []).filter(x => x.say).forEach(add);
      ['choose', 'conversations', 'talks', 'announcements'].forEach(k => (C.listening[k] || []).forEach(add));
      (C.speaking.repeat || []).forEach(add);
      (C.speaking.interview || []).forEach(s => s.questions.forEach(add));
      L.units.forEach(u => u.lessons.forEach(l => l.ex.forEach((e, i) => { if (e.say) ids.add(`${l.id}_${i}`); })));
      const c = await caches.open('ingles-audio'), list = [...ids];
      let n = 0;
      for (let k = 0; k < list.length; k += 8) {
        await Promise.all(list.slice(k, k + 8).map(async id => {
          const u = new URL(audioUrl(id), location.href).href;
          if (!(await c.match(u))) { try { const r = await fetch(u); if (r.ok) await c.put(u, r); } catch { } }
          n++;
        }));
        st.textContent = `Descargando audios… ${n}/${list.length}`;
      }
      st.textContent = `✔ ${list.length} audios guardados: la app funciona sin internet.`;
      b.disabled = false;
    }
  }, '⬇ Descargar todo para usar sin internet');
  return h('div', { class: 'card' }, h('h2', {}, 'Sin conexión'), h('div', { class: 'row' }, b, st));
}
if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => { });

Object.assign(ROUTES, {
  'read/complete': () => readList('complete', 'Reading · Completa las palabras', 'read-complete', completeUI),
  'read/daily': () => readList('daily', 'Reading · Vida diaria', 'read-daily', readUI),
  'read/academic': () => readList('academic', 'Reading · Pasaje académico', 'read-academic', readUI),
  'listen/ann': () => listenList('announcements', 'Listening · Anuncios', 'listen-ann'),
  'read/news': () => readList('news', 'Reading · Noticias reales', 'read-news', readUI),
  'read/lit': () => readList('literature', 'Reading · Literatura clásica', 'read-lit', readUI),
  'video': videos,
  'vocab': vocab
});
