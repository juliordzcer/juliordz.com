// Motor de diapositivas: ← → / espacio / clic, F pantalla completa, fragmentos .frag, escala 1600×900.
(function(){
  const stage=document.getElementById('stage');
  const slides=[...stage.querySelectorAll('.slide')];
  const bar=document.createElement('div');bar.id='bar';document.body.appendChild(bar);
  let i=Math.max(0,Math.min(slides.length-1,(parseInt(location.hash.slice(1))||1)-1));
  const chip=document.body.dataset.chip||'';
  slides.forEach((s,k)=>{
    if(!s.classList.contains('title-slide')){
      s.insertAdjacentHTML('beforeend',`<div class="chip">${chip}</div><div class="num">${k+1} / ${slides.length}</div>`);}
  });
  function fit(){const z=Math.min(innerWidth/1600,innerHeight/900);stage.style.transform=`translate(-50%,-50%) scale(${z})`;}
  function show(n,back){
    slides[i].classList.remove('on');i=n;const s=slides[i];s.classList.add('on');
    s.querySelectorAll('.frag').forEach(f=>f.classList.toggle('vis',!!back));
    bar.style.width=((i+1)/slides.length*100)+'%';history.replaceState(null,'','#'+(i+1));
    s.dispatchEvent(new Event('enter'));
  }
  function next(){const f=slides[i].querySelector('.frag:not(.vis)');if(f){f.classList.add('vis');return;}if(i<slides.length-1)show(i+1);}
  function prev(){const v=[...slides[i].querySelectorAll('.frag.vis')];if(v.length){v.at(-1).classList.remove('vis');return;}if(i>0)show(i-1,true);}
  // Modo día/noche: botón ☀/☾ o tecla L; se recuerda en localStorage (?light / ?dark lo fuerza)
  const tb=document.createElement('button');tb.className='theme-btn';tb.title='Modo día/noche (L)';document.body.appendChild(tb);
  function setTheme(l){document.documentElement.classList.toggle('light',l);tb.textContent=l?'☾':'☀';try{localStorage.setItem('deckTheme',l?'light':'dark');}catch(e){}}
  let t0=null;try{t0=localStorage.getItem('deckTheme');}catch(e){}
  setTheme(location.search.includes('light')||(!location.search.includes('dark')&&t0==='light'));
  const nav=document.createElement('div');nav.className='nav-btns';
  nav.innerHTML='<button title="Diapositiva anterior">‹</button><button title="Siguiente diapositiva">›</button>';document.body.appendChild(nav);
  const [bp,bn]=nav.querySelectorAll('button');
  // Botones de semana: ‹ SNN-1 / SNN+1 › si la carpeta se llama SNN
  const wm=location.pathname.match(/\/S(\d\d)\/(index\.html)?$/);
  if(wm){const n=+wm[1],pad=k=>'S'+String(k).padStart(2,'0');
    const mk=(k,t)=>{const x=document.createElement('a');x.className='week-btn';x.href='../'+pad(k)+'/index.html';x.textContent=t;x.title='Ir a la semana '+k;x.addEventListener('click',e=>e.stopPropagation());return x;};
    if(n>1)nav.appendChild(mk(n-1,'‹ '+pad(n-1)));
    if(n<20)nav.appendChild(mk(n+1,pad(n+1)+' ›'));}
  bp.addEventListener('click',e=>{e.stopPropagation();if(i>0)show(i-1);});
  bn.addEventListener('click',e=>{e.stopPropagation();if(i<slides.length-1)show(i+1);});
  tb.addEventListener('click',e=>{e.stopPropagation();setTheme(!document.documentElement.classList.contains('light'));});
  addEventListener('keydown',e=>{
    if(e.target.tagName!=='INPUT'&&(e.key==='l'||e.key==='L'))setTheme(!document.documentElement.classList.contains('light'));
  });
  addEventListener('keydown',e=>{
    if(e.target.tagName==='INPUT')return;
    if(['ArrowRight','PageDown',' '].includes(e.key)){e.preventDefault();next();}
    else if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();prev();}
    else if(e.key==='f'||e.key==='F'){document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();}
    else if(e.key==='Home')show(0);else if(e.key==='End')show(slides.length-1);
  });
  stage.addEventListener('click',e=>{if(stage.dataset.swiped)return;if(e.target.closest('input,button,a,.reveal,canvas,svg,label'))return;next();});
  document.querySelectorAll('.reveal').forEach(r=>r.addEventListener('click',()=>{r.textContent=r.dataset.a;r.classList.add('open');if(window.renderMathInElement&&r.textContent.includes('$'))renderMathInElement(r,{delimiters:[{left:'$',right:'$',display:false}]});}));
  // Táctil: deslizar a la izquierda/derecha avanza/retrocede (no en controles ni demos)
  let tx=null,ty=null;
  stage.addEventListener('touchstart',e=>{if(e.target.closest('input,button,a,canvas,svg,label,.reveal'))return;tx=e.touches[0].clientX;ty=e.touches[0].clientY;},{passive:true});
  stage.addEventListener('touchend',e=>{if(tx===null)return;const dx=e.changedTouches[0].clientX-tx,dy=e.changedTouches[0].clientY-ty;tx=null;
    if(Math.abs(dx)>50&&Math.abs(dx)>1.5*Math.abs(dy)){dx<0?next():prev();stage.dataset.swiped=1;setTimeout(()=>delete stage.dataset.swiped,400);}},{passive:true});
  // Celular en vertical: aviso para girarlo (se cierra con un toque)
  const rot=document.createElement('div');rot.className='rotate-hint';rot.innerHTML='<div>⟲</div>Gira el teléfono para ver la presentación más grande<small>toca para cerrar</small>';
  rot.addEventListener('click',()=>{rot.remove();try{sessionStorage.setItem('deckRot','1');}catch(e){}});
  try{if(!sessionStorage.getItem('deckRot'))document.body.appendChild(rot);}catch(e){document.body.appendChild(rot);}
  addEventListener('resize',fit);fit();
  slides.forEach(s=>s.classList.remove('on'));slides[i].classList.add('on');bar.style.width=((i+1)/slides.length*100)+'%';
  setTimeout(()=>slides[i].dispatchEvent(new Event('enter')),50);
  addEventListener('load',()=>{
    if(matchMedia('print').matches||location.search.includes('pdf'))document.querySelectorAll('.reveal').forEach(r=>{r.textContent=r.dataset.a;r.classList.add('open');});if(window.renderMathInElement)renderMathInElement(document.body,{delimiters:[{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false}]});});
  // ?check: informa desbordes por diapositiva en <pre id="check">
  if(location.search.includes('check'))addEventListener('load',()=>setTimeout(()=>{
    const out=[];
    slides.forEach((s,k)=>{
      slides.forEach(x=>x.classList.remove('on'));s.classList.add('on');s.style.animation='none';
      s.querySelectorAll('.frag').forEach(f=>f.classList.add('vis'));
      const sb=s.getBoundingClientRect(),z=sb.width/1600;
      s.querySelectorAll('*').forEach(e=>{
        if(e.closest('svg')&&e.tagName!=='svg')return;if(e.closest('.katex-mathml'))return;
        const r=e.getBoundingClientRect();if(!r.width)return;
        const c=e.parentElement&&e.parentElement.closest('.card,.col,.row');const cb=c&&c.getBoundingClientRect();
        const ov=r.right>sb.right+2||r.bottom>sb.bottom-40*z||r.left<sb.left-2||(cb&&(r.bottom>cb.bottom+2||r.right>cb.right+2));
        const sc=e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflow!=='visible';
        if(ov||sc)out.push(`S${k+1} <${e.tagName.toLowerCase()} ${e.className||''}> ${(e.textContent||'').trim().slice(0,50)} | der ${Math.round((r.right-sb.right)/z)} abajo ${Math.round((r.bottom-sb.bottom)/z)}`);
      });
    });
    const pre=document.createElement('pre');pre.id='check';pre.textContent=out.join('\n')||'OK';document.body.appendChild(pre);
  },800));
})();
