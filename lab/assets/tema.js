/* Tema claro (día) / oscuro (noche): recuerda la elección; si no hay, sigue prefers-color-scheme. */
(function(){
  const K='lab-tema', raiz=document.documentElement, mq=matchMedia('(prefers-color-scheme: light)');
  let elegido=null; try{ elegido=localStorage.getItem(K); }catch(e){}
  const poner=t=>{ raiz.dataset.tema=t; document.querySelectorAll('.btn-tema').forEach(b=>{ b.textContent = t==='claro' ? '☾' : '☀'; b.title = t==='claro' ? 'Cambiar a modo noche' : 'Cambiar a modo día'; }); };
  poner(elegido || (mq.matches?'claro':'oscuro'));
  mq.addEventListener && mq.addEventListener('change', e=>{ if(!elegido){ poner(e.matches?'claro':'oscuro'); window.dispatchEvent(new Event('tema')); } });
  window.TEMA = {
    get:()=>raiz.dataset.tema,
    poner:(t)=>{ elegido=t; try{ localStorage.setItem(K,t); }catch(e){} poner(t); window.dispatchEvent(new Event('tema')); },
    boton(){ const b=document.createElement('button'); b.className='btn sm btn-tema'; b.type='button'; b.onclick=()=>window.TEMA.poner(raiz.dataset.tema==='claro'?'oscuro':'claro'); setTimeout(()=>poner(raiz.dataset.tema)); return b; },
  };
})();
