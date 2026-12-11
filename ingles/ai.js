'use strict';
/* Tutor IA (servicio en la laptop vía tutor.juliordz.com). Si no responde, todo lo de IA se oculta. */
const TUTOR = 'https://tutor.juliordz.com';
let aiState = { ok: null, t: 0 };
SEC['speak-ai'] = 'Speaking · Entrevista con IA';
NAV['talk'] = ['🤖 Entrevista con IA', 'Conversación con correcciones (requiere tu laptop encendida)'];

async function aiReady() {
  if (aiState.ok !== null && Date.now() - aiState.t < 60000) return aiState.ok;
  let ok = false;
  try {
    if (window.firebase && firebase.apps.length && firebase.auth().currentUser) {
      const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 3500);
      const r = await fetch(TUTOR + '/health', { signal: ctl.signal, cache: 'no-store' });
      clearTimeout(tm); ok = r.ok;
    }
  } catch { }
  aiState = { ok, t: Date.now() };
  return ok;
}
async function aiPost(path, body) {
  const u = firebase.auth().currentUser;
  if (!u) throw new Error('Inicia sesión para usar la IA');
  let r;
  try {
    r = await fetch(TUTOR + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await u.getIdToken() }, body: JSON.stringify(body) });
  } catch { aiState.t = 0; throw new Error('No hay conexión con el tutor'); }
  if (!r.ok) {
    aiState.t = 0;
    throw new Error({ 401: 'Sesión inválida', 403: 'Tu cuenta no está autorizada en el tutor', 429: 'Llegaste al límite diario', 502: 'La IA no respondió' }[r.status] || 'Error ' + r.status);
  }
  return r.json();
}
const errList = es => h('ul', {}, es.map(e => h('li', {}, h('span', { class: 'bad' }, e.original), ' → ', h('b', { class: 'good' }, e.correction), e.why ? h('span', { class: 'muted' }, ' — ' + e.why) : '')));
const errsToCards = es => addCards(es.map(e => `❌ ${e.original} → ✅ ${e.correction}${e.why ? ' — ' + e.why : ''}`).join('\n'));

function autoBox(sec, id, p, onSave) {
  const box = h('div', { hidden: true }), out = h('div');
  aiReady().then(ok => { box.hidden = !ok; });
  const go = h('button', {
    class: 'btn primary', onclick: async () => {
      go.disabled = true; go.textContent = 'Calificando…';
      try {
        const r = await aiPost('/grade', { task: p.task, context: p.ctx, answer: p.answer });
        addResult(sec, id + '·IA', r.band, 5); save();
        if (onSave) onSave(r.band);
        const es = r.errors || [], n = es.length ? errsToCards(es) : 0;
        out.replaceChildren(
          h('div', { class: 'big' }, `Banda ${r.band}/5 · ${r.cefr || ''}`), h('p', {}, r.summary || ''),
          (r.strengths || []).length ? h('p', {}, '✔ ' + r.strengths.join(' · ')) : '',
          es.length ? h('div', {}, h('h3', {}, 'Errores'), errList(es), h('p', { class: 'muted' }, n ? `${n} error(es) nuevos en tus tarjetas de repaso.` : '')) : '',
          r.improved ? h('details', { open: true }, h('summary', {}, 'Versión mejorada'), h('pre', { class: 't' }, r.improved)) : '',
          (r.phrases || []).length ? h('p', {}, 'Frases útiles: ', h('i', {}, r.phrases.join(' · '))) : '');
        go.textContent = '✔ Calificado';
      } catch (e) {
        out.replaceChildren(h('p', { class: 'err' }, e.message + '. Usa el botón de Claude.'));
        go.disabled = false; go.textContent = '⚡ Calificar automáticamente';
      }
    }
  }, '⚡ Calificar automáticamente');
  box.append(h('div', { class: 'row' }, go, h('span', { class: 'muted' }, 'Tutor IA (tu laptop)')), out);
  return box;
}

function talk() {
  const st = h('div');
  page('Speaking · Entrevista con IA', st);
  st.append(h('p', { class: 'muted' }, 'Buscando al tutor…'));
  const run = topic => {
    const turns = [], log = h('div'), ctl = h('div');
    st.replaceChildren(h('p', { class: 'muted' }, 'Tema: ' + topic), log, ctl);
    const answerUI = () => {
      const ta = h('textarea', { rows: 3, placeholder: 'Graba tu respuesta o escríbela' });
      let rec = null;
      const mic = h('button', { class: 'btn primary' }, '🎙 Responder');
      mic.onclick = async () => {
        if (rec) {
          mic.disabled = true; const x = await rec.stop(); rec = null; mic.disabled = false; mic.textContent = '🎙 Grabar otra vez';
          if (x.text) ta.value = x.text; else ta.placeholder = 'No se reconoció voz: escribe lo que dijiste';
          return;
        }
        try { speechSynthesis.cancel(); rec = await openRec(true); const r0 = rec; onLeave(() => r0.cancel()); rec.start(); mic.textContent = '⏹ Terminar'; }
        catch (e) { ta.placeholder = micMsg(e); }
      };
      const send = h('button', {
        class: 'btn', onclick: () => {
          const t = ta.value.trim(); if (!t) return;
          turns.push({ role: 'candidate', text: t }); log.append(h('div', { class: 'card' }, h('b', {}, 'Tú: '), t)); ask();
        }
      }, 'Enviar respuesta');
      ctl.replaceChildren(h('div', { class: 'row' }, mic, h('button', { class: 'btn', onclick: () => speakWord(turns[turns.length - 1].text) }, '🔊 Repetir pregunta')), ta, h('div', { class: 'row' }, send));
    };
    const ask = async () => {
      ctl.replaceChildren(h('p', { class: 'muted' }, 'El examinador está pensando…'));
      let r;
      try { r = await aiPost('/interview', { topic, turns }); }
      catch (e) { ctl.replaceChildren(h('p', { class: 'err' }, e.message), h('button', { class: 'btn', onclick: ask }, 'Reintentar')); return; }
      const cs = r.corrections || [];
      if (r.feedback || cs.length) { log.append(h('div', { class: 'card' }, r.feedback ? h('p', {}, '💬 ' + r.feedback) : '', cs.length ? errList(cs) : '')); if (cs.length) errsToCards(cs); }
      const answered = turns.filter(t => t.role === 'candidate').length;
      if (r.done || !r.next || answered >= 5) {
        addResult('speak-ai', 'talk', answered, 5);
        ctl.replaceChildren(h('div', { class: 'big' }, '✔ Entrevista terminada'), h('p', { class: 'muted' }, 'Tus correcciones quedaron en Vocabulario y repaso.'), endBtns());
        return;
      }
      turns.push({ role: 'interviewer', text: r.next });
      log.append(h('div', { class: 'card forum' }, h('b', {}, 'Interviewer: '), r.next));
      speakWord(r.next);
      answerUI();
    };
    ask();
  };
  aiReady().then(ok => {
    if (!ok) {
      st.replaceChildren(h('div', { class: 'card' }, h('p', {}, '⚠ El tutor IA solo funciona cuando tu laptop está encendida y conectada, y con tu sesión iniciada.'),
        h('a', { class: 'btn primary', href: '#/speak/interview' }, 'Usar la entrevista normal')));
      return;
    }
    const sel = h('select', { class: 'opt' }, (C.speaking.interview || []).map(s => h('option', {}, s.title)));
    st.replaceChildren(h('div', { class: 'card' }, h('p', {}, 'Un examinador con IA te hace 5 preguntas, de lo personal a lo abstracto, y te corrige después de cada respuesta.'),
      h('label', {}, 'Tema: ', sel), h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => run(sel.value) }, 'Empezar'))));
  });
}
ROUTES['talk'] = talk;
