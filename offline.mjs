let registration=null,state='checking',saved=0,count=0;
function update(){
  const box=document.querySelector('[data-offline]');if(!box)return;
  if(state==='checking'||state==='unsupported'){box.hidden=true;return;}
  box.hidden=false;
  const message={idle:'Guarda las fotos, las voces y los paseos en este dispositivo (unos 12 MB).',working:'Guardando archivos en este dispositivo… '+saved+' de '+count+'.',ready:'Los cuatro paseos están guardados en este dispositivo. Ya puedes jugarlos sin cobertura.',error:'La descarga quedó incompleta. Puedes reanudarla con conexión.'};
  box.querySelector('p').textContent=message[state];
  const btn=box.querySelector('button');btn.hidden=state==='ready';btn.disabled=state==='working';btn.textContent=state==='error'?'Reanudar descarga':state==='working'?'Guardando…':'Guardar para jugar sin conexión';
}
function channel(command){
  const worker=registration?.active;if(!worker)return;
  const client=new MessageChannel();
  client.port1.onmessage=e=>{state=e.data.state;saved=e.data.done||0;count=e.data.count||0;update();if(state!=='working')client.port1.close();};
  worker.postMessage(command,[client.port2]);
}
export function attachOffline(){
  if(!('serviceWorker' in navigator)||!window.isSecureContext){state='unsupported';return;}
  navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(()=>navigator.serviceWorker.ready).then(r=>{registration=r;channel('status');}).catch(()=>{state='unsupported';update();});
  document.addEventListener('click',ev=>{if(!ev.target.closest('[data-save-offline]')||!registration||state==='working')return;state='working';update();channel('save');});
}
export function refreshOffline(){update();}
export const offlineBox='<section class="offline-box" data-offline hidden><h2 class="small-head">Jugar sin cobertura</h2><p role="status"></p><button class="button secondary" type="button" data-save-offline>Guardar para jugar sin conexión</button></section>';
