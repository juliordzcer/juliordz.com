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
  addEventListener('keydown',e=>{
    if(e.target.tagName==='INPUT')return;
    if(['ArrowRight','PageDown',' '].includes(e.key)){e.preventDefault();next();}
    else if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();prev();}
    else if(e.key==='f'||e.key==='F'){document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();}
    else if(e.key==='Home')show(0);else if(e.key==='End')show(slides.length-1);
  });
  stage.addEventListener('click',e=>{if(e.target.closest('input,button,a,.reveal,canvas,svg,label'))return;next();});
  document.querySelectorAll('.reveal').forEach(r=>r.addEventListener('click',()=>{r.textContent=r.dataset.a;r.classList.add('open');}));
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
