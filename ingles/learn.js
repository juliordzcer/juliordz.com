/* Modo lecciones (tipo Duolingo): camino de unidades, lecciones cortas y repaso de errores. */
let L = null;
const GOAL = 30;
const css = document.createElement('style');
css.textContent = `
.stats{display:flex;gap:14px;flex-wrap:wrap;align-items:center;font-weight:600;margin:.4rem 0 1rem}
.goal{flex:1;min-width:140px}.goal .bar{height:10px}
.bar{background:var(--border);border-radius:99px;overflow:hidden;height:8px}.bar i{display:block;height:100%;background:var(--accent);border-radius:99px;transition:width .3s}
.unit{border:1px solid var(--border);border-radius:14px;padding:12px 16px;margin:18px 0;background:var(--card)}
.unit h2{margin:.2rem 0}.path{display:flex;flex-direction:column;align-items:center;gap:14px;margin:10px 0 18px}
.node{width:78px;height:78px;border-radius:50%;border:none;font-size:2rem;cursor:pointer;background:var(--accent);color:#fff;box-shadow:0 6px 0 rgba(0,0,0,.25);transition:transform .1s}
.node:active{transform:translateY(3px);box-shadow:0 3px 0 rgba(0,0,0,.25)}
.node.done{background:#f0b400}.node.locked{background:var(--border);color:var(--muted);cursor:not-allowed;box-shadow:none}
.nodewrap{text-align:center}.nodewrap small{display:block;color:var(--muted);margin-top:6px}
.lhead{display:flex;align-items:center;gap:12px;margin:4px 0 18px}.lhead .bar{flex:1;height:14px}
.x{background:none;border:none;font-size:1.6rem;color:var(--muted);cursor:pointer;padding:4px 8px}
.prompt{font-size:1.35rem;font-weight:700;margin:.2rem 0 1rem}
.opts{display:grid;gap:10px}.opt{text-align:left;padding:14px;border:2px solid var(--border);border-radius:12px;background:var(--bg);color:var(--fg);font-size:1.05rem;cursor:pointer;box-shadow:0 3px 0 var(--border)}
.opt.sel{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 12%,var(--bg))}
.opt.good{border-color:var(--ok);background:color-mix(in srgb,var(--ok) 15%,var(--bg))}.opt.bad{border-color:var(--bad);background:color-mix(in srgb,var(--bad) 15%,var(--bg))}
.opt:disabled{opacity:.45;cursor:default}
.pairs{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.chips{display:flex;flex-wrap:wrap;gap:8px;min-height:52px;padding:8px 0}.chip{padding:10px 14px;border:2px solid var(--border);border-radius:10px;background:var(--bg);color:var(--fg);font-size:1.05rem;cursor:pointer;box-shadow:0 3px 0 var(--border)}
.answerline{border-bottom:2px solid var(--border);margin-bottom:14px}
.ain{width:100%;font:inherit;font-size:1.1rem;padding:12px;border:2px solid var(--border);border-radius:12px;background:var(--bg);color:var(--fg);min-height:90px}
.spk{display:flex;gap:10px;margin:.4rem 0 1rem}.round{width:64px;height:64px;border-radius:16px;font-size:1.6rem;border:none;background:var(--accent);color:#fff;cursor:pointer;box-shadow:0 4px 0 rgba(0,0,0,.25)}
.round.small{width:52px;height:52px;font-size:1.3rem}
.foot{position:sticky;bottom:0;margin:22px -16px -16px;padding:16px;border-top:2px solid var(--border);background:var(--bg)}
.foot.good{background:color-mix(in srgb,var(--ok) 18%,var(--bg));border-color:var(--ok)}.foot.bad{background:color-mix(in srgb,var(--bad) 15%,var(--bg));border-color:var(--bad)}
.foot b{display:block;font-size:1.2rem;margin-bottom:4px}.foot .btn{width:100%;padding:14px;font-size:1.1rem;margin:8px 0 0}
.done-card{text-align:center;padding:24px}.done-card .big{font-size:2.6rem}
.hint{color:var(--muted);font-size:.95rem}`;
document.head.append(css);

const XP = () => S.xp || 0;
const today = () => dstr(new Date());
const todayXP = () => (S.daily && S.daily.date === today()) ? S.daily.xp : 0;
const lessonDone = id => !!(S.lessons && S.lessons[id]);
const allLessons = () => L.units.flatMap(u => u.lessons);
const exId = (l, i) => `${l}_${i}`;

function canon(s) {
  return norm(String(s).replace(/[’`]/g, "'")
    .replace(/\bcan't\b/gi, 'cannot').replace(/\bwon't\b/gi, 'will not').replace(/n't\b/gi, ' not')
    .replace(/'m\b/gi, ' am').replace(/'re\b/gi, ' are').replace(/'ve\b/gi, ' have').replace(/'ll\b/gi, ' will').replace(/'d\b/gi, ' would'))
    .replace(/\bcan not\b/g, 'cannot');
}
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
/* 'ok' exacto, 'typo' casi (error de dedo), o false */
function grade(input, answers) {
  const x = canon(input);
  if (!x) return false;
  let best = Infinity;
  for (const a of answers) { const y = canon(a); if (x === y) return 'ok'; best = Math.min(best, lev(x, y) / Math.max(1, y.length)); }
  return best <= 0.06 ? 'typo' : false;
}

let actx = null;
function tone(ok) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const notes = ok ? [660, 880] : [220, 180];
    notes.forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * 0.12;
      o.frequency.value = f; o.type = ok ? 'sine' : 'square';
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(ok ? 0.25 : 0.08, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.2);
    });
  } catch { }
}
function say(id, slow) { const a = play(id); if (a && slow) a.playbackRate = 0.7; }
const sayBtns = (id, auto) => {
  if (auto) setTimeout(() => say(id), 250);
  return h('div', { class: 'spk' },
    h('button', { class: 'round', title: 'Escuchar', onclick: () => say(id) }, '🔊'),
    h('button', { class: 'round small', title: 'Más lento', onclick: () => say(id, true) }, '🐢'));
};

/* ---------- camino ---------- */
function path() {
  const lessons = allLessons();
  const review = (S.mistakes || []).length;
  const goalPct = Math.min(100, todayXP() / GOAL * 100);
  const units = L.units.map(u => h('div', { class: 'unit' },
    h('h2', {}, u.title), h('p', { class: 'muted' }, u.desc),
    h('div', { class: 'path' }, u.lessons.map((l, k) => {
      const gi = lessons.indexOf(l), open = gi === 0 || lessonDone(lessons[gi - 1].id), done = lessonDone(l.id);
      const off = [0, 60, 90, 60, 0, -60, -90, -60][k % 8];
      return h('div', { class: 'nodewrap', style: `transform:translateX(${off}px)` },
        h('button', { class: 'node' + (done ? ' done' : open ? '' : ' locked'), disabled: !open, onclick: () => { location.hash = '#/lesson/' + l.id; } }, done ? '✓' : open ? l.icon : '🔒'),
        h('small', {}, l.title));
    }))));
  mount(
    h('h1', {}, 'Inglés · meta B2'),
    h('div', { class: 'stats' },
      h('span', {}, `🔥 ${streak()}`), h('span', {}, `⚡ ${XP()} XP`),
      h('div', { class: 'goal' }, h('div', { class: 'muted' }, `Meta diaria: ${todayXP()}/${GOAL} XP`), h('div', { class: 'bar' }, h('i', { style: `width:${goalPct}%` })))),
    h('div', { class: 'row' }, review ? h('a', { class: 'btn primary', href: '#/lesson/review' }, `🔁 Repasar errores (${review})`) : '',
      h('a', { class: 'btn', href: '#/vocab' }, `🗂 Vocabulario${dueCount() ? ` (${dueCount()} por repasar)` : ''}`), h('a', { class: 'btn', href: '#/mock' }, '🏁 Simulacro')),
    ...units,
    h('div', { class: 'card' }, h('b', {}, '🎯 Modo examen TOEFL'), h('p', { class: 'muted' }, 'Entrevista, emails, discusión académica, listening largo y diagnóstico.'),
      h('a', { class: 'btn', href: '#/exam' }, 'Abrir modo examen'), h('a', { class: 'btn', href: '#/progress' }, 'Mi progreso')));
}

/* ---------- ejercicios: cada uno devuelve {node, ready(), check()} ---------- */
function exListen(e, id) {
  let sel = -1; const bs = e.options.map((o, i) => h('button', { class: 'opt', onclick: () => { sel = i; bs.forEach((b, j) => b.classList.toggle('sel', j === i)); upd(); } }, o));
  let upd = () => { };
  return {
    node: h('div', {}, h('div', { class: 'prompt' }, e.q || '¿Qué escuchaste?'), sayBtns(id, true), h('div', { class: 'opts' }, bs)),
    ready: () => sel >= 0, onChange: f => { upd = f; },
    check: () => ({ ok: sel === e.answer, correct: e.options[e.answer], mark: () => { bs[e.answer].classList.add('good'); if (sel !== e.answer) bs[sel].classList.add('bad'); } })
  };
}
function exMC(e, title) {
  let sel = -1, upd = () => { };
  const bs = e.options.map((o, i) => h('button', { class: 'opt', onclick: () => { sel = i; bs.forEach((b, j) => b.classList.toggle('sel', j === i)); upd(); } }, o));
  const parts = e.text ? e.text.split('___') : null;
  return {
    node: h('div', {}, h('div', { class: 'prompt' }, title),
      parts ? h('p', { class: 'big' }, parts[0], h('b', {}, ' ____ '), parts.slice(1).join('___')) : '',
      e.es ? h('p', { class: 'hint' }, '💡 ' + e.es) : '', h('div', { class: 'opts' }, bs)),
    ready: () => sel >= 0, onChange: f => { upd = f; },
    check: () => ({ ok: sel === e.answer, correct: parts ? e.text.replace('___', e.options[e.answer]) : e.options[e.answer], mark: () => { bs[e.answer].classList.add('good'); if (sel !== e.answer) bs[sel].classList.add('bad'); } })
  };
}
function exType(e, id, title, answers, extra) {
  const ta = h('textarea', { class: 'ain', placeholder: 'Escribe en inglés', autocapitalize: 'sentences', spellcheck: 'false' });
  let upd = () => { }; ta.oninput = () => upd();
  ta.onkeydown = ev => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); if (ta.value.trim()) document.querySelector('.foot .btn')?.click(); } };
  return {
    node: h('div', {}, h('div', { class: 'prompt' }, title), extra, ta),
    ready: () => !!ta.value.trim(), onChange: f => { upd = f; }, focus: () => ta.focus(),
    check: () => { ta.disabled = true; const g = grade(ta.value, answers); return { ok: !!g, typo: g === 'typo', correct: answers[0] + (/[.?!]$/.test(answers[0]) ? '' : '') }; }
  };
}
function exOrder(e) {
  const words = shuffle(e.answer.split(' ').concat(e.extra || []), rnd());
  const line = h('div', { class: 'chips answerline' }), bank = h('div', { class: 'chips' });
  let upd = () => { };
  const chips = words.map(w => {
    const c = h('button', { class: 'chip' }, w);
    c.onclick = () => { (c.parentNode === bank ? line : bank).append(c); upd(); };
    bank.append(c); return c;
  });
  return {
    node: h('div', {}, h('div', { class: 'prompt' }, 'Traduce ordenando las palabras'), h('p', { class: 'big' }, e.es), line, bank),
    ready: () => line.children.length > 0, onChange: f => { upd = f; },
    check: () => { chips.forEach(c => { c.disabled = true; }); const said = [...line.children].map(c => c.textContent).join(' '); return { ok: canon(said) === canon(e.answer), correct: e.answer }; }
  };
}
function exMatch(e, done) {
  const L1 = shuffle(e.pairs.map(p => p[0]), rnd()), R1 = shuffle(e.pairs.map(p => p[1]), rnd());
  const map = new Map(e.pairs); let left = null, right = null, matched = 0, errors = 0;
  const mk = (txt, side) => {
    const b = h('button', { class: 'opt' }, txt);
    b.onclick = () => {
      if (side === 'l') { left && left.classList.remove('sel'); left = b; } else { right && right.classList.remove('sel'); right = b; }
      b.classList.add('sel');
      if (left && right) {
        const l = left, r = right; left = right = null;
        if (map.get(l.textContent) === r.textContent) {
          [l, r].forEach(x => { x.classList.remove('sel'); x.classList.add('good'); x.disabled = true; }); tone(true);
          if (++matched === e.pairs.length) setTimeout(() => done(errors === 0), 400);
        } else {
          errors++; tone(false);[l, r].forEach(x => { x.classList.remove('sel'); x.classList.add('bad'); setTimeout(() => x.classList.remove('bad'), 500); });
        }
      }
    };
    return b;
  };
  return { node: h('div', {}, h('div', { class: 'prompt' }, 'Une las parejas'), h('div', { class: 'pairs' }, h('div', { class: 'opts' }, L1.map(t => mk(t, 'l'))), h('div', { class: 'opts' }, R1.map(t => mk(t, 'r'))))), auto: true };
}
function exSpeak(e, id, skip) {
  let res = null, r = null, upd = () => { };
  const msg = h('p', { class: 'hint' }), out = h('div');
  const mic = h('button', { class: 'btn primary', style: 'width:100%;padding:16px;font-size:1.1rem' }, '🎙 Toca para hablar');
  mic.onclick = async () => {
    if (r) { const c = r; r = null; mic.disabled = true; mic.textContent = 'Procesando…'; const x = await c.stop(); mic.disabled = false; mic.textContent = '🎙 Intentar otra vez'; res = x; show(); upd(); return; }
    stopAudio(); msg.textContent = '';
    try { const x = await openRec(false); onLeave(() => x.cancel()); x.start(); r = x; mic.textContent = '⏹ Toca para terminar'; }
    catch (err) { msg.textContent = micMsg(err); }
  };
  const show = () => {
    if (!res.text) { out.replaceChildren(h('p', { class: 'hint' }, res.hasSR ? 'No te escuché bien. Intenta otra vez, más cerca del micrófono.' : 'Este navegador no reconoce voz (usa Chrome). Puedes saltar.')); return; }
    const d = diffWords(e.say, res.text);
    out.replaceChildren(h('p', { class: 'big' }, d.out.filter(([c]) => c !== 'extra').map(([c, w]) => [c === 'miss' ? h('a', { class: 'w-miss', href: yg(w), target: '_blank', rel: 'noopener' }, w) : h('span', { class: 'w-ok' }, w), ' '])),
      h('p', { class: 'hint' }, `Escuché: “${res.text}” · ${Math.round(d.acc * 100)}%`));
    res.acc = d.acc;
  };
  return {
    node: h('div', {}, h('div', { class: 'prompt' }, 'Lee en voz alta'), sayBtns(id, false), h('p', { class: 'big' }, e.say), mic, msg, out,
      h('button', { class: 'btn', onclick: skip }, 'No puedo hablar ahora')),
    ready: () => !!(res && res.text), onChange: f => { upd = f; },
    check: () => ({ ok: (res.acc || 0) >= 0.75, correct: e.say })
  };
}
function exWrite(e) {
  const ta = h('textarea', { class: 'ain', placeholder: 'Write in English…', style: 'min-height:140px' }), cnt = h('p', { class: 'hint' });
  const words = () => ta.value.trim().split(/\s+/).filter(Boolean).length;
  let upd = () => { };
  ta.oninput = () => { cnt.textContent = `${words()} palabras (mínimo ${e.min})`; upd(); };
  ta.oninput();
  return {
    node: h('div', {}, h('div', { class: 'prompt' }, 'Escribe'), h('p', { class: 'big' }, e.prompt), e.must ? h('p', { class: 'hint' }, 'Usa: ' + e.must.join(', ')) : '', ta, cnt),
    ready: () => words() >= Math.min(3, e.min), onChange: f => { upd = f; },
    check: () => {
      ta.disabled = true;
      const miss = (e.must || []).filter(w => !` ${canon(ta.value)} `.includes(` ${canon(w)} `));
      S.writings.push({ id: 'lesson-write', text: ta.value, words: words(), date: new Date().toISOString() });
      const ok = words() >= e.min && !miss.length;
      return { ok, correct: ok ? '' : (miss.length ? 'Te faltó usar: ' + miss.join(', ') : `Escribe al menos ${e.min} palabras.`), note: true };
    }
  };
}
function makeEx(e, id, ctl) {
  if (e.options && typeof e.answer === 'number') { const ord = shuffle(e.options.map((_, i) => i), rnd()); e = { ...e, options: ord.map(i => e.options[i]), answer: ord.indexOf(e.answer) }; }
  switch (e.t) {
    case 'listen': return exListen(e, id);
    case 'gap': return exMC(e, 'Completa la oración');
    case 'choose': return exMC(e, e.q || 'Elige la opción correcta');
    case 'dictation': return exType(e, id, 'Escribe lo que escuchas', [e.say], sayBtns(id, true));
    case 'translate': return exType(e, id, 'Traduce al inglés', e.answers, h('p', { class: 'big' }, e.es));
    case 'order': return exOrder(e);
    case 'match': return exMatch(e, ctl.autoDone);
    case 'speak': return exSpeak(e, id, ctl.skip);
    case 'write': return exWrite(e);
  }
  return { node: empty(), auto: true };
}

/* ---------- lección ---------- */
function lesson(lid) {
  let items;
  if (lid === 'review') {
    const all = new Map(allLessons().flatMap(l => l.ex.map((e, i) => [exId(l.id, i), e])));
    items = (S.mistakes || []).slice(0, 12).map(k => ({ e: all.get(k), id: k })).filter(x => x.e);
    if (!items.length) { location.hash = '#/'; return; }
  } else {
    const l = allLessons().find(x => x.id === lid);
    if (!l) { location.hash = '#/'; return; }
    const all = l.ex.map((e, i) => ({ e, id: exId(l.id, i) }));
    items = [...shuffle(all.filter(x => x.e.t !== 'write'), rnd()), ...all.filter(x => x.e.t === 'write')];
  }
  const total = items.length, queue = items.map((x, i) => i), tries = {};
  let done = 0, firstOk = 0, noSpeak = false, skipped = 0;
  document.getElementById('acct').hidden = true;
  onLeave(() => { document.getElementById('acct').hidden = false; });
  const wrong = new Set(), right = new Set(), t0 = Date.now();
  const fill = h('i', { style: 'width:0%' });
  const head = h('div', { class: 'lhead' }, h('button', { class: 'x', title: 'Salir', onclick: () => { location.hash = '#/'; } }, '✕'), h('div', { class: 'bar' }, fill));

  const next = () => {
    stopAudio();
    while (queue.length && noSpeak && items[queue[0]].e.t === 'speak') { queue.shift(); done++; skipped++; }
    fill.style.width = (done / total * 100) + '%';
    if (!queue.length) return finish();
    const k = queue[0], it = items[k];
    const foot = h('div', { class: 'foot' });
    const btn = h('button', { class: 'btn primary', disabled: true }, 'Comprobar');
    const resolve = (ok, info = {}) => {
      tone(ok);
      queue.shift();
      tries[k] = (tries[k] || 0) + 1;
      if (ok) { done++; if (tries[k] === 1) { firstOk++; right.add(it.id); } }
      else { wrong.add(it.id); if (tries[k] < 3) queue.push(k); else done++; }
      foot.className = 'foot ' + (ok ? 'good' : 'bad');
      const title = ok ? (info.typo ? '¡Bien! Ojo con la ortografía:' : ['¡Excelente!', '¡Bien hecho!', '¡Correcto!'][k % 3]) : (info.note ? 'Casi:' : 'Respuesta correcta:');
      const cont = h('button', { class: 'btn primary' }, 'Continuar');
      cont.onclick = next;
      foot.replaceChildren(h('b', {}, title), ok && !info.typo ? '' : h('div', {}, info.correct || ''), cont);
      setTimeout(() => cont.focus(), 50);
    };
    const ctl = { autoDone: ok => resolve(true, {}), skip: () => { noSpeak = true; queue.shift(); done++; skipped++; next(); } };
    const ex = makeEx(it.e, it.id, ctl);
    if (ex.auto) foot.replaceChildren(h('p', { class: 'hint' }, 'Toca una palabra y luego su pareja.'));
    else {
      ex.onChange && ex.onChange(() => { btn.disabled = !ex.ready(); });
      btn.onclick = () => { if (!ex.ready()) return; btn.disabled = true; const r = ex.check(); r.mark && r.mark(); resolve(r.ok, r); };
      foot.replaceChildren(btn);
    }
    mount(head, h('div', { class: 'lesson', 'data-ex': it.id }, ex.node), foot);
    ex.focus && setTimeout(ex.focus, 100);
  };

  function finish() {
    const acc = total - skipped ? firstOk / (total - skipped) : 1, perfect = wrong.size === 0;
    const xp = 10 + (perfect ? 5 : 0) + (lid === 'review' ? 0 : 0);
    S.xp = XP() + xp;
    S.daily = { date: today(), xp: todayXP() + xp };
    S.lessons = S.lessons || {};
    if (lid !== 'review') {
      const p = S.lessons[lid] || { best: 0, times: 0 };
      S.lessons[lid] = { best: Math.max(p.best, Math.round(acc * 100)), times: p.times + 1, date: new Date().toISOString() };
    }
    const m = new Set(S.mistakes || []);
    wrong.forEach(x => m.add(x));
    right.forEach(x => m.delete(x));
    S.mistakes = [...m];
    addResult('learn', lid, firstOk, total - skipped);
    const secs = Math.round((Date.now() - t0) / 1000);
    tone(true);
    mount(h('div', { class: 'card done-card' },
      h('div', { class: 'big' }, perfect ? '🏆' : '🎉'), h('h1', {}, perfect ? '¡Lección perfecta!' : '¡Lección completada!'),
      h('div', { class: 'stats', style: 'justify-content:center' }, h('span', {}, `⚡ +${xp} XP`), h('span', {}, `🎯 ${Math.round(acc * 100)}%`), h('span', {}, `⏱ ${fmt(secs)}`)),
      h('p', { class: 'muted' }, `Meta diaria: ${todayXP()}/${GOAL} XP · 🔥 ${streak()} día(s)`),
      wrong.size && lid !== 'review' ? h('p', { class: 'hint' }, `${wrong.size} ejercicio(s) irán a tu repaso.`) : '',
      h('a', { class: 'btn primary', href: '#/' }, 'Continuar')));
  }
  next();
}

ROUTES[''] = path;
ROUTES['exam'] = home;
const _route = route;
route = function () {
  const p = location.hash.replace(/^#\/?/, '');
  if (p.startsWith('lesson/')) {
    cleanups.forEach(f => { try { f(); } catch { } }); cleanups = []; stopAudio();
    return lesson(p.slice(7));
  }
  return _route();
};
