/* Laboratorio virtual EAYD · motor común de las prácticas.
   Cada página NNN.html define window.PRACTICA (ver LEEME.md) y carga este archivo.
   El simulador es CircuitJS1 (Paul Falstad e Iain Sharp, GPL-2.0) en un iframe del mismo origen. */
(function(){
'use strict';
const P = window.PRACTICA;
const $ = (s, r=document) => r.querySelector(s);
const el = (tag, attrs={}, html) => { const e=document.createElement(tag); for(const k in attrs){ if(k==='class') e.className=attrs[k]; else if(k.startsWith('on')) e[k]=attrs[k]; else e.setAttribute(k,attrs[k]); } if(html!==undefined) e.innerHTML=html; return e; };
const qs = new URLSearchParams(location.search);
const DOCENTE = qs.has('docente');
const KEY = 'lab-eayd-' + P.id;

/* ---------- estado ---------- */
const guardado = (()=>{ try{ return JSON.parse(localStorage.getItem(KEY))||{}; }catch(e){ return {}; } })();
const S = {
  api:null, montaje:null, params:{}, paso:0, cargando:true, ultimoCambio:0,
  pred: guardado.pred || {},           // predicciones del velo
  desbloqueado: DOCENTE || !!guardado.desbloqueado || !(P.predicciones||[]).length,
  medidas: guardado.medidas || {},     // medidas[montajeId] = [{caso, params, lect:{}, pred}]
  nombre: guardado.nombre || '',
  hechos: guardado.hechos || {},
};
P.montajes.forEach(m => { S.params[m.id] = Object.assign({}, m.params||{}); if(!S.medidas[m.id]) S.medidas[m.id] = (m.casos||[]).map(c=>({caso:c.nombre})); });
const guardar = () => { try{ localStorage.setItem(KEY, JSON.stringify({pred:S.pred, desbloqueado:S.desbloqueado, medidas:S.medidas, nombre:S.nombre, hechos:S.hechos})); }catch(e){} };
const M = id => P.montajes.find(m=>m.id===id);

/* ---------- formato ---------- */
const PREF = [[1e-9,'n'],[1e-6,'µ'],[1e-3,'m'],[1,''],[1e3,'k'],[1e6,'M']];
function fmt(x, s){
  if(typeof x==='string') return x;
  if(x===null || x===undefined || Number.isNaN(x)) return '—';
  if(s && s.fmt) return s.fmt(x);
  const d = (s && s.dec!==undefined) ? s.dec : 2;
  return x.toFixed(d) + (s && s.unidad ? ' '+s.unidad : '');
}
function fmtSI(x, u, d=3){
  if(!isFinite(x)) return '—'; if(x===0) return '0 '+u;
  let best=PREF[3]; for(const p of PREF){ if(Math.abs(x)>=p[0]*0.9999) best=p; }
  return +(x/best[0]).toPrecision(d) + ' ' + best[1] + u;
}
window.LAB = { fmtSI };

/* ---------- maqueta ---------- */
document.title = `P${+P.id} · ${P.titulo} · Lab EAYD`;
document.body.innerHTML = '';
const head = el('header',{class:'top'});
head.innerHTML = `<span class="tag">P${String(+P.id).padStart(2,'0')}</span><h1>${P.titulo}</h1><span class="sp"></span>`;
const nav = el('nav');
nav.append(el('a',{class:'btn sm',href:'index.html'},'☰ Prácticas'));
if(P.tinkercad) nav.append(el('a',{class:'btn sm',href:P.tinkercad.url,target:'_blank',rel:'noopener',title:'Armarlo en protoboard virtual: '+P.tinkercad.nombre},'Tinkercad ↗'));
if(P.manual) nav.append(el('a',{class:'btn sm',href:P.manual,target:'_blank',rel:'noopener'},'Manual ↗'));
const bProy = el('button',{class:'btn sm',title:'Letra grande para proyector',onclick:()=>{document.body.classList.toggle('proyector'); bProy.classList.toggle('sel');}},'A+');
nav.append(bProy);
if(window.TEMA) nav.append(window.TEMA.boton());
head.append(nav);

const main = el('main',{class:'lab'});
const simcol = el('section',{class:'simcol'});
const barM = el('div',{class:'montajes'}, '<span class="lbl">Montaje:</span>');
const wrap = el('div',{class:'simwrap'});
const srcSim = () => 'circuitjs/lab.html?hideSidebar=true&hideMenu=true&running=true&startCircuit=blank.txt'+(innerWidth<900?'&hideInfoBox=true':'')+'&whiteBackground='+(document.documentElement.dataset.tema==='claro');
const frame = el('iframe',{title:'Simulador CircuitJS1', src:srcSim()});
wrap.append(frame);
const bar = el('div',{class:'simbar'});
const bRun = el('button',{class:'btn sm',onclick:()=>{ if(!S.api) return; const r=!S.api.isRunning(); S.api.setSimRunning(r); bRun.textContent = r?'❚❚ Pausa':'▶ Correr'; }},'❚❚ Pausa');
const bReset = el('button',{class:'btn sm',onclick:()=>cargarMontaje(S.montaje.id,true),title:'Vuelve a cargar el circuito con los valores actuales'},'↺ Reiniciar');
const bFull = el('button',{class:'btn sm',onclick:abrirCompleto,title:'Abre el circuito en CircuitJS completo (menús y edición) en otra pestaña'},'Editar en CircuitJS ↗');
const estado = el('span',{class:'estado'},'cargando simulador…');
bar.append(bRun,bReset,bFull,estado);
simcol.append(barM,wrap,bar);

const panel = el('aside',{class:'panel'});
main.append(simcol,panel);
document.body.append(head,main);

P.montajes.forEach(m=>{
  const b=el('button',{class:'btn sm','data-m':m.id,onclick:()=>{ cargarMontaje(m.id); }}, m.nombre);
  barM.append(b);
});

/* secciones del panel */
function seccion(titulo, clase, extra=''){ const s=el('section',{class:'sec'}); s.innerHTML=`<h2 class="${clase}">${titulo}<span class="n">${extra}</span></h2>`; const i=el('div',{class:'in'}); s.append(i); panel.append(s); return {s,i,h:$('h2',s)}; }
const secPasos = seccion('Pasos guiados','dep');
const secCtl = seccion('Controles','ind');
const secDmm = seccion('Multímetro virtual','ok');
const secOsc = seccion('Osciloscopio','ind');
const secBar = seccion('Graficador de barrido','dep');
const secTab = seccion('Mediciones','vio');
const secObj = P.objetivo ? seccion('Objetivo','ind') : null;
if(secObj) secObj.i.innerHTML = P.objetivo;
const secPred = (P.predicciones||[]).length ? seccion('Tus predicciones','acc') : null;
const cred = el('div',{class:'creditos'});
cred.innerHTML = `Simulador: <a href="https://www.falstad.com/circuit/" target="_blank" rel="noopener">CircuitJS1</a> de Paul Falstad e Iain Sharp,
 software libre bajo <a href="circuitjs/COPYING.txt" target="_blank">GPL-2.0</a> (<a href="https://github.com/pfalstad/circuitjs1" target="_blank" rel="noopener">código fuente</a>; versión 5.0.6ts sin modificar en <code>circuitjs/</code>).
 Prácticas y panel: J. Rodríguez · juliordz.com · Electrónica Análoga y Digital · C1-2027.`;
panel.append(cred);

/* ---------- velo de predicción ---------- */
let velo=null;
function construirVelo(){
  if(S.desbloqueado) return;
  velo = el('div',{class:'velo'});
  const c = el('div',{class:'caja'});
  c.innerHTML = `<h2>Predice antes de simular</h2><p class="nota">${P.introPrediccion||'Escribe lo que esperas medir. Al final compararás tu predicción con la simulación.'}</p>`;
  (P.predicciones||[]).forEach(q=>{
    const d=el('div',{class:'q'});
    d.innerHTML=`<label for="pq-${q.id}">${q.texto}</label><input id="pq-${q.id}" inputmode="decimal" autocomplete="off" value="${S.pred[q.id]??''}"><span class="u">${q.unidad||''}</span>`;
    c.append(d);
  });
  const pie=el('div',{class:'pie'});
  const ok=el('button',{class:'btn pri'},'Simular ▶');
  const nota=el('span',{class:'nota'},'Llena todas las casillas.');
  pie.append(nota,ok); c.append(pie); velo.append(c); wrap.append(velo);
  const ins=[...c.querySelectorAll('input')];
  const rev=()=>{ ok.disabled = ins.some(i=>i.value.trim()===''||isNaN(num(i.value))); };
  ins.forEach(i=>i.oninput=rev); rev();
  ok.onclick=()=>{ (P.predicciones||[]).forEach(q=>S.pred[q.id]=num($('#pq-'+q.id,c).value)); S.desbloqueado=true; guardar(); velo.remove(); velo=null; pintarPred(); };
}
const num = s => parseFloat(String(s).replace(',','.').replace('−','-'));

/* ---------- carga del simulador ---------- */
let espera=null;
function esperarSim(){
  clearInterval(espera);
  espera = setInterval(()=>{
    let api=null; try{ api = frame.contentWindow && frame.contentWindow.CircuitJS1; }catch(e){}
    if(api && typeof api.importCircuit==='function' && api!==S.api){ clearInterval(espera); iniciar(api); }
  }, 120);
}
esperarSim();
window.addEventListener('tema', ()=>{ S.cargando=true; S.api=null; importando=Promise.resolve(); estado.textContent='cambiando tema…'; frame.src=srcSim(); esperarSim(); dibujarOsc(true); dibujarBarrido(); });

function iniciar(api){
  S.api = api;
  api.onupdate = alActualizar;
  api.ontimestep = alPaso;
  estado.textContent = 'simulando';
  if(S.montaje){ reconstruir(); }
  else { const paso0 = P.pasos && P.pasos[0];
    cargarMontaje((paso0 && paso0.montaje) || P.montajes[0].id).then(()=>{ irPaso(0,false); }); }
  window.LAB.api = api; window.LAB.S = S; window.LAB.medir = medir; window.LAB.irCaso = irCaso; window.LAB.leer = leerTodo; window.LAB.listo = ()=>!S.cargando && Date.now()-S.ultimoCambio>700;
}

let importando = Promise.resolve();
function cargarMontaje(id, forzar){
  const cambio = !S.montaje || S.montaje.id!==id;
  S.montaje = M(id);
  [...barM.querySelectorAll('button')].forEach(b=>b.classList.toggle('sel', b.dataset.m===id));
  if(cambio){ pintarControles(); pintarDmm(); pintarTabla(); pintarOsc(); pintarBarrido(); }
  return reconstruir();
}
function reconstruir(){
  const m=S.montaje, p=S.params[m.id];
  S.cargando=true; S.ultimoCambio=Date.now(); estado.textContent='cargando circuito…';
  importando = importando.then(()=>S.api.importCircuit(m.circuito(p), false)).then(()=>{
    cacheE=null; limpiarOsc(); aplicarDirectos(); S.cargando=false; S.ultimoCambio=Date.now(); estado.textContent='simulando';
    S.api.setSimRunning(true); bRun.textContent='❚❚ Pausa';
  });
  return importando;
}
function aplicarDirectos(){
  const m=S.montaje, p=S.params[m.id];
  for(const k in (m.ext||{})) S.api.setExtVoltage(m.ext[k], p[k]);
  if(m.logic){
    for(const k in m.logic){ const e=E('LogicInputElm',m.logic[k]); if(e) e.setPosition(p[k]?1:0); }
  }
}
let tReb=null;
function fijar(cambios, inmediato){
  const m=S.montaje, p=S.params[m.id]; let rebuild=false;
  for(const k in cambios){ p[k]=cambios[k]; if(!(m.ext&&k in m.ext) && !(m.logic&&k in m.logic)) rebuild=true; }
  S.ultimoCambio=Date.now();
  sincronizarControles();
  if(!S.api) return Promise.resolve();
  if(rebuild){ clearTimeout(tReb); if(inmediato) return reconstruir(); S.cargando=true; return new Promise(r=>{ tReb=setTimeout(()=>reconstruir().then(r),250); }); }
  aplicarDirectos(); return Promise.resolve();
}

/* ---------- controles ---------- */
const syncs=[];
function pintarControles(){
  const m=S.montaje, i=secCtl.i; i.innerHTML=''; syncs.length=0;
  (m.controles||[]).forEach(c=>{
    if(c.tipo==='slider'){
      const d=el('div',{class:'ctl'}); const vals=c.valores;
      d.innerHTML=`<div class="cab"><label>${c.nombre}</label><span class="val"></span></div>`;
      const r=el('input',{type:'range','aria-label':c.nombre});
      if(vals){ r.min=0; r.max=vals.length-1; r.step=1; } else { r.min=c.min; r.max=c.max; r.step=c.step||((c.max-c.min)/100); }
      const out=$('.val',d);
      const show=v=>out.textContent = c.fmt? c.fmt(v) : fmtSI(v,c.unidad||'');
      r.oninput=()=>{ const v = vals? vals[+r.value] : +r.value; show(v); fijar({[c.param]:v}); };
      d.append(r); if(c.nota) d.append(el('div',{class:'resumen'},c.nota)); i.append(d);
      syncs.push(()=>{ const v=S.params[m.id][c.param]; if(vals){ let j=vals.indexOf(v); if(j<0) j=vals.reduce((a,x,k)=>Math.abs(x-v)<Math.abs(vals[a]-v)?k:a,0); r.value=j; } else r.value=v; show(v); });
    } else if(c.tipo==='bits'){
      const d=el('div',{class:'bits'}); d.append(el('span',{class:'nom'},c.nombre));
      const bs=c.params.map(k=>{ const b=el('button',{class:'bit',title:k},'0'); b.onclick=()=>fijar({[k]:S.params[m.id][k]?0:1}); d.append(b); return [k,b]; });
      const dec=el('span',{class:'dec'}); d.append(dec); i.append(d);
      syncs.push(()=>{ let n=0; bs.forEach(([k,b])=>{ const v=S.params[m.id][k]?1:0; b.textContent=v; b.classList.toggle('on',!!v); n=n*2+v; }); dec.textContent = c.dec? c.dec(n) : '= '+n; });
    } else if(c.tipo==='opciones'){
      const d=el('div',{class:'ctl'}); d.innerHTML=`<div class="cab"><label>${c.nombre}</label></div>`;
      const g=el('div',{class:'acciones'}); d.append(g); i.append(d);
      const bs=c.opciones.map(o=>{ const b=el('button',{class:'btn sm'},o.nombre); b.onclick=()=>fijar({[c.param]:o.valor}); g.append(b); return [o,b]; });
      syncs.push(()=>bs.forEach(([o,b])=>b.classList.toggle('sel', S.params[m.id][c.param]===o.valor)));
    }
  });
  if(!(m.controles||[]).length) i.innerHTML='<span class="resumen">Este montaje no tiene controles.</span>';
  sincronizarControles();
}
function sincronizarControles(){ syncs.forEach(f=>f()); }

/* ---------- multímetro ---------- */
let celdas=[];
function pintarDmm(){
  const m=S.montaje; secDmm.i.innerHTML=''; const g=el('div',{class:'dmm'}); celdas=[];
  m.sondas.filter(s=>!s.oculta).forEach(s=>{ const c=el('div',{class:'m'+(s.tipo==='txt'?' dig':'')}); c.innerHTML=`<div class="k">${s.nombre}</div><div class="v">—</div>`; g.append(c); celdas.push([s,$('.v',c)]); });
  secDmm.i.append(g);
  if(m.notaDmm) secDmm.i.append(el('div',{class:'resumen'},m.notaDmm));
}
function leerTodo(){
  const api=S.api, m=S.montaje, p=S.params[m.id];
  const v = n => api.getNodeVoltage(n);
  const r={}; m.sondas.forEach(s=>{ try{ r[s.id]=s.f(v,p,api,E); }catch(e){ r[s.id]=NaN; } }); return r;
}
let tUlt=0;
function alActualizar(){
  dibujarOsc();
  const t=performance.now(); if(t-tUlt<180 || !S.montaje || S.cargando) return; tUlt=t;
  if(!S.desbloqueado){ celdas.forEach(([s,c])=>{ c.textContent='· · ·'; }); return; }
  const r=leerTodo(); celdas.forEach(([s,c])=>{ c.textContent = fmt(r[s.id],s); });
}

/* ---------- mediciones ---------- */
function esperadoDe(m, fila, p){
  const caso=(m.casos||[]).find(c=>c.nombre===fila.caso);
  if(caso && caso.esperado) return caso.esperado;
  return m.esperado ? m.esperado(p) : {};
}
function cumple(s, med, esp, m){
  if(esp===undefined || esp===null) return null;
  if(s.tipo==='txt' || typeof esp==='string') return String(med)===String(esp);
  const tol = s.tol ?? m.tol ?? 0.03, tabs = s.tolAbs ?? 0.02;
  return Math.abs(med-esp) <= Math.max(tol*Math.abs(esp), tabs);
}
let filaActiva=0;
function pintarTabla(){
  const m=S.montaje, i=secTab.i; i.innerHTML='';
  const cols=(m.tabla||m.sondas.map(s=>s.id)).map(id=>m.sondas.find(s=>s.id===id));
  const ps = m.prediccionSonda ? m.sondas.find(s=>s.id===m.prediccionSonda) : null;
  const w=el('div',{class:'tblwrap'}); const t=el('table',{class:'tbl'});
  t.innerHTML=`<thead><tr><th>Caso</th>${ps?`<th title="Tu predicción de ${ps.nombre}">Predice<br>${ps.corto||ps.nombre}</th>`:''}${cols.map(s=>`<th>${s.corto||s.nombre}</th>`).join('')}<th></th></tr></thead>`;
  const tb=el('tbody'); t.append(tb); w.append(t); i.append(w);
  const filas=S.medidas[m.id];
  filas.forEach((f,k)=>{
    const tr=el('tr',{class:k===filaActiva?'activo':''});
    const caso=(m.casos||[]).find(c=>c.nombre===f.caso);
    tr.append(el('td',{class:'caso'},f.caso));
    if(ps){ const td=el('td'); const inp=el('input',{class:'pred',inputmode:'decimal','aria-label':'Predicción',value:f.pred??''}); inp.onchange=()=>{ f.pred=inp.value===''?undefined:num(inp.value); guardar(); }; td.append(inp); tr.append(td); }
    const esp = esperadoDe(m,f,f.params||S.params[m.id]);
    cols.forEach(s=>{
      const td=el('td');
      if(f.lect && s.id in f.lect){ const ok=cumple(s,f.lect[s.id],esp[s.id],m); td.innerHTML=`${fmt(f.lect[s.id],Object.assign({},s,{unidad:''}))} ${ok===null?'':ok?'<span class="si">✔</span>':'<span class="no">✘</span>'}`; }
      else td.innerHTML='—';
      if(esp[s.id]!==undefined) td.innerHTML+=`<span class="esp">esp. ${fmt(esp[s.id],Object.assign({},s,{unidad:''}))}</span>`;
      tr.append(td);
    });
    const tdb=el('td');
    if(caso && caso.set){ const b=el('button',{class:'btn sm',title:'Ajusta el circuito a este caso'},'Ir'); b.onclick=()=>irCaso(k); tdb.append(b); }
    else if(!caso){ const b=el('button',{class:'btn sm',title:'Quitar fila'},'×'); b.onclick=()=>{ filas.splice(k,1); if(filaActiva>=filas.length) filaActiva=0; guardar(); pintarTabla(); }; tdb.append(b); }
    tr.append(tdb);
    tr.querySelector('td.caso').onclick=()=>{ filaActiva=k; pintarTabla(); };
    tb.append(tr);
  });
  const unidades = cols.filter(s=>s.unidad).map(s=>`${s.corto||s.nombre} en ${s.unidad}`).join(' · ');
  const res=el('div',{class:'resumen'}); i.append(res);
  const hechas=filas.filter(f=>f.lect), oks=hechas.filter(f=>{ const e=esperadoDe(m,f,f.params||{}); return cols.every(s=>cumple(s,f.lect[s.id],e[s.id],m)!==false); });
  res.innerHTML = `${unidades?unidades+'. ':''}Tolerancia ±${Math.round((m.tol??0.03)*100)} %. ${hechas.length? `<b>${oks.length}/${hechas.length}</b> filas dentro de lo esperado.`:''}`;
  const acc=el('div',{class:'acciones'});
  const bMed=el('button',{class:'btn ok'},'Medir'); bMed.onclick=()=>medir();
  const bLib=el('button',{class:'btn sm',title:'Agrega una fila con el estado actual del circuito'},'+ fila libre'); bLib.onclick=()=>{ filas.push({caso:'libre '+(filas.filter(f=>!(m.casos||[]).some(c=>c.nombre===f.caso)).length+1)}); filaActiva=filas.length-1; guardar(); pintarTabla(); };
  const bCsv=el('button',{class:'btn sm'},'⬇ CSV'); bCsv.onclick=exportarCSV;
  const bBor=el('button',{class:'btn sm',title:'Borra las mediciones de este montaje'},'Borrar'); bBor.onclick=()=>{ if(!confirm('¿Borrar las mediciones de este montaje?')) return; S.medidas[m.id]=(m.casos||[]).map(c=>({caso:c.nombre})); filaActiva=0; guardar(); pintarTabla(); pintarPred(); };
  acc.append(bMed,bLib,bCsv,bBor); i.append(acc);
  const acc2=el('div',{class:'acciones'});
  const nom=el('input',{class:'nombre',placeholder:'Nombre(s) / equipo para el CSV',value:S.nombre}); nom.oninput=()=>{ S.nombre=nom.value; guardar(); };
  acc2.append(nom); i.append(acc2);
}
function irCaso(k){
  const m=S.montaje, f=S.medidas[m.id][k], caso=(m.casos||[]).find(c=>c.nombre===f.caso);
  filaActiva=k; pintarTabla();
  return caso && caso.set ? fijar(caso.set, true) : Promise.resolve();
}
async function medir(){
  const m=S.montaje;
  if(!S.desbloqueado){ alert('Primero escribe tus predicciones.'); return; }
  while(S.cargando || Date.now()-S.ultimoCambio < 700) await new Promise(r=>setTimeout(r,100));
  const f=S.medidas[m.id][filaActiva]; if(!f) return;
  f.lect=leerTodo(); f.params=Object.assign({},S.params[m.id]); f.t=new Date().toISOString();
  if(filaActiva < S.medidas[m.id].length-1) filaActiva++;
  guardar(); pintarTabla(); pintarPred();
  return f;
}

/* ---------- predicciones (comparación) ---------- */
function pintarPred(){
  if(!secPred) return;
  const i=secPred.i; i.innerHTML='';
  if(!S.desbloqueado){ i.innerHTML='<span class="resumen">Primero responde las preguntas sobre el simulador.</span>'; return; }
  const alguna = Object.values(S.medidas).some(fs=>fs.some(f=>f.lect));
  const ul=el('ul',{class:'predlist'});
  P.predicciones.forEach(q=>{
    const tu=S.pred[q.id]; let extra='';
    if(alguna && (tu===undefined||tu===null||isNaN(tu))){ extra=` · esperado <b>${q.valor}</b> ${q.unidad||''}`; }
    else if(alguna){ const tol=q.tol??0.1; const ok=Math.abs(tu-q.valor)<=Math.max(tol*Math.abs(q.valor),q.tolAbs??0.05);
      extra=` · esperado <b>${q.valor}</b> ${q.unidad||''} ${ok?'<span class="si">✔</span>':'<span class="no">✘</span>'}${q.porque&&!ok?`<br><span class="resumen">${q.porque}</span>`:''}`; }
    ul.append(el('li',{},`${q.texto}<br>tú: <b>${tu??'—'}</b> ${q.unidad||''}${extra}`));
  });
  i.append(ul);
  if(!alguna) i.append(el('div',{class:'resumen'},'Haz al menos una medición para ver la comparación.'));
  const b=el('button',{class:'btn sm'},'Cambiar predicciones'); b.onclick=()=>{ S.desbloqueado=false; guardar(); construirVelo(); pintarPred(); };
  const ac=el('div',{class:'acciones'}); ac.append(b); i.append(ac);
}

/* ---------- pasos ---------- */
function irPaso(k, aplicar=true){
  const pasos=P.pasos||[]; if(!pasos.length){ secPasos.s.remove(); return; }
  S.paso=Math.max(0,Math.min(pasos.length-1,k)); const p=pasos[S.paso];
  secPasos.h.querySelector('.n').textContent=`${S.paso+1} / ${pasos.length}`;
  const i=secPasos.i; i.innerHTML='';
  const d=el('div',{class:'paso'}); d.innerHTML=`<h3>${p.titulo}</h3>${p.html}`; i.append(d);
  const nv=el('div',{class:'pasonav'});
  const a=el('button',{class:'btn sm'},'‹ Anterior'); a.disabled=S.paso===0; a.onclick=()=>irPaso(S.paso-1);
  const dots=el('span',{class:'dots'}); pasos.forEach((_,j)=>{ const x=el('i',{class:(j===S.paso?'on':S.hechos[j]?'hecho':''),title:pasos[j].titulo}); x.onclick=()=>irPaso(j); dots.append(x); });
  const s=el('button',{class:'btn sm pri'},S.paso===pasos.length-1?'Terminar ✔':'Siguiente ›'); s.onclick=()=>{ S.hechos[S.paso]=1; guardar(); if(S.paso<pasos.length-1) irPaso(S.paso+1); else irPaso(S.paso); };
  nv.append(a,dots,s); i.append(nv);
  if(aplicar && S.api){
    const go = p.montaje && p.montaje!==S.montaje.id ? cargarMontaje(p.montaje) : Promise.resolve();
    go.then(()=>{ if(p.gen!==undefined) genOn(!!p.gen); if(p.xy!==undefined) setXY(!!p.xy); if(p.set) fijar(p.set,true); if(p.fila!==undefined){ filaActiva=p.fila; pintarTabla(); } });
  }
}

/* ---------- CSV y enlace completo ---------- */
function exportarCSV(){
  const q=v=>{ v = v===undefined||v===null ? '' : String(v); return /[",\n]/.test(v) ? '"'+v.replace(/"/g,'""')+'"' : v; };
  const L=[['Práctica',`P${+P.id} ${P.titulo}`],['Alumno(s)',S.nombre],['Fecha',new Date().toLocaleString('es-MX')],[]];
  if((P.predicciones||[]).length){ L.push(['Predicción','Tu valor','Esperado','Unidad']); P.predicciones.forEach(p=>L.push([p.texto.replace(/<[^>]+>/g,''),S.pred[p.id],p.valor,p.unidad||''])); L.push([]); }
  L.push(['Montaje','Caso','Parámetros','Magnitud','Unidad','Predicción','Medido (simulado)','Esperado','Dentro de tolerancia']);
  P.montajes.forEach(m=>{
    const cols=(m.tabla||m.sondas.map(s=>s.id)).map(id=>m.sondas.find(s=>s.id===id));
    S.medidas[m.id].forEach(f=>{
      const esp=esperadoDe(m,f,f.params||{}); const par=f.params?Object.entries(f.params).map(([k,v])=>k+'='+v).join(' '):'';
      cols.forEach((s,j)=>{ const med=f.lect?f.lect[s.id]:''; const ok=f.lect?cumple(s,med,esp[s.id],m):null;
        L.push([m.nombre,f.caso,par,s.nombre,s.unidad||'',j===0&&f.pred!==undefined?f.pred:'',typeof med==='number'?+med.toPrecision(5):med,esp[s.id]??'',ok===null?'':ok?'sí':'no']); });
    });
  });
  const csv='﻿'+L.map(r=>r.map(q).join(',')).join('\r\n');
  const a=el('a',{href:URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),download:`EAYD_P${P.id}_${(S.nombre||'mediciones').replace(/[^\w-]+/g,'_')}.csv`});
  document.body.append(a); a.click(); a.remove();
}
function abrirCompleto(){
  if(!S.api) return;
  const lz=frame.contentWindow.LZString; const txt=S.api.exportCircuit();
  window.open('circuitjs/circuitjs.html?ctz='+lz.compressToEncodedURIComponent(txt),'_blank','noopener');
}

construirVelo(); pintarPred();
/* ---------- elementos de CircuitJS en caché (se invalida al importar) ---------- */
let cacheE=null;
function E(tipo,k){
  if(!S.api) return undefined;
  if(!cacheE){ cacheE={}; S.api.getElements().forEach(e=>{ const t=e.getType(); (cacheE[t]=cacheE[t]||[]).push(e); }); }
  const l=cacheE[tipo]; return l ? l[k||0] : undefined;
}
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const COLS = ['--ind','--dep','--ok','--acc'];
const VDIVS=[0.001,0.002,0.005,0.01,0.02,0.05,0.1,0.2,0.5,1,2,5,10];
const TDIVS=[1e-5,2e-5,5e-5,1e-4,2e-4,5e-4,1e-3,2e-3,5e-3,1e-2];
function ajustarCanvas(cv){ const r=cv.getBoundingClientRect(), d=window.devicePixelRatio||1; const w=Math.max(10,Math.round(r.width*d)), h=Math.max(10,Math.round(r.height*d)); if(cv.width!==w||cv.height!==h){ cv.width=w; cv.height=h; } return d; }
function descargar(nombre, url){ const a=el('a',{href:url,download:nombre}); document.body.append(a); a.click(); a.remove(); }
const csvBlob = L => URL.createObjectURL(new Blob(['﻿'+L.map(r=>r.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));

/* ---------- osciloscopio ---------- */
const O = { cfg:null, ch:[], buf:{t:[],y:[]}, run:true, xy:false, xyc:[0,1], cur:false, c:[2,7], frame:null, disparo:false, lastT:-1, nextT:0, tdiv:5e-4, trig:{ch:0,nivel:0,flanco:1,modo:'auto'}, gen:null, ui:{} };
function limpiarOsc(){ O.buf.t=[]; O.buf.y=O.ch.map(()=>[]); O.nextT=0; O.lastT=-1; if(O.run) O.frame=null; if(O.gen) O.gen.n=undefined; }
function alPaso(){
  if(S.cargando || !S.montaje || !S.api) return;
  const api=S.api, t=api.getTime();
  if(t < O.lastT) limpiarOsc();
  O.lastT=t;
  generar(t);
  if(!O.cfg || t < O.nextT) return;
  O.nextT = t + O.tdiv/50;
  const p=S.params[S.montaje.id], v=n=>api.getNodeVoltage(n);
  O.buf.t.push(t);
  O.ch.forEach((c,i)=>{ let x; try{ x=c.f(v,p,api,E); }catch(e){ x=NaN; } O.buf.y[i].push(x); });
  if(O.buf.t.length>8000){ const n=O.buf.t.length-5000; O.buf.t.splice(0,n); O.buf.y.forEach(a=>a.splice(0,n)); }
}
function generar(t){
  const g=O.gen; if(!g || !g.on) return;
  if(g.tipo==='ext'){
    const ph=((t*g.f)%1+1)%1; let w;
    if(g.forma==='seno') w=Math.sin(2*Math.PI*ph); else if(g.forma==='triangular') w = ph<0.5 ? 4*ph-1 : 3-4*ph; else w = ph<0.5 ? 1 : -1;
    S.api.setExtVoltage(g.ext, g.off + g.amp*w);
  } else {
    const k=g.params.length, n=Math.floor(t/g.T) % (1<<k);
    if(n!==g.n){ g.n=n; g.params.forEach((q,j)=>{ const e=E('LogicInputElm', S.montaje.logic[q]); if(e) e.setPosition((n>>(k-1-j))&1); }); }
  }
}
function genOn(on){ if(!O.gen) return; O.gen.on=on; O.gen.n=undefined; if(!on && S.api) aplicarDirectos(); pintarGen(); }
function setXY(on){ if(!O.cfg) return; O.xy=on; if(O.ui.bXY) O.ui.bXY.classList.toggle('sel',on); dibujarOsc(true); }

function bsearch(T,x){ let lo=0,hi=T.length; while(lo<hi){ const m=(lo+hi)>>1; if(T[m]<x) lo=m+1; else hi=m; } return lo; }
function recorta(t0,t1){ const T=O.buf.t, a=Math.max(0,bsearch(T,t0)-1), b=Math.min(T.length,bsearch(T,t1)+1); return { t0, t:T.slice(a,b), y:O.buf.y.map(Y=>Y.slice(a,b)) }; }
function ventana(){
  const T=O.buf.t, n=T.length, W=10*O.tdiv;
  if(!O.run) return O.frame;
  if(n<2) return O.frame;
  const tl=T[n-1], tr=O.trig, Y=O.buf.y[tr.ch]; let i0=-1;
  if(Y && O.ch[tr.ch] && O.ch[tr.ch].on){
    const lvl = tr.nivel + (O.ch[tr.ch].ac ? media(Y) : 0);
    for(let i=n-1;i>0;i--){
      if(tl-T[i] > 3*W) break;
      if(T[i] + W - O.tdiv > tl) continue;
      const a=Y[i-1], b=Y[i];
      if(tr.flanco>0 ? (a<lvl && b>=lvl) : (a>lvl && b<=lvl)){ i0=i; break; }
    }
    if(i0>=0){ const a=Y[i0-1], b=Y[i0], tc=T[i0-1]+(T[i0]-T[i0-1])*(lvl-a)/((b-a)||1);
      O.disparo=true; O.frame=recorta(tc-O.tdiv, tc-O.tdiv+W);
      if(tr.modo==='single'){ O.run=false; pintarRun(); }
      return O.frame; }
  }
  O.disparo=false;
  if(tr.modo==='auto'){ O.frame=recorta(tl-W, tl); }
  return O.frame;
}
const media = a => { let s=0,n=0; for(const x of a) if(isFinite(x)){ s+=x; n++; } return n? s/n : 0; };
function medidas(f,i){
  const T=f.t, Y=f.y[i], W=10*O.tdiv; const pts=[]; for(let k=0;k<T.length;k++) if(T[k]>=f.t0 && T[k]<=f.t0+W && isFinite(Y[k])) pts.push([T[k],Y[k]]);
  if(pts.length<4) return null;
  let mx=-Infinity, mn=Infinity, s=0, s2=0; pts.forEach(([t,y])=>{ mx=Math.max(mx,y); mn=Math.min(mn,y); s+=y; s2+=y*y; });
  const r={ Vpp:mx-mn, Vmax:mx, Vmin:mn, Vprom:s/pts.length, Vrms:Math.sqrt(s2/pts.length), f:NaN, T:NaN };
  if(r.Vpp>1e-6){
    const m=(mx+mn)/2, h=0.1*r.Vpp; let estado = pts[0][1] > m ? 1 : 0; const cr=[];
    for(let k=1;k<pts.length;k++){ const [t,y]=pts[k];
      if(estado===0 && y>m+h){ estado=1; let j=k; while(j>0 && pts[j-1][1]>m) j--; if(j>0){ const [ta,ya]=pts[j-1],[tb,yb]=pts[j]; cr.push(ta+(tb-ta)*(m-ya)/((yb-ya)||1)); } }
      else if(estado===1 && y<m-h) estado=0; }
    if(cr.length>=2){ r.T=(cr[cr.length-1]-cr[0])/(cr.length-1); r.f=1/r.T; }
  }
  return r;
}
function pintarRun(){ if(O.ui.bRun){ O.ui.bRun.textContent = O.run ? '❚❚ Detener' : '▶ Correr'; O.ui.bRun.classList.toggle('sel',!O.run); } }

function pintarOsc(){
  const m=S.montaje, cfg=m.osc; O.cfg=cfg||null; const i=secOsc.i; i.innerHTML=''; O.ui={};
  secOsc.s.style.display = cfg ? '' : 'none';
  if(!cfg){ O.ch=[]; O.gen=null; return; }
  O.ch = cfg.canales.map((c,k)=>Object.assign({ on:true, ac:false, pos:0, vdiv:1, color:COLS[k%4] }, c));
  O.tdiv = cfg.tdiv || 5e-4; O.trig = Object.assign({ch:0,nivel:0,flanco:1,modo:'auto'}, cfg.disparo||{});
  O.xy = !!cfg.xyInicial; O.xyc = cfg.xy || [0,1]; O.cur=false; O.run=true; O.frame=null;
  O.gen = cfg.gen ? Object.assign({ on:false }, cfg.gen) : null;
  limpiarOsc();
  const cv=el('canvas',{class:'scope','aria-label':'Pantalla del osciloscopio'}); O.cv=cv; i.append(cv);
  cv.onpointerdown=e=>{ if(!O.cur||O.xy) return; const x=xdiv(e); O.drag = Math.abs(x-O.c[0])<Math.abs(x-O.c[1]) ? 0 : 1; O.c[O.drag]=x; cv.setPointerCapture(e.pointerId); dibujarOsc(true); };
  cv.onpointermove=e=>{ if(O.drag===undefined||O.drag<0) return; O.c[O.drag]=xdiv(e); dibujarOsc(true); };
  cv.onpointerup=()=>{ O.drag=-1; };
  const b1=el('div',{class:'acciones osc'});
  O.ui.bRun=el('button',{class:'btn sm',onclick:()=>{ O.run=!O.run; pintarRun(); }}); pintarRun();
  const bSgl=el('button',{class:'btn sm',title:'Rearma el disparo único',onclick:()=>{ O.trig.modo='single'; selModo.value='single'; O.frame=null; O.run=true; pintarRun(); }},'Single');
  O.ui.bXY=el('button',{class:'btn sm'+(O.xy?' sel':''),title:'Modo X-Y: CH'+(O.xyc[0]+1)+' en X, CH'+(O.xyc[1]+1)+' en Y',onclick:()=>setXY(!O.xy)},'X-Y');
  const bCur=el('button',{class:'btn sm',onclick:()=>{ O.cur=!O.cur; bCur.classList.toggle('sel',O.cur); dibujarOsc(true); }},'Cursores');
  const bCsv=el('button',{class:'btn sm',onclick:oscCSV},'CSV');
  const bPng=el('button',{class:'btn sm',onclick:()=>descargar(`EAYD_P${P.id}_osciloscopio.png`, O.cv.toDataURL('image/png'))},'PNG');
  b1.append(O.ui.bRun,bSgl,O.ui.bXY,bCur,bCsv,bPng); i.append(b1);
  const g=el('div',{class:'oscgrid'});
  const selT=el('select',{'aria-label':'Tiempo por división'}); TDIVS.forEach(t=>selT.append(el('option',{value:t},fmtSI(t,'s')+'/div'))); selT.value=String(TDIVS.reduce((a,t)=>Math.abs(Math.log(t/O.tdiv))<Math.abs(Math.log(a/O.tdiv))?t:a)); selT.onchange=()=>{ O.tdiv=+selT.value; limpiarOsc(); };
  g.append(el('label',{},'Base'), selT);
  const selF=el('select',{'aria-label':'Fuente de disparo'}); O.ch.forEach((c,k)=>selF.append(el('option',{value:k},'CH'+(k+1)))); selF.value=O.trig.ch; selF.onchange=()=>{ O.trig.ch=+selF.value; };
  const inN=el('input',{type:'number',step:'0.1',value:O.trig.nivel,'aria-label':'Nivel de disparo (V)'}); inN.oninput=()=>{ const x=num(inN.value); if(isFinite(x)) O.trig.nivel=x; };
  const bFl=el('button',{class:'btn sm',title:'Flanco de disparo'},O.trig.flanco>0?'↑':'↓'); bFl.onclick=()=>{ O.trig.flanco*=-1; bFl.textContent=O.trig.flanco>0?'↑':'↓'; };
  const selModo=el('select',{'aria-label':'Modo de disparo'}); [['auto','Auto'],['normal','Normal'],['single','Único']].forEach(([v,t])=>selModo.append(el('option',{value:v},t))); selModo.value=O.trig.modo; selModo.onchange=()=>{ O.trig.modo=selModo.value; if(!O.run){ O.run=true; pintarRun(); } };
  const dsp=el('span',{class:'trig'}); dsp.append(selF,inN,el('span',{class:'u'},'V'),bFl,selModo);
  g.append(el('label',{},'Disparo'), dsp);
  i.append(g);
  const tc=el('div',{class:'canales'});
  O.ch.forEach((c,k)=>{
    const r=el('div',{class:'canal'}); r.style.setProperty('--c',`var(${c.color})`);
    const chip=el('button',{class:'chip'+(c.on?' on':''),title:'Mostrar/ocultar'},'CH'+(k+1)); chip.onclick=()=>{ c.on=!c.on; chip.classList.toggle('on',c.on); dibujarOsc(true); };
    const sv=el('select',{'aria-label':'Volts por división CH'+(k+1)}); VDIVS.forEach(v=>sv.append(el('option',{value:v},fmtSI(v,'V')+'/div'))); sv.value=String(c.vdiv); sv.onchange=()=>{ c.vdiv=+sv.value; dibujarOsc(true); };
    const ps=el('input',{type:'range',min:-4,max:4,step:0.1,value:c.pos,'aria-label':'Posición vertical CH'+(k+1),title:'Posición (div)'}); ps.oninput=()=>{ c.pos=+ps.value; dibujarOsc(true); };
    const ac=el('button',{class:'btn sm',title:'Acoplamiento'},c.ac?'AC':'DC'); ac.onclick=()=>{ c.ac=!c.ac; ac.textContent=c.ac?'AC':'DC'; dibujarOsc(true); };
    r.append(chip, el('span',{class:'nom'},c.nombre), sv, ps, ac); tc.append(r);
  });
  i.append(tc);
  if(O.gen){ O.ui.gen=el('div',{class:'gen'}); i.append(O.ui.gen); pintarGen(); }
  O.ui.med=el('div',{class:'tblwrap'}); i.append(O.ui.med);
  O.ui.cur=el('div',{class:'resumen'}); i.append(O.ui.cur);
  if(cfg.nota) i.append(el('div',{class:'resumen'},cfg.nota));
  requestAnimationFrame(()=>dibujarOsc(true));
}
function pintarGen(){
  const d=O.ui.gen, g=O.gen; if(!d||!g) return; d.innerHTML='';
  const b=el('button',{class:'btn sm'+(g.on?' ok':'')},g.on?'Generador: encendido':'Generador: apagado'); b.onclick=()=>genOn(!g.on);
  d.append(b);
  const campo=(etq,k,u,paso)=>{ const w=el('label',{class:'campo'}); w.append(etq+' '); const x=el('input',{type:'number',step:paso,value:g[k]}); x.oninput=()=>{ const v=num(x.value); if(isFinite(v)) { g[k]=v; g.n=undefined; } }; w.append(x,' '+u); d.append(w); };
  if(g.tipo==='ext'){
    const sf=el('select',{'aria-label':'Forma de onda'}); [['seno','Senoidal'],['triangular','Triangular'],['cuadrada','Cuadrada']].forEach(([v,t])=>sf.append(el('option',{value:v},t))); sf.value=g.forma; sf.onchange=()=>{ g.forma=sf.value; }; d.append(sf);
    campo('f','f','Hz',50); campo('amp.','amp','V',0.1); campo('offset','off','V',0.1);
    d.append(el('div',{class:'resumen'},`Excita la fuente externa «${g.ext}» desde el panel (setExtVoltage en cada paso).`));
  } else {
    const w=el('label',{class:'campo'}); w.append('paso '); const x=el('input',{type:'number',step:0.1,value:g.T*1000}); x.oninput=()=>{ const v=num(x.value); if(v>0){ g.T=v/1000; g.n=undefined; } }; w.append(x,' ms'); d.append(w);
    d.append(el('div',{class:'resumen'},`Contador binario sobre ${g.params.join(', ')}: recorre todas las combinaciones (diagrama de tiempos).`));
  }
}
function xdiv(e){ const r=O.cv.getBoundingClientRect(); return Math.max(0,Math.min(10,(e.clientX-r.left)/r.width*10)); }
let tOsc=0, tMed=0;
function dibujarOsc(forzar){
  const cv=O.cv; if(!cv || !O.cfg || !cv.isConnected) return;
  const now=performance.now(); if(!forzar && now-tOsc<33) return; tOsc=now;
  const d=ajustarCanvas(cv), g=cv.getContext('2d'), w=cv.width, h=cv.height;
  g.fillStyle=css('--scr'); g.fillRect(0,0,w,h);
  g.strokeStyle=css('--grid'); g.lineWidth=1*d;
  for(let k=1;k<10;k++){ const x=Math.round(k*w/10)+.5; g.beginPath(); g.moveTo(x,0); g.lineTo(x,h); g.stroke(); }
  for(let k=1;k<8;k++){ const y=Math.round(k*h/8)+.5; g.beginPath(); g.moveTo(0,y); g.lineTo(w,y); g.stroke(); }
  g.strokeStyle=css('--soft'); g.globalAlpha=.6;
  for(let k=0;k<50;k++){ const x=k*w/50, y=k*h/40; g.beginPath(); g.moveTo(x,h/2-3*d); g.lineTo(x,h/2+3*d); g.stroke(); if(k<40){ g.beginPath(); g.moveTo(w/2-3*d,y); g.lineTo(w/2+3*d,y); g.stroke(); } }
  g.globalAlpha=1; g.font=`${11*d}px "DejaVu Sans Mono",monospace`;
  if(!S.desbloqueado){ g.fillStyle=css('--soft'); g.fillText('Predice primero para ver las señales', 10*d, 20*d); return; }
  const f=ventana();
  const yv=(c,val,off)=> h/2 - ((val-off)/c.vdiv + c.pos)*h/8;
  if(f && f.t.length>1){
    const offs=O.ch.map((c,k)=>c.ac?media(f.y[k]):0);
    g.lineWidth=2*d; g.lineJoin='round';
    if(O.xy){
      const [a,b]=O.xyc, cx=O.ch[a], cy=O.ch[b];
      const X=O.buf.t.length>1 ? recorta(O.buf.t[O.buf.t.length-1]-20*O.tdiv, O.buf.t[O.buf.t.length-1]) : f;
      g.strokeStyle=css(cy.color); g.beginPath(); let m=false;
      for(let k=0;k<X.t.length;k++){ const vx=X.y[a][k], vy=X.y[b][k]; if(!isFinite(vx)||!isFinite(vy)){ m=false; continue; }
        const x=w/2+((vx-offs[a])/cx.vdiv+cx.pos)*w/10, y=yv(cy,vy,offs[b]); if(m) g.lineTo(x,y); else { g.moveTo(x,y); m=true; } }
      g.stroke();
    } else {
      const W=10*O.tdiv;
      O.ch.forEach((c,k)=>{ if(!c.on) return; g.strokeStyle=css(c.color); g.beginPath(); let m=false;
        for(let j=0;j<f.t.length;j++){ const v=f.y[k][j]; if(!isFinite(v)){ m=false; continue; } const x=(f.t[j]-f.t0)/W*w, y=yv(c,v,offs[k]); if(m) g.lineTo(x,y); else { g.moveTo(x,y); m=true; } }
        g.stroke();
        g.fillStyle=css(c.color); const y0=yv(c,0,0); g.beginPath(); g.moveTo(0,y0-5*d); g.lineTo(8*d,y0); g.lineTo(0,y0+5*d); g.fill(); });
      const ct=O.ch[O.trig.ch]; if(ct){ g.fillStyle=css(ct.color); const yl=yv(ct,O.trig.nivel,0); g.beginPath(); g.moveTo(w,yl-5*d); g.lineTo(w-8*d,yl); g.lineTo(w,yl+5*d); g.fill();
        g.beginPath(); g.moveTo(w/10-5*d,0); g.lineTo(w/10+5*d,0); g.lineTo(w/10,7*d); g.fill(); }
      if(O.cur){ g.strokeStyle=css('--txt'); g.setLineDash([5*d,4*d]); g.lineWidth=1*d; O.c.forEach(c=>{ const x=c*w/10; g.beginPath(); g.moveTo(x,0); g.lineTo(x,h); g.stroke(); }); g.setLineDash([]); }
    }
  }
  let tx=6*d; g.textBaseline='bottom';
  if(!O.xy){ g.fillStyle=css('--soft'); const s=fmtSI(O.tdiv,'s')+'/div'; g.fillText(s,tx,h-4*d); tx+=g.measureText(s).width+10*d; }
  O.ch.forEach((c,k)=>{ if(!c.on && !O.xy) return; g.fillStyle=css(c.color); const s=`CH${k+1} ${fmtSI(c.vdiv,'V')}${c.ac?' AC':''}`; g.fillText(s,tx,h-4*d); tx+=g.measureText(s).width+10*d; });
  g.textBaseline='top'; g.fillStyle=css('--soft');
  const est = !O.run ? 'DETENIDO' : O.xy ? 'X-Y' : O.disparo ? 'Trig\'d' : O.trig.modo==='auto' ? 'Auto' : 'Esperando';
  g.fillText(est, w-g.measureText(est).width-14*d, 4*d);
  if(now-tMed>250 || forzar){ tMed=now; pintarMedidas(f); }
}
function pintarMedidas(f){
  if(!O.ui.med) return;
  const fil=O.ch.map((c,k)=>{ const r=f?medidas(f,k):null; return [c,k,r]; });
  O.ui.lect = fil.map(([c,k,r])=>r);
  O.ui.med.innerHTML = `<table class="tbl osc"><thead><tr><th></th><th>V<sub>pp</sub></th><th>V<sub>prom</sub></th><th>V<sub>rms</sub></th><th>f</th><th>T</th></tr></thead><tbody>${
    fil.filter(([c])=>c.on).map(([c,k,r])=>`<tr><td style="color:var(${c.color});font-weight:700">CH${k+1}</td>${ r ? `<td>${fmtSI(r.Vpp,'V')}</td><td>${fmtSI(r.Vprom,'V')}</td><td>${fmtSI(r.Vrms,'V')}</td><td>${isFinite(r.f)?fmtSI(r.f,'Hz'):'—'}</td><td>${isFinite(r.T)?fmtSI(r.T,'s'):'—'}</td>` : '<td colspan="5">—</td>'}</tr>`).join('')}</tbody></table>`;
  if(O.cur && f && !O.xy){
    const W=10*O.tdiv, t1=f.t0+O.c[0]*O.tdiv, t2=f.t0+O.c[1]*O.tdiv, dt=Math.abs(t2-t1);
    const at=(k,t)=>{ const j=Math.min(f.t.length-1,bsearch(f.t,t)); return f.y[k][j]; };
    O.ui.cur.innerHTML = `Cursores: Δt = <b>${fmtSI(dt,'s')}</b> · 1/Δt = <b>${dt>0?fmtSI(1/dt,'Hz'):'—'}</b><br>` + O.ch.filter(c=>c.on).map(c=>{ const k=O.ch.indexOf(c); const a=at(k,t1), b=at(k,t2); return `CH${k+1}: ${fmtSI(a,'V')} → ${fmtSI(b,'V')} (Δ ${fmtSI(b-a,'V')})`; }).join(' · ');
  } else O.ui.cur.innerHTML = O.cur&&O.xy ? 'Los cursores sólo funcionan en modo Y-t.' : '';
}
function oscCSV(){
  const f=O.xy ? recorta(O.buf.t[O.buf.t.length-1]-20*O.tdiv, O.buf.t[O.buf.t.length-1]) : O.frame; if(!f) return;
  const L=[['t (s)', ...O.ch.map((c,k)=>`CH${k+1} ${c.nombre.replace(/<[^>]+>/g,'')} (V)`)]];
  for(let j=0;j<f.t.length;j++) L.push([+f.t[j].toPrecision(8), ...O.ch.map((c,k)=>+(+f.y[k][j]).toPrecision(6))]);
  descargar(`EAYD_P${P.id}_osciloscopio.csv`, csvBlob(L));
}

/* ---------- graficador de barrido ---------- */
const B = { datos:[], corriendo:false, ui:{} };
function pintarBarrido(){
  const m=S.montaje, b=m.barrido, i=secBar.i; i.innerHTML=''; B.datos=[]; B.ui={};
  secBar.s.style.display = b ? '' : 'none'; if(!b) return;
  B.cfg = Object.assign({ pasos:41, espera:2e-4 }, b); B.cfg.desde0=b.desde; B.cfg.hasta0=b.hasta;
  if(b.nota) i.append(el('div',{class:'resumen'},b.nota));
  const cv=el('canvas',{class:'plot','aria-label':'Gráfica del barrido'}); B.cv=cv; i.append(cv);
  const r=el('div',{class:'acciones'});
  const campo=(etq,k,paso)=>{ const w=el('label',{class:'campo'}); w.append(etq+' '); const x=el('input',{type:'number',step:paso,value:B.cfg[k]}); x.oninput=()=>{ const v=num(x.value); if(isFinite(v)) B.cfg[k]=v; }; w.append(x); r.append(w); };
  B.ui.bGo=el('button',{class:'btn ok',onclick:()=>barrer()},'▶ Barrer');
  r.append(B.ui.bGo); campo('de','desde',0.1); campo('a','hasta',0.1); campo('pasos','pasos',1);
  i.append(r);
  const r2=el('div',{class:'acciones'});
  r2.append(el('button',{class:'btn sm',onclick:barCSV},'CSV'), el('button',{class:'btn sm',onclick:()=>descargar(`EAYD_P${P.id}_barrido.png`, B.cv.toDataURL('image/png'))},'PNG'));
  i.append(r2);
  B.ui.met=el('div',{class:'resumen'}); i.append(B.ui.met);
  requestAnimationFrame(dibujarBarrido);
}
function esperaSim(dt){ const t0=S.api.getTime(); return new Promise(r=>{ let n=0; const iv=setInterval(()=>{ n++; if(S.api.getTime()-t0>=dt || n>200){ clearInterval(iv); r(); } },16); }); }
async function barrer(){
  if(B.corriendo || !S.api || S.cargando) return;
  if(!S.desbloqueado){ alert('Primero escribe tus predicciones.'); return; }
  const m=S.montaje, b=B.cfg, p=S.params[m.id], orig=p[b.param], genPrev=O.gen&&O.gen.on;
  if(genPrev) genOn(false);
  B.corriendo=true; B.ui.bGo.disabled=true; B.datos=[]; S.api.setSimRunning(true); bRun.textContent='❚❚ Pausa';
  const v=n=>S.api.getNodeVoltage(n), N=Math.max(2,Math.round(b.pasos));
  for(let k=0;k<N;k++){
    if(S.montaje!==m) break;
    const x=b.desde+(b.hasta-b.desde)*k/(N-1); p[b.param]=x; aplicarDirectos();
    await esperaSim(b.espera);
    B.datos.push([x, ...b.salidas.map(s=>{ try{ return s.f(v,p,S.api,E); }catch(e){ return NaN; } })]);
    B.ui.bGo.textContent=`${k+1}/${N}`; dibujarBarrido();
  }
  p[b.param]=orig; if(S.montaje===m){ aplicarDirectos(); sincronizarControles(); }
  if(genPrev) genOn(true);
  B.corriendo=false; B.ui.bGo.disabled=false; B.ui.bGo.textContent='▶ Barrer';
  pintarMetricas(); dibujarBarrido();
  return B.datos;
}
function pintarMetricas(){
  const b=B.cfg; if(!b.metricas || !B.datos.length){ B.ui.met.innerHTML=''; return; }
  const ms=b.metricas(B.datos, S.params[S.montaje.id]); B.metricas=ms;
  B.ui.met.innerHTML = '<ul class="predlist">'+ms.map(q=>{ const ok = q.esperado===undefined ? null : Math.abs(q.valor-q.esperado) <= (q.tol ?? 0.05*Math.abs(q.esperado));
    return `<li>${q.nombre}: <b>${isFinite(q.valor)?(+q.valor.toPrecision(4)):'—'}</b> ${q.unidad||''}${q.esperado!==undefined?` · esperado ${q.esperado} ${q.unidad||''} ${ok?'<span class="si">✔</span>':'<span class="no">✘</span>'}`:''}</li>`; }).join('')+'</ul>';
}
function nice(a,b,n=5){ const span=(b-a)||1, st=Math.pow(10,Math.floor(Math.log10(span/n))); const s=[1,2,5,10].map(k=>k*st).find(k=>span/k<=n)||st*10; const out=[]; for(let x=Math.ceil(a/s)*s;x<=b+1e-9;x+=s) out.push(+x.toPrecision(10)); return out; }
function dibujarBarrido(){
  const cv=B.cv; if(!cv || !B.cfg || !cv.isConnected) return;
  const d=ajustarCanvas(cv), g=cv.getContext('2d'), w=cv.width, h=cv.height, b=B.cfg;
  g.fillStyle=css('--scr'); g.fillRect(0,0,w,h);
  const L=46*d, Rm=10*d, T=10*d, Bm=34*d, pw=w-L-Rm, ph=h-T-Bm;
  const x0=Math.min(b.desde,b.hasta), x1=Math.max(b.desde,b.hasta);
  const p=S.params[S.montaje.id];
  let ideal=[]; if(b.ideal){ for(let k=0;k<=100;k++){ const x=x0+(x1-x0)*k/100; ideal.push([x, ...b.ideal(x,p)]); } }
  let ys=[]; B.datos.forEach(r=>r.slice(1).forEach(y=>isFinite(y)&&ys.push(y))); ideal.forEach(r=>r.slice(1).forEach(y=>isFinite(y)&&ys.push(y)));
  let y0 = b.ymin ?? (ys.length?Math.min(...ys):0), y1 = b.ymax ?? (ys.length?Math.max(...ys):1); if(y1-y0<1e-9){ y0-=1; y1+=1; } const pad=(y1-y0)*0.06; if(b.ymin===undefined) y0-=pad; if(b.ymax===undefined) y1+=pad;
  const X=x=>L+(x-x0)/((x1-x0)||1)*pw, Y=y=>T+ph-(y-y0)/(y1-y0)*ph;
  g.strokeStyle=css('--grid'); g.lineWidth=1*d; g.fillStyle=css('--soft'); g.font=`${11*d}px "DejaVu Sans Mono",monospace`;
  g.textAlign='center'; g.textBaseline='top';
  nice(x0,x1,8).forEach(x=>{ g.beginPath(); g.moveTo(X(x),T); g.lineTo(X(x),T+ph); g.stroke(); g.fillText(String(x),X(x),T+ph+4*d); });
  g.textAlign='right'; g.textBaseline='middle';
  nice(y0,y1,6).forEach(y=>{ g.beginPath(); g.moveTo(L,Y(y)); g.lineTo(L+pw,Y(y)); g.stroke(); g.fillText(String(y),L-5*d,Y(y)); });
  g.strokeStyle=css('--soft'); g.strokeRect(L+.5,T+.5,pw,ph);
  g.textAlign='center'; g.textBaseline='bottom'; g.fillText(b.xNombre||b.param, L+pw/2, h-2*d);
  b.salidas.forEach((s,k)=>{
    const col=css(COLS[k%4]);
    if(ideal.length){ g.strokeStyle=col; g.globalAlpha=.55; g.setLineDash([6*d,5*d]); g.lineWidth=1.5*d; g.beginPath(); let m=false; ideal.forEach(r=>{ const y=r[k+1]; if(y===null||!isFinite(y)){ m=false; return; } if(m) g.lineTo(X(r[0]),Y(y)); else { g.moveTo(X(r[0]),Y(y)); m=true; } }); g.stroke(); g.setLineDash([]); g.globalAlpha=1; }
    g.strokeStyle=col; g.fillStyle=col; g.lineWidth=2*d; g.beginPath(); let m=false;
    B.datos.forEach(r=>{ const y=r[k+1]; if(!isFinite(y)){ m=false; return; } if(m) g.lineTo(X(r[0]),Y(y)); else { g.moveTo(X(r[0]),Y(y)); m=true; } }); g.stroke();
    B.datos.forEach(r=>{ const y=r[k+1]; if(isFinite(y)){ g.beginPath(); g.arc(X(r[0]),Y(y),2.2*d,0,7); g.fill(); } });
    g.textAlign='left'; g.textBaseline='top'; const lab=s.nombre.replace(/<[^>]+>/g,'')+(s.unidad?` (${s.unidad})`:''); g.fillText(lab, L+8*d, T+6*d+k*15*d);
  });
  if(ideal.length){ g.fillStyle=css('--soft'); g.textAlign='right'; g.textBaseline='top'; g.fillText('- - ideal', L+pw-6*d, T+6*d); }
  if(!B.datos.length){ g.fillStyle=css('--soft'); g.textAlign='center'; g.textBaseline='middle'; g.fillText('Pulsa «Barrer»', L+pw/2, T+ph/2); }
}
function barCSV(){
  const b=B.cfg; if(!B.datos.length) return;
  const L=[[(b.xNombre||b.param).replace(/<[^>]+>/g,''), ...b.salidas.map(s=>s.nombre.replace(/<[^>]+>/g,'')+(s.unidad?` (${s.unidad})`:''))]];
  B.datos.forEach(r=>L.push(r.map(x=>+(+x).toPrecision(6))));
  descargar(`EAYD_P${P.id}_barrido.csv`, csvBlob(L));
}
const cruce = (datos, col, nivel) => { for(let k=1;k<datos.length;k++){ const a=datos[k-1][col], b=datos[k][col]; if((a-nivel)*(b-nivel)<=0 && a!==b) return datos[k-1][0]+(datos[k][0]-datos[k-1][0])*(nivel-a)/(b-a); } return NaN; };
window.addEventListener('resize', ()=>{ dibujarOsc(true); dibujarBarrido(); });
Object.assign(window.LAB, { osc:O, genOn, setXY, medidasOsc:()=>O.frame?O.ch.map((c,k)=>medidas(O.frame,k)):null, barrer, B, cruce });

})();
