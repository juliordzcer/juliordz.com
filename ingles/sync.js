/* Cuentas y sincronización del progreso con Firebase (Auth + Firestore). */
(() => {
  firebase.initializeApp({
    apiKey: 'AIzaSyAHVjydkRNTlO9-HfACA_EbP1_GfjzFniw',
    authDomain: 'ingles-toefl.firebaseapp.com',
    projectId: 'ingles-toefl',
    appId: '1:41778276915:web:3c3a79050fdf6db9965146'
  });
  const auth = firebase.auth(), db = firebase.firestore();
  auth.languageCode = 'es';
  const bar = document.getElementById('acct');
  let user = null, timer = null, status = '';

  const keyR = r => r.sec + '|' + r.id + '|' + r.date;
  const keyW = w => w.id + '|' + w.date;
  function merge(a, b) {
    const uniq = (xs, k) => [...new Map(xs.map(x => [k(x), x])).values()];
    const diag = [a.diag, b.diag].filter(Boolean).sort((x, y) => String(y.date).localeCompare(String(x.date)))[0] || null;
    return {
      diag,
      results: uniq([...(a.results || []), ...(b.results || [])], keyR).sort((x, y) => x.date.localeCompare(y.date)),
      streakDays: [...new Set([...(a.streakDays || []), ...(b.streakDays || [])])].sort(),
      xp: Math.max(a.xp || 0, b.xp || 0),
      daily: [a.daily, b.daily].filter(Boolean).sort((x, y) => y.date.localeCompare(x.date) || y.xp - x.xp)[0] || null,
      lessons: Object.fromEntries([...new Set([...Object.keys(a.lessons || {}), ...Object.keys(b.lessons || {})])].map(k => {
        const x = (a.lessons || {})[k], y = (b.lessons || {})[k];
        return [k, !x ? y : !y ? x : { best: Math.max(x.best, y.best), times: Math.max(x.times, y.times), date: x.date > y.date ? x.date : y.date }];
      })),
      mistakes: [...new Set([...(a.mistakes || []), ...(b.mistakes || [])])],
      srs: Object.fromEntries([...new Set([...Object.keys(a.srs || {}), ...Object.keys(b.srs || {})])].map(k => {
        const x = (a.srs || {})[k], y = (b.srs || {})[k];
        return [k, !x ? y : !y ? x : (x.t || 0) >= (y.t || 0) ? x : y];
      })),
      used: Object.fromEntries([...new Set([...Object.keys(a.used || {}), ...Object.keys(b.used || {})])].map(k => [k, [...new Set([...((a.used || {})[k] || []), ...((b.used || {})[k] || [])])]])),
      cards: uniq([...(a.cards || []), ...(b.cards || [])], c => c.id),
      writings: uniq([...(a.writings || []), ...(b.writings || [])], keyW).sort((x, y) => String(x.date).localeCompare(String(y.date)))
    };
  }
  const ref = () => db.collection('users').doc(user.uid);
  async function push() {
    if (!user) return;
    try {
      await ref().set({ state: JSON.stringify(S), updated: firebase.firestore.FieldValue.serverTimestamp() });
      setStatus('✔ Guardado en tu cuenta');
    } catch (e) { setStatus('⚠ No se pudo guardar (' + e.code + ')'); }
  }
  window.cloudSave = () => { if (!user) return; clearTimeout(timer); setStatus('Guardando…'); timer = setTimeout(push, 1500); };

  async function pull() {
    setStatus('Sincronizando…');
    try {
      const snap = await ref().get();
      const cloud = snap.exists ? JSON.parse(snap.data().state) : {};
      S = merge(cloud, S);
      save(); await push(); if (C) route();
    } catch (e) { setStatus('⚠ Error al sincronizar (' + e.code + ')'); }
  }

  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) k.startsWith('on') ? n.addEventListener(k.slice(2), v) : n.setAttribute(k, v);
    n.append(...kids.flat()); return n;
  };
  function setStatus(t) { status = t; const s = bar.querySelector('.st'); if (s) s.textContent = t; }
  const ERR = {
    'auth/invalid-email': 'Correo no válido.', 'auth/missing-password': 'Escribe una contraseña.',
    'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
    'auth/email-already-in-use': 'Ese correo ya tiene cuenta: usa "Entrar".',
    'auth/invalid-credential': 'Correo o contraseña incorrectos.', 'auth/user-not-found': 'No hay cuenta con ese correo.',
    'auth/wrong-password': 'Contraseña incorrecta.', 'auth/too-many-requests': 'Demasiados intentos; espera unos minutos.',
    'auth/popup-blocked': 'El navegador bloqueó la ventana; permite ventanas emergentes.',
    'auth/popup-closed-by-user': 'Cerraste la ventana antes de terminar.'
  };
  const msg = e => ERR[e.code] || ('Error: ' + (e.code || e.message));

  function renderOut(open) {
    if (!open) {
      bar.replaceChildren(el('span', { class: 'muted' }, 'Tu progreso solo está en este navegador. '),
        el('button', { class: 'btn', onclick: () => renderOut(true) }, 'Entrar / crear cuenta'));
      return;
    }
    const em = el('input', { type: 'email', placeholder: 'correo', autocomplete: 'email' });
    const pw = el('input', { type: 'password', placeholder: 'contraseña (mín. 6)', autocomplete: 'current-password' });
    const out = el('p', { class: 'err' });
    const run = f => async () => { out.textContent = ''; try { await f(); } catch (e) { out.textContent = msg(e); } };
    bar.replaceChildren(el('div', { class: 'card' },
      el('button', { class: 'btn primary', onclick: run(() => auth.signInWithPopup(new firebase.auth.GoogleAuthProvider())) }, 'Entrar con Google'),
      el('p', { class: 'muted' }, 'o con correo:'),
      el('div', { class: 'row' }, em, pw),
      el('div', { class: 'row' },
        el('button', { class: 'btn primary', onclick: run(() => auth.signInWithEmailAndPassword(em.value.trim(), pw.value)) }, 'Entrar'),
        el('button', { class: 'btn', onclick: run(() => auth.createUserWithEmailAndPassword(em.value.trim(), pw.value)) }, 'Crear cuenta'),
        el('button', { class: 'btn', onclick: run(async () => { await auth.sendPasswordResetEmail(em.value.trim()); out.textContent = 'Te enviamos un correo para cambiar la contraseña.'; }) }, 'Olvidé mi contraseña'),
        el('button', { class: 'btn', onclick: () => renderOut(false) }, 'Cancelar')),
      out,
      el('p', { class: 'muted' }, 'Solo se guarda tu correo y tu progreso (resultados, textos y transcripciones), visibles únicamente para ti. Las grabaciones de voz no se suben.')));
  }
  function renderIn() {
    bar.replaceChildren(el('span', {}, '👤 ' + (user.displayName || user.email) + ' · '), el('span', { class: 'st muted' }, status), ' ',
      el('button', { class: 'btn', onclick: async () => { clearTimeout(timer); await push(); await auth.signOut(); } }, 'Salir'));
  }
  auth.onAuthStateChanged(u => {
    const was = user; user = u;
    if (u) { renderIn(); pull(); }
    else {
      if (was) { localStorage.removeItem(KEY); S = load(); if (C) route(); }
      status = ''; renderOut(false);
    }
  });
})();
