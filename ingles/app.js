'use strict';
const KEY = 'toefl_v1', $app = document.getElementById('app');
const SEC = {
  'diag': 'Diagnóstico', 'listen-choose': 'Listening · Elige', 'listen-conv': 'Listening · Conversaciones',
  'listen-talk': 'Listening · Charlas', 'speak-repeat': 'Speaking · Repetir', 'speak-interview': 'Speaking · Entrevista',
  'write-build': 'Writing · Construir', 'write-email': 'Writing · Email', 'write-discussion': 'Writing · Discusión', 'mock': 'Simulacro (banda 1-6)'
};
const NAV = {
  'mock': ['🏁 Simulacro completo', 'Las 4 secciones con banda 1-6'],
  'listen/choose': ['Listening · Elige la respuesta', '12 audios cortos al azar'],
  'listen/conv': ['Listening · Conversaciones', 'Diálogos con preguntas'],
  'listen/talk': ['Listening · Charlas', 'Charlas académicas con preguntas'],
  'speak/repeat': ['Speaking · Escucha y repite', 'Graba y compara tu pronunciación'],
  'speak/interview': ['Speaking · Entrevista', '4 preguntas, 45 s cada una'],
  'write/build': ['Writing · Construye la oración', 'Ordena las palabras'],
  'write/email': ['Writing · Email', 'Escribe un correo con tiempo'],
  'write/discussion': ['Writing · Discusión académica', 'Responde en el foro']
};
const SK = { choose: 'Comprensión auditiva', grammar: 'Gramática', build: 'Orden de palabras' };
let C = null, S = load(), cleanups = [], cur = null, practice = false;

/* ---------- helpers ---------- */
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return e;
}
const pad = n => String(n).padStart(2, '0');
const dstr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const doy = () => { const n = new Date(); return Math.floor((n - new Date(n.getFullYear(), 0, 0)) / 864e5); };
const fmt = s => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };
const fix = n => Math.round(n * 100) / 100;
const norm = s => String(s).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();
const ansIdx = (o, a) => typeof a === 'number' ? a : Math.max(o.indexOf(a), o.findIndex(x => norm(x) === norm(a)));
const onLeave = f => cleanups.push(f);
const empty = () => h('p', { class: 'muted' }, 'No hay contenido disponible.');
const micNote = () => h('p', { class: 'muted' }, 'La transcripción automática funciona mejor en Chrome.');
const mount = (...n) => { $app.replaceChildren(...n); window.scrollTo(0, 0); };
const page = (t, ...n) => mount(h('a', { class: 'back', href: '#/exam' }, '← Modo examen'), h('h1', {}, t), ...n);
const rnd = () => (Math.random() * 4294967296) >>> 0;
const pick = (a, n) => shuffle(a, rnd()).slice(0, n);
function hash(s) { let x = 2166136261; for (const c of String(s)) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; }
function shuffle(a, seed) {
  let t = hash(seed);
  const r = () => { t = (t + 0x6D2B79F5) | 0; let z = Math.imul(t ^ t >>> 15, 1 | t); z = z + Math.imul(z ^ z >>> 7, 61 | z) ^ z; return ((z ^ z >>> 14) >>> 0) / 4294967296; };
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  if (b.length > 1 && b.join('\u0000') === a.join('\u0000')) [b[0], b[1]] = [b[1], b[0]];
  return b;
}

/* ---------- state ---------- */
function load() {
  const d = { diag: null, results: [], streakDays: [], writings: [] };
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object') return Object.assign(d, s); } catch { }
  return d;
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } if (window.cloudSave) window.cloudSave(); };
function addResult(sec, id, score, max) {
  const r = { sec, id, score, max, date: new Date().toISOString() };
  S.results.push(r);
  const t = dstr(new Date());
  if (!S.streakDays.includes(t)) S.streakDays.push(t);
  save();
  return r;
}
function streak() {
  const set = new Set(S.streakDays), d = new Date();
  if (!set.has(dstr(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(dstr(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/* ---------- audio ---------- */
const audioUrl = id => `audio/${id}.mp3`;
const stopAudio = () => { if (cur) { cur.pause(); cur = null; } };
function play(id, onend, onerr) {
  stopAudio();
  const a = new Audio(audioUrl(id));
  cur = a;
  a.onended = () => onend && onend();
  a.onerror = () => { if (cur === a && onerr) onerr(); };
  a.play().catch(() => { if (cur === a && onerr) onerr(); });
  return a;
}
function audioBtn(id, max, label = '▶ Escuchar') {
  let n = 0;
  const st = h('span', { class: 'muted' }), b = h('button', { class: 'btn primary' }, label);
  const upd = () => { b.disabled = n >= max; st.textContent = n >= max ? 'Sin más reproducciones' : max > 50 ? '' : `Reproducciones restantes: ${max - n}`; };
  b.onclick = () => { n++; upd(); play(id, null, () => { n--; upd(); st.textContent = 'Audio no disponible'; }); };
  upd();
  return h('div', { class: 'row' }, b, st);
}
function player(id, onend) {
  stopAudio();
  const a = new Audio(audioUrl(id));
  cur = a;
  const btn = h('button', { class: 'btn primary' }, '▶ Reproducir'), fill = h('i'), bar = h('div', { class: 'bar' }, fill);
  const tm = h('span', { class: 'muted' }, '0:00'), err = h('div', { class: 'err' });
  const fail = () => { err.textContent = 'Audio no disponible. Usa «Ya escuché» para continuar.'; };
  btn.onclick = () => { if (a.paused) { cur = a; a.play().catch(fail); } else a.pause(); };
  a.onplay = () => { btn.textContent = '⏸ Pausa'; };
  a.onpause = () => { btn.textContent = '▶ Reproducir'; };
  a.ontimeupdate = () => { fill.style.width = (a.duration ? a.currentTime / a.duration * 100 : 0) + '%'; tm.textContent = `${fmt(a.currentTime)} / ${fmt(a.duration)}`; };
  a.onended = onend;
  a.onerror = fail;
  bar.onclick = e => { if (a.duration) { const r = bar.getBoundingClientRect(); a.currentTime = (e.clientX - r.left) / r.width * a.duration; } };
  return h('div', { class: 'card' }, h('div', { class: 'row' }, btn, tm), bar, err);
}

/* ---------- recording ---------- */
const micMsg = e => !e ? 'No se pudo usar el micrófono.'
  : e.name === 'NotAllowedError' ? 'Permiso de micrófono denegado. Actívalo en el navegador y reintenta.'
  : e.name === 'NotFoundError' ? 'No se encontró ningún micrófono.'
  : e.message || 'No se pudo usar el micrófono.';
async function openRec(continuous) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder)
    throw new Error('Este navegador no permite grabar audio (requiere HTTPS o localhost y MediaRecorder).');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const rec = new MediaRecorder(stream), chunks = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let sr = null, text = '', stopped = false, srEnded = true, t0 = 0;
  if (SR) {
    try {
      sr = new SR(); sr.lang = 'en-US'; sr.interimResults = false; sr.continuous = !!continuous;
      sr.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) text += e.results[i][0].transcript + ' '; };
      sr.onend = () => { srEnded = true; if (!stopped && continuous) { try { sr.start(); srEnded = false; } catch { } } };
      sr.onerror = () => { };
    } catch { sr = null; }
  }
  return {
    start() { t0 = performance.now(); rec.start(); if (sr) { try { sr.start(); srEnded = false; } catch { } } },
    stop() {
      return new Promise(res => {
        stopped = true;
        let sent = false;
        const fin = () => {
          if (sent) return; sent = true;
          const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
          res({ url: URL.createObjectURL(blob), text: text.trim(), ms: performance.now() - t0, hasSR: !!sr });
        };
        rec.onstop = () => {
          stream.getTracks().forEach(t => t.stop());
          if (sr && !srEnded) { sr.onend = fin; try { sr.stop(); } catch { fin(); } setTimeout(fin, 1500); } else fin();
        };
        if (rec.state === 'inactive') rec.onstop(); else rec.stop();
      });
    },
    cancel() {
      stopped = true;
      try { if (sr) sr.abort(); } catch { }
      try { if (rec.state !== 'inactive') rec.stop(); } catch { }
      stream.getTracks().forEach(t => t.stop());
    }
  };
}
function countdown(sec, tick, end) {
  let n = sec;
  tick(n);
  const t = setInterval(() => { n--; tick(n); if (n <= 0) { clearInterval(t); end(); } }, 1000);
  const c = () => clearInterval(t);
  onLeave(c);
  return c;
}
const yg = t => 'https://youglish.com/pronounce/' + encodeURIComponent(t) + '/english/us';
function diffWords(target, said) {
  const a = norm(target).split(' ').filter(Boolean), b = norm(said).split(' ').filter(Boolean);
  const n = a.length, m = b.length, L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0, ok = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { out.push(['ok', a[i]]); i++; j++; ok++; }
    else if (L[i + 1][j] >= L[i][j + 1]) out.push(['miss', a[i++]]);
    else out.push(['extra', b[j++]]);
  }
  while (i < n) out.push(['miss', a[i++]]);
  while (j < m) out.push(['extra', b[j++]]);
  return { out, acc: n ? ok / n : 0 };
}
async function copy(text, btn) {
  let ok = true;
  try { await navigator.clipboard.writeText(text); } catch {
    const t = h('textarea', { style: 'position:fixed;left:-9999px;top:0', readonly: true });
    t.value = text; document.body.append(t); t.select();
    try { t.setSelectionRange(0, text.length); ok = document.execCommand('copy'); } catch { ok = false; }
    t.remove();
  }
  const old = btn.textContent;
  btn.textContent = ok ? '✔ Copiado' : 'No se pudo copiar';
  setTimeout(() => { btn.textContent = old; }, 2000);
}
const raterPrompt = (task, ctx, answer) => Object.assign(new String(`You are a strict TOEFL iBT rater (2026 format). Task: ${task}.
${ctx}

My answer:
"""${answer}"""

Reply in Spanish (keep every English example in English):
1. Banda 0-5 según la rúbrica oficial de esta tarea y nivel MCER estimado.
2. Lo que hice bien (2 puntos).
3. Errores, uno por línea: ❌ original → ✅ corrección — explicación breve.
4. Una versión mejorada nivel B2-C1 que conserve mis ideas.
5. 3 frases útiles para memorizar.
Termina con la línea: BANDA FINAL: x/5`), { task, ctx, answer });
function claudeBox(sec, id, prompt, onSave) {
  const go = h('button', {
    class: 'btn', onclick: () => { copy(String(prompt), go); window.open('https://claude.ai/new?q=' + encodeURIComponent(String(prompt)), '_blank', 'noopener'); }
  }, '✨ Calificar con Claude');
  const band = h('input', { type: 'number', min: 0, max: 5, step: 0.5, placeholder: '0-5', style: 'width:5em' });
  const sv = h('button', {
    class: 'btn', onclick: () => {
      const v = Math.min(5, Math.max(0, +band.value));
      if (band.value === '' || isNaN(v)) return;
      addResult(sec, id + '·IA', v, 5); save();
      sv.disabled = true; sv.textContent = `Guardada · ${v}/5`; if (onSave) onSave(v);
    }
  }, 'Guardar banda');
  return h('div', { class: 'card' }, h('h2', {}, 'Calificación con IA'),
    prompt.task ? autoBox(sec, id, prompt, onSave) : '',
    h('p', { class: 'muted' }, 'Se abre claude.ai con tu respuesta y la rúbrica (también queda copiado). Anota aquí la BANDA FINAL.'),
    h('div', { class: 'row' }, go), h('label', { class: 'row' }, 'Banda de Claude: ', band, sv), cardsBox());
}

/* ---------- generic widgets ---------- */
function seq(items, render, finish) {
  const box = h('div');
  let i = 0, score = 0;
  const rec = [];
  const step = () => {
    if (i >= items.length) { box.replaceChildren(...finish(score, rec)); window.scrollTo(0, 0); return; }
    const it = items[i], nx = h('div', { class: 'row' });
    let done = false;
    const ans = (pts, extra) => {
      if (done) return; done = true;
      score += +pts; rec.push({ it, pts: +pts, extra });
      nx.append(h('button', { class: 'btn primary', onclick: () => { i++; step(); } }, i + 1 < items.length ? 'Siguiente →' : 'Ver resultado'));
    };
    box.replaceChildren(
      h('div', { class: 'muted' }, `${i + 1}/${items.length}`),
      h('div', { class: 'bar' }, h('i', { style: `width:${i / items.length * 100}%` })),
      render(it, ans), nx);
  };
  step();
  return box;
}
function mcq(opts0, answer, onPick) {
  const ord = shuffle(opts0.map((_, i) => i), rnd()), opts = ord.map(i => opts0[i]);
  const ai = ord.indexOf(ansIdx(opts0, answer));
  const bs = opts.map((o, i) => h('button', {
    class: 'opt', onclick: () => {
      bs.forEach((b, j) => { b.disabled = true; if (j === ai) b.classList.add('ok'); else if (j === i) b.classList.add('bad'); });
      onPick(i === ai, i);
    }
  }, o));
  return h('div', { class: 'opts' }, bs);
}
function buildUI(it, ans) {
  const pool = shuffle(it.words, rnd()), picked = [];
  let locked = false;
  const line = h('div', { class: 'line' }), bank = h('div', { class: 'bank' }), fb = h('div');
  const draw = () => {
    line.replaceChildren(...(picked.length
      ? picked.map(i => h('button', { class: 'chip', onclick: () => { if (!locked) { picked.splice(picked.indexOf(i), 1); draw(); } } }, pool[i]))
      : [h('span', { class: 'muted' }, 'Toca las palabras en orden')]));
    bank.replaceChildren(...pool.map((w, i) => h('button', { class: 'chip', disabled: locked || picked.includes(i), onclick: () => { picked.push(i); draw(); } }, w)));
  };
  const chk = h('button', {
    class: 'btn primary', onclick: () => {
      if (locked || !picked.length) return;
      locked = true; chk.disabled = true; draw();
      const ok = norm(picked.map(i => pool[i]).join(' ')) === norm(it.answer);
      fb.replaceChildren(h('p', { class: ok ? 'good' : 'bad' }, ok ? '✔ Correcto' : '✘ Incorrecto'), ok ? null : h('p', {}, 'Respuesta: ', h('b', {}, it.answer)));
      ans(ok);
    }
  }, 'Revisar');
  draw();
  return h('div', { class: 'card' }, h('p', {}, it.context), line, bank, h('div', { class: 'row' }, chk), fb);
}
const scoreCard = (s, max) => h('div', { class: 'card' }, h('div', { class: 'big' }, `${fix(s)}/${max}`), h('p', { class: 'muted' }, `${max ? Math.round(s / max * 100) : 0}%`));
const endBtns = () => h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => route() }, 'Repetir'), h('a', { class: 'btn primary', href: '#/' }, 'Inicio'));
function chooser(title, list, label, open) {
  page(title, list.length ? h('div', { class: 'opts' }, list.map(it => h('button', { class: 'opt', onclick: () => open(it) }, label(it)))) : empty());
}

/* ---------- screens ---------- */
function home() {
  const plan = [
    ['Speaking', 15, ['speak/interview', 'speak/repeat'][doy() % 2]],
    ['Writing', 15, ['write/discussion', 'write/email', 'write/build'][doy() % 3]],
    ['Listening', 5, ['listen/choose', 'listen/conv', 'listen/talk'][doy() % 3]]
  ];
  mount(
    h('h1', {}, 'Inglés para el TOEFL · meta B2'),
    h('div', { class: 'card' },
      h('div', { class: 'big' }, `🔥 Racha: ${streak()} día(s)`),
      S.diag
        ? h('p', {}, 'Nivel estimado: ', h('b', {}, S.diag.level), ` (${S.diag.score}%) · `, h('a', { href: '#/diag' }, 'repetir diagnóstico'))
        : h('p', {}, h('a', { class: 'btn primary', href: '#/diag' }, 'Haz el diagnóstico primero'))),
    h('div', { class: 'card' }, h('h2', {}, 'Plan de hoy (~35 min)'),
      h('ul', {}, plan.map(([k, m, p]) => h('li', {}, `${k} (~${m} min): `, h('a', { href: '#/' + p }, NAV[p][0]))))),
    h('div', { class: 'grid' }, Object.entries(NAV).map(([p, [t, d]]) => h('a', { class: 'card', href: '#/' + p }, h('b', {}, t), h('div', { class: 'muted' }, d)))),
    h('p', {}, h('a', { href: '#/progress' }, 'Ver mi progreso →')));
}

function diag() {
  const D = Array.isArray(C.diagnostic) ? C.diagnostic : (C.diagnostic && C.diagnostic.items) || [];
  if (!D.length) return page('Diagnóstico', empty());
  page('Diagnóstico', seq(D, (it, ans) => {
    if (it.type === 'build') return buildUI(it, ans);
    return h('div', { class: 'card' },
      it.type === 'choose' ? [h('p', {}, 'Escucha y elige la opción correcta.'), audioBtn(it.id, 3)] : h('p', { class: 'big' }, it.text),
      mcq(it.options, it.answer, ans));
  }, (score, rec) => {
    const W = { A2: 1, B1: 2, B2: 3 }, by = {};
    let tot = 0, got = 0;
    rec.forEach(r => {
      const w = W[r.it.level] || 2, k = SK[r.it.type] || r.it.type;
      tot += w; got += w * r.pts;
      const b = by[k] = by[k] || [0, 0]; b[0] += r.pts; b[1]++;
    });
    const pct = tot ? Math.round(got / tot * 100) : 0, level = pct < 45 ? 'A2' : pct < 70 ? 'B1' : pct < 88 ? 'B1+' : 'B2';
    S.diag = { level, score: pct, date: new Date().toISOString() };
    addResult('diag', 'diag', score, rec.length);
    return [
      h('div', { class: 'card' }, h('div', { class: 'big' }, `Nivel estimado: ${level}`), h('p', {}, `Puntaje ponderado: ${pct}% · Aciertos: ${score}/${rec.length}`)),
      h('div', { class: 'card' }, h('h2', {}, 'Por habilidad'), Object.entries(by).map(([k, [a, b]]) => h('p', {}, `${k}: ${a}/${b}`))),
      endBtns()];
  }));
}

function listenChoose() {
  const L = pick((C.listening && C.listening.choose) || [], 12);
  if (!L.length) return page('Listening · Elige la respuesta', empty());
  page('Listening · Elige la respuesta', seq(L, (it, ans) => {
    const tr = h('p', { class: 'muted' });
    return h('div', { class: 'card' }, audioBtn(it.id, 2), mcq(it.options, it.answer, ok => { tr.textContent = 'Transcripción: ' + it.say; ans(ok); }), tr);
  }, s => { addResult('listen-choose', 'choose', s, L.length); return [scoreCard(s, L.length), endBtns()]; }));
}

function listenList(kind, title, sec) {
  const L = (C.listening && C.listening[kind]) || [];
  const view = () => page(title, L.length ? h('div', { class: 'opts' }, L.map(it => h('button', { class: 'opt', onclick: () => open(it) }, it.title || it.id))) : empty());
  const open = it => {
    const qs = it.questions || [];
    let done = 0, score = 0;
    const sum = h('div'), qBox = h('div', { hidden: true }), trBox = h('div', { class: 'card', hidden: true }, (it.dialog || []).map(([v, t]) => h('p', {}, h('b', {}, v + ': '), t)));
    const tr = h('button', { class: 'btn', disabled: true, onclick: () => { trBox.hidden = !trBox.hidden; } }, 'Ver transcripción');
    qs.forEach((q, i) => qBox.append(h('div', { class: 'card' }, h('b', {}, `${i + 1}. ${q.q}`),
      mcq(q.options, q.answer, ok => {
        if (ok) score++;
        if (++done === qs.length) { addResult(sec, it.id, score, qs.length); tr.disabled = false; sum.replaceChildren(scoreCard(score, qs.length)); }
      }))));
    const show = () => { qBox.hidden = false; };
    page(it.title || it.id,
      h('button', { class: 'btn', onclick: view }, '← Lista'),
      player(it.id, show),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: show }, 'Ya escuché'), tr),
      trBox, qBox, sum);
  };
  view();
}

function recItem(it, ans) {
  const msg = h('div', { class: 'err' }), out = h('div'), rb = h('button', { class: 'btn primary' }, '🎙 Grabar');
  let r = null;
  const show = res => {
    out.replaceChildren(h('p', {}, h('a', { href: yg(it.say.split(' ').slice(0, 4).join(' ')), target: '_blank', rel: 'noopener' }, '🎬 Escuchar frases parecidas en YouGlish')), h('div', { class: 'row' },
      h('div', {}, h('div', { class: 'muted' }, 'Tu grabación'), h('audio', { controls: true, src: res.url })),
      h('div', {}, h('div', { class: 'muted' }, 'Modelo'), h('audio', { controls: true, src: audioUrl(it.id), preload: 'none' }))));
    if (res.text) {
      const d = diffWords(it.say, res.text);
      out.append(h('p', { class: 'big' }, d.out.map(([c, w]) => [c === 'miss' ? h('a', { class: 'w-miss', href: yg(w), target: '_blank', rel: 'noopener', title: 'Escuchar en YouGlish' }, w) : h('span', { class: 'w-' + c }, w), ' '])), h('p', {}, `Precisión: ${Math.round(d.acc * 100)}%`), d.acc < 1 ? h('p', { class: 'muted' }, 'Toca una palabra en rojo para oírla en videos reales (YouGlish).') : '');
      ans(d.acc);
    } else {
      const bs = [['Bien', 3], ['Regular', 2], ['Mal', 1]].map(([l, v]) => h('button', { class: 'btn', onclick: () => { bs.forEach(b => { b.disabled = true; }); ans(v / 3); } }, l));
      out.append(h('p', { class: 'muted' }, (res.hasSR ? 'No se reconoció voz.' : 'Sin reconocimiento automático en este navegador.') + ' Autoevalúate:'), h('p', {}, 'Texto: ', it.say), h('div', { class: 'row' }, bs));
    }
  };
  rb.onclick = async () => {
    if (r) { const c = r; r = null; rb.textContent = '🎙 Grabar'; rb.disabled = true; const res = await c.stop(); rb.disabled = false; show(res); return; }
    msg.textContent = ''; stopAudio();
    try { const x = await openRec(false); onLeave(() => x.cancel()); x.start(); r = x; rb.textContent = '⏹ Detener'; }
    catch (e) { msg.textContent = micMsg(e); }
  };
  return h('div', { class: 'card' }, h('p', {}, 'Escucha el modelo y repite la frase.'), audioBtn(it.id, 99, '▶ Modelo'), h('div', { class: 'row' }, rb), msg, out);
}
function speakRepeat() {
  const L = pick((C.speaking && C.speaking.repeat) || [], 10);
  if (!L.length) return page('Speaking · Escucha y repite', empty());
  page('Speaking · Escucha y repite', micNote(), seq(L, recItem,
    s => { addResult('speak-repeat', 'repeat', fix(s), L.length); return [scoreCard(s, L.length), endBtns()]; }));
}

function interviewQ(q, ans) {
  const prep = practice ? 15 : 3;
  const status = h('div', { class: 'big' }), msg = h('div', { class: 'err' }), out = h('div'), box = h('div');
  const stopBtn = h('button', { class: 'btn', hidden: true }, '⏹ Terminar respuesta');
  const go = h('button', { class: 'btn primary' }, '🎙 Empezar');
  let r = null, cd = null, ended = false;
  const analyze = res => {
    status.textContent = '✔ Grabación terminada';
    out.replaceChildren(h('audio', { controls: true, src: res.url }), box);
    const show = text => {
      const words = (text.match(/\S+/g) || []).length, wpm = Math.round(words / (Math.max(res.ms, 1000) / 60000));
      const fill = (text.toLowerCase().match(/\b(?:um+|uh+|like|you know)\b/g) || []).length;
      const names = ['Fluidez', 'Pronunciación', 'Gramática', 'Contenido'], vals = names.map(() => 3);
      const sv = h('button', {
        class: 'btn primary', onclick: () => {
          const avg = Math.round(vals.reduce((a, b) => a + b, 0) / names.length * 10) / 10;
          addResult('speak-interview', q.id, avg, 5);
          if (text) { S.writings.push({ id: q.id, text, words, date: new Date().toISOString() }); save(); }
          sv.disabled = true; sv.textContent = `Guardado · ${avg}/5`; ans(avg / 5, avg);
        }
      }, 'Guardar autoevaluación');
      const ai = claudeBox('speak-interview', q.id, raterPrompt('Speaking · Take an Interview (45 s answer)',
        `Interviewer question: ${q.say}\nThe answer is an automatic speech transcription: ignore punctuation/capitalization and possible recognition errors. Measured: ${wpm} words per minute, ${fill} fillers, ${words} words.`, text));
      box.replaceChildren(
        h('p', {}, h('b', {}, 'Pregunta: '), q.say),
        h('p', {}, h('b', {}, 'Transcripción: '), text || '(vacía)'),
        h('p', {}, `Palabras: ${words} · WPM: ${wpm} · Muletillas (um, uh, like, you know): ${fill}`),
        h('div', { class: 'card' }, h('h2', {}, 'Autoevaluación (0-5)'),
          names.map((n, i) => { const v = h('b', {}, '3'); return h('label', { class: 'row' }, `${n}: `, v, h('input', { type: 'range', min: 0, max: 5, step: 1, value: 3, oninput: e => { vals[i] = +e.target.value; v.textContent = vals[i]; } })); }),
          h('div', { class: 'row' }, sv)),
        text ? ai : '',
        h('details', {}, h('summary', {}, 'Respuesta modelo'), h('p', {}, q.model)));
    };
    if (res.text) show(res.text);
    else {
      const ta = h('textarea', { rows: 4, placeholder: 'Escribe lo que dijiste para calcular las métricas' });
      box.replaceChildren(h('p', { class: 'muted' }, res.hasSR ? 'No se detectó voz en la transcripción.' : 'Tu navegador no tiene reconocimiento de voz (usa Chrome).'), ta,
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => show(ta.value.trim()) }, 'Calcular')));
    }
  };
  const end = async () => {
    if (ended || !r) return;
    ended = true; if (cd) cd(); stopBtn.hidden = true; status.textContent = 'Procesando…';
    analyze(await r.stop());
  };
  go.onclick = async () => {
    go.disabled = true; msg.textContent = ''; stopAudio();
    try { r = await openRec(true); const x = r; onLeave(() => x.cancel()); }
    catch (e) { msg.textContent = micMsg(e); go.disabled = false; return; }
    cd = countdown(prep, n => { status.textContent = `Prepárate… ${n}`; }, () => {
      r.start(); stopBtn.hidden = false;
      cd = countdown(45, n => { status.textContent = `🔴 Grabando · ${n} s`; }, end);
    });
  };
  stopBtn.onclick = end;
  return h('div', { class: 'card' },
    h('p', { class: 'big' }, 'Pregunta'), audioBtn(q.id, 3, '▶ Escuchar pregunta'),
    h('p', { class: 'muted' }, `0 s de preparación en el examen real · aquí: ${prep} s${practice ? ' (modo práctica)' : ''}`),
    h('div', { class: 'row' }, go, stopBtn, h('button', { class: 'btn', onclick: () => { stopAudio(); if (r) r.cancel(); if (cd) cd(); ans(0, 0); } }, 'Omitir')),
    status, msg, out);
}
function interview() {
  const L = (C.speaking && C.speaking.interview) || [];
  const run = set => {
    const qs = (set.questions || []).slice(0, 4);
    page(set.title || set.id, micNote(), seq(qs, interviewQ, (s, rec) => {
      const avg = rec.reduce((a, r) => a + (r.extra || 0), 0) / (rec.length || 1);
      return [h('div', { class: 'card' }, h('div', { class: 'big' }, `Promedio: ${avg.toFixed(1)}/5`)), endBtns()];
    }));
  };
  page('Speaking · Entrevista',
    h('div', { class: 'card' }, h('p', {}, '0 s de preparación en el examen real.'),
      h('label', {}, h('input', { type: 'checkbox', checked: practice, onchange: e => { practice = e.target.checked; } }), ' Modo práctica: 15 s de preparación')),
    micNote(),
    L.length ? h('div', { class: 'opts' }, L.map(s => h('button', { class: 'opt', onclick: () => run(s) }, s.title || s.id))) : empty());
}

function writeBuild() {
  const L = pick((C.writing && C.writing.build) || [], 10);
  if (!L.length) return page('Writing · Construye la oración', empty());
  page('Writing · Construye la oración', seq(L, buildUI, s => { addResult('write-build', 'build', s, L.length); return [scoreCard(s, L.length), endBtns()]; }));
}

function writer(o) {
  const secs = o.minutes * 60;
  let left = secs, t = null, started = false, finished = false;
  const ta = h('textarea', { rows: 12, placeholder: 'Escribe aquí en inglés…', spellcheck: 'false' });
  const wc = h('span', { class: 'muted' }, `0 palabras · objetivo: ${o.target}`), tm = h('span', { class: 'timer' }, fmt(secs)), out = h('div');
  const words = () => (ta.value.match(/\S+/g) || []).length;
  const fin = h('button', { class: 'btn primary', onclick: finish }, 'Terminar');
  ta.addEventListener('input', () => {
    wc.textContent = `${words()} palabras · objetivo: ${o.target}`;
    if (started || finished) return;
    started = true;
    t = setInterval(() => {
      left--;
      if (left <= 0) { clearInterval(t); tm.textContent = 'Tiempo terminado'; tm.classList.add('bad'); } else tm.textContent = fmt(left);
    }, 1000);
    onLeave(() => clearInterval(t));
  });
  function finish() {
    if (finished) return;
    finished = true; clearInterval(t); ta.readOnly = true; fin.disabled = true;
    const text = ta.value.trim(), n = words();
    if (text) { S.writings.push({ id: o.id, text, words: n, date: new Date().toISOString() }); save(); }
    const boxes = o.checks.map(c => h('input', { type: 'checkbox', checked: c.auto ? c.auto(text, n) : false, disabled: !!c.auto }));
    const sc = h('b'), r0 = addResult(o.sec, o.id, 0, boxes.length);
    const upd = () => { const k = boxes.filter(b => b.checked).length; r0.score = k; save(); sc.textContent = `${k}/${boxes.length}`; };
    boxes.forEach(b => b.addEventListener('change', upd));
    upd();
    const use = o.onDone ? h('button', { class: 'btn', onclick: () => { use.disabled = true; o.onDone(boxes.filter(b => b.checked).length / boxes.length); } }, 'Usar mi autoevaluación') : '';
    out.replaceChildren(
      h('div', { class: 'card' }, h('h2', {}, 'Autoevaluación'), o.checks.map((c, i) => h('label', { class: 'row' }, boxes[i], c.t)), h('p', {}, 'Puntaje: ', sc), use),
      text ? claudeBox(o.sec, o.id, o.prompt(text), o.onDone && (v => o.onDone(v / 5))) : '',
      h('details', { class: 'card' }, h('summary', {}, 'Respuesta modelo'), h('pre', { class: 't' }, o.model)),
      h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/progress' }, 'Ver progreso')));
  }
  return h('div', {}, ...o.top, h('div', { class: 'row' }, '⏱', tm, wc), ta, h('div', { class: 'row' }, fin), out);
}
const emailOpts = (it, onDone) => {
  const tasks = it.tasks || [];
  return {
    sec: 'write-email', id: it.id, minutes: it.minutes || 7, target: '~100+ palabras', onDone,
    top: [h('div', { class: 'card' }, h('p', {}, it.situation), h('p', {}, h('b', {}, 'To: '), it.to), h('ul', {}, tasks.map(x => h('li', {}, x))))],
    checks: [...tasks.map(x => ({ t: 'Cubrí: ' + x })), { t: 'Incluí saludo y cierre apropiados' }, { t: 'Usé un registro cortés y adecuado' }],
    model: it.model,
    prompt: txt => raterPrompt('Writing · Write an Email (7 min)', `Situation: ${it.situation}\nRecipient: ${it.to}\nTasks: ${tasks.join('; ')}`, txt)
  };
};
const CEFR = b => ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'][Math.min(5, Math.max(0, Math.round(b) - 1))];
const toBand = f => Math.round((1 + 5 * Math.min(1, Math.max(0, f))) * 2) / 2;
function mock() {
  S.used = S.used || {};
  const R = C.reading || {};
  const left = Math.min(...[['ra', R.academic, 1], ['wd', C.writing.discussion, 1], ['we', C.writing.email, 1], ['iv', C.speaking.interview, 1]]
    .map(([k, a, n]) => Math.floor(((a || []).length - (S.used[k] || []).length) / n)));
  page('Simulacro TOEFL (~75 min)',
    h('div', { class: 'card' },
      h('p', {}, 'Reading (1 completar palabras, 2 textos cortos, 1 pasaje) → Listening (8 respuestas, conversación, anuncio, charla) → Writing (6 oraciones, correo, discusión) → Speaking (6 repetir, entrevista).'),
      h('p', {}, h('b', {}, `Preguntas nuevas en cada simulacro: te quedan ${left} sin repetir.`), ' Después se reinicia el banco.'),
      h('p', { class: 'muted' }, 'Necesitas micrófono y ~75 min sin interrupciones. Banda estimada 1-6 (escala TOEFL 2026).'),
      h('button', { class: 'btn primary', onclick: runMock }, 'Empezar simulacro')),
    mockChart());
}
function runMock() {
  S.used = S.used || {};
  const fresh = (a, key, n) => {
    a = a || [];
    let u = new Set(S.used[key] || []), avail = a.filter(x => !u.has(x.id));
    if (avail.length < n) { u = new Set(); avail = a.slice(); }
    const got = shuffle(avail, rnd()).slice(0, n);
    got.forEach(x => u.add(x.id)); S.used[key] = [...u];
    return got;
  };
  const R = C.reading || {}, Ls = C.listening, set = fresh(C.speaking.interview, 'iv', 1)[0];
  const items = [
    ...fresh(R.complete, 'rc', 1).map(d => ({ s: 'Reading', k: 'rc', d })),
    ...fresh(R.daily, 'rd', 2).map(d => ({ s: 'Reading', k: 'rd', d })),
    ...fresh(R.academic, 'ra', 1).map(d => ({ s: 'Reading', k: 'rd', d })),
    ...fresh(Ls.choose, 'lc', 8).map(d => ({ s: 'Listening', k: 'lc', d })),
    ...fresh(Ls.conversations, 'lv', 1).map(d => ({ s: 'Listening', k: 'conv', d })),
    ...fresh(Ls.announcements, 'la', 1).map(d => ({ s: 'Listening', k: 'conv', d })),
    ...fresh(Ls.talks, 'lt', 1).map(d => ({ s: 'Listening', k: 'conv', d })),
    ...fresh(C.writing.build, 'wb', 6).map(d => ({ s: 'Writing', k: 'build', d })),
    ...fresh(C.writing.email, 'we', 1).map(d => ({ s: 'Writing', k: 'email', d })),
    ...fresh(C.writing.discussion, 'wd', 1).map(d => ({ s: 'Writing', k: 'disc', d })),
    ...fresh(C.speaking.repeat, 'sr', 6).map(d => ({ s: 'Speaking', k: 'rep', d })),
    ...(set ? set.questions.slice(0, 4) : []).map(d => ({ s: 'Speaking', k: 'iv', d }))
  ];
  save();
  const render = (it, ans) => {
    const d = it.d, tag = h('p', { class: 'muted' }, h('b', {}, it.s));
    if (it.k === 'rc') return h('div', {}, tag, completeUI(d, (s, m) => ans(s / m)));
    if (it.k === 'rd') return h('div', {}, tag, readUI(d, (s, m) => ans(s / m)));
    if (it.k === 'lc') return h('div', {}, tag, h('div', { class: 'card' }, audioBtn(d.id, 2), mcq(d.options, d.answer, ok => ans(ok ? 1 : 0))));
    if (it.k === 'build') return h('div', {}, tag, buildUI(d, ok => ans(ok ? 1 : 0)));
    if (it.k === 'rep') return h('div', {}, tag, recItem(d, ans));
    if (it.k === 'iv') return h('div', {}, tag, interviewQ(d, ans));
    if (it.k === 'email') return h('div', {}, tag, writer(emailOpts(d, ans)));
    if (it.k === 'disc') return h('div', {}, tag, writer(discOpts(d, ans)));
    const qs = d.questions || [], qBox = h('div', { hidden: true });
    let n = 0, ok = 0;
    qs.forEach((q, i) => qBox.append(h('div', { class: 'card' }, h('b', {}, `${i + 1}. ${q.q}`), mcq(q.options, q.answer, r => { ok += r ? 1 : 0; if (++n === qs.length) ans(ok / qs.length); }))));
    const show = () => { qBox.hidden = false; };
    return h('div', {}, tag, h('p', {}, d.title), player(d.id, show), h('div', { class: 'row' }, h('button', { class: 'btn', onclick: show }, 'Ya escuché')), qBox);
  };
  page('Simulacro TOEFL (~75 min)',
    h('p', { class: 'muted' }, 'Reading → Listening → Writing → Speaking'),
    micNote(),
    seq(items, render, (_, rec) => {
      const by = {};
      rec.forEach(r => { const b = by[r.it.s] = by[r.it.s] || [0, 0]; b[0] += r.pts; b[1]++; });
      const bands = Object.fromEntries(Object.entries(by).map(([k, [a, n]]) => [k, toBand(a / n)]));
      const vals = Object.values(bands), all = Math.round(vals.reduce((a, b) => a + b, 0) / (vals.length || 1) * 2) / 2;
      addResult('mock', 'mock', all, 6);
      const hist = S.results.filter(r => r.sec === 'mock').slice(-6);
      return [
        h('div', { class: 'card' }, h('div', { class: 'big' }, `Banda ${all} · ${CEFR(all)}`), h('p', { class: 'muted' }, 'Meta B2 = banda 4')),
        h('div', { class: 'card' }, h('h2', {}, 'Por sección'), Object.entries(bands).map(([k, b]) => h('p', {}, `${k}: ${b} (${CEFR(b)})`))),
        h('div', { class: 'card' }, h('h2', {}, 'Tus simulacros'), h('p', {}, hist.map(r => `${String(r.date).slice(5, 10)}: ${r.score}`).join(' · '))),
        endBtns()];
    }));
}
function writeEmail() {
  chooser('Writing · Email', (C.writing && C.writing.email) || [], it => `${it.id} · ${(it.situation || '').slice(0, 90)}`, it => {
    page('Email · ' + it.id, writer(emailOpts(it)));
  });
}
const discOpts = (it, onDone) => {
  const st = it.students || [];
  return {
    sec: 'write-discussion', id: it.id, minutes: it.minutes || 10, target: '100+ palabras', onDone,
    top: [h('div', { class: 'card forum' }, h('b', {}, 'Professor'), h('p', {}, it.professor)),
      ...st.map(([n, x]) => h('div', { class: 'card forum' }, h('b', {}, n), h('p', {}, x)))],
    checks: [{ t: 'Expreso mi opinión con claridad' }, { t: 'Doy una razón y un ejemplo' }, { t: 'Menciono la idea de un compañero' }, { t: 'Escribí 100 palabras o más', auto: (x, n) => n >= 100 }],
    model: it.model,
    prompt: txt => raterPrompt('Writing · Academic Discussion (10 min, 100+ words)', `Professor: ${it.professor}\n${st.map(([n, x]) => `${n}: ${x}`).join('\n')}`, txt)
  };
};
function writeDiscussion() {
  chooser('Writing · Discusión académica', (C.writing && C.writing.discussion) || [], it => `${it.id} · ${(it.professor || '').slice(0, 90)}`, it => {
    page('Discusión · ' + it.id, writer(discOpts(it)));
  });
}

function progress() {
  const agg = {};
  S.results.forEach(r => { const a = agg[r.sec] = agg[r.sec] || { p: 0, n: 0 }; a.p += r.max ? r.score / r.max : 0; a.n++; });
  const exp = () => {
    const u = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }));
    const a = h('a', { href: u, download: 'toefl_progreso.json' });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  };
  let armed = false, tmr = null;
  const rb = h('button', {
    class: 'btn danger', onclick: () => {
      if (!armed) {
        armed = true; rb.textContent = '¿Seguro? Pulsa otra vez para borrar'; rb.classList.add('primary');
        tmr = setTimeout(() => { armed = false; rb.textContent = 'Borrar progreso'; rb.classList.remove('primary'); }, 4000);
        return;
      }
      clearTimeout(tmr);
      S = { diag: null, results: [], streakDays: [], writings: [] };
      save(); progress();
    }
  }, 'Borrar progreso');
  page('Mi progreso',
    h('div', { class: 'card' }, h('div', { class: 'big' }, `🔥 Racha: ${streak()} día(s)`), S.diag ? h('p', {}, `Nivel estimado: ${S.diag.level} (${S.diag.score}%)`) : h('p', { class: 'muted' }, 'Aún sin diagnóstico.')),
    mockChart(),
    h('div', { class: 'card' }, h('h2', {}, 'Promedio por sección'),
      Object.keys(agg).length ? h('table', {}, h('tr', {}, h('th', {}, 'Sección'), h('th', {}, 'Promedio'), h('th', {}, 'Intentos')),
        Object.entries(SEC).filter(([k]) => agg[k]).map(([k, l]) => h('tr', {}, h('td', {}, l), h('td', {}, Math.round(agg[k].p / agg[k].n * 100) + '%'), h('td', {}, agg[k].n)))) : h('p', { class: 'muted' }, 'Sin resultados todavía.')),
    h('div', { class: 'card' }, h('h2', {}, 'Últimos 20 resultados'),
      S.results.length ? h('table', {}, h('tr', {}, h('th', {}, 'Fecha'), h('th', {}, 'Sección'), h('th', {}, 'Ítem'), h('th', {}, 'Puntaje')),
        S.results.slice(-20).reverse().map(r => h('tr', {}, h('td', {}, String(r.date).slice(0, 10)), h('td', {}, SEC[r.sec] || r.sec), h('td', {}, r.id), h('td', {}, `${fix(r.score)}/${r.max}`)))) : h('p', { class: 'muted' }, '—')),
    h('div', { class: 'card' }, h('h2', {}, 'Mis escritos y transcripciones'),
      S.writings.length ? S.writings.slice().reverse().map(w => h('details', {}, h('summary', {}, `${String(w.date).slice(0, 10)} · ${w.id} · ${w.words} palabras`), h('pre', { class: 't' }, w.text))) : h('p', { class: 'muted' }, 'Aún no hay escritos.')),
    offlineBtn(),
    h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: exp }, 'Exportar JSON'), rb));
}

/* ---------- router ---------- */
const ROUTES = {
  '': home, 'diag': diag, 'listen/choose': listenChoose,
  'listen/conv': () => listenList('conversations', 'Listening · Conversaciones', 'listen-conv'),
  'listen/talk': () => listenList('talks', 'Listening · Charlas', 'listen-talk'),
  'speak/repeat': speakRepeat, 'speak/interview': interview,
  'write/build': writeBuild, 'write/email': writeEmail, 'write/discussion': writeDiscussion, 'mock': mock, 'progress': progress
};
function route() {
  cleanups.forEach(f => { try { f(); } catch { } });
  cleanups = [];
  stopAudio();
  const p = location.hash.replace(/^#\/?/, '');
  (ROUTES[p] || home)();
}
window.addEventListener('hashchange', () => route());
const getJSON = u => fetch(u).then(r => { if (!r.ok) throw new Error(u + ' HTTP ' + r.status); return r.json(); });
Promise.all([getJSON('content.json'), getJSON('lessons.json')])
  .then(([j, k]) => { C = j; L = k; route(); })
  .catch(e => mount(h('p', { class: 'err' }, 'No se pudo cargar content.json: ' + e.message)));
