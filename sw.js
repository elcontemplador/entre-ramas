const revision = '2026-12-08.2';
const base = new URL('./', self.location);
const prefix = 'entre-ramas:' + base.pathname + ':';
const shellCache=prefix+revision+':app';
// La descarga de fotos y voces se conserva mientras su catálogo no cambie.
const mediaCache=prefix+'2026-12-08.1:media';
const marker=new URL('__paseos_guardados__',base).href;
const shell=['./','./index.html','./styles.css','./app.mjs','./views.mjs','./engine.mjs','./journal.mjs','./offline.mjs','./assets/cover.webp','./assets/icon.png','./data/birds.json','./data/media.json','./data/aspects.json','./data/walks.json','./data/cover.json'].map(p=>new URL(p,base).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(shellCache);
  await cache.addAll(shell.map(url=>new Request(url,{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==shellCache&&k!==mediaCache).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));

async function audioRange(request,response){
  const header=request.headers.get('Range');
  if(!header)return response;
  const bytes=await response.arrayBuffer(),length=bytes.byteLength;
  const match=/^bytes=(\d*)-(\d*)$/.exec(header);
  if(!match||(!match[1]&&!match[2]))return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+length}});
  const start=match[1]?Number(match[1]):Math.max(0,length-Number(match[2]));
  const end=match[1]&&match[2]?Math.min(length-1,Number(match[2])):length-1;
  if(start>=length||start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+length}});
  return new Response(bytes.slice(start,end+1),{status:206,headers:{'Content-Type':response.headers.get('Content-Type')||'audio/mpeg','Content-Length':String(end-start+1),'Content-Range':'bytes '+start+'-'+end+'/'+length,'Accept-Ranges':'bytes'}});
}
self.addEventListener('fetch',ev=>{
  const request=ev.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==base.origin||!url.pathname.startsWith(base.pathname))return;
  if(url.pathname===base.pathname || url.pathname===base.pathname+'index.html'){
    ev.respondWith(caches.open(shellCache).then(async c=>await c.match(shell[0])||fetch(request)));return;
  }
  if(shell.includes(url.href)){
    ev.respondWith(caches.open(shellCache).then(async c=>await c.match(url.href)||fetch(request)));return;
  }
  if(url.pathname.startsWith(base.pathname+'assets/media/')){
    ev.respondWith((async()=>{
      const cached=await (await caches.open(mediaCache)).match(url.href);
      if(!cached)return fetch(request);
      return request.headers.has('Range')?audioRange(request,cached):cached;
    })());
  }
});
let packTask=null;
const subscribers=new Set();
function send(event){for(const port of subscribers)port.postMessage(event);}
async function saveAll(){
  const media=await caches.open(mediaCache);
  const c=await caches.open(shellCache);
  const manifest=await (await c.match(new URL('data/media.json',base).href)).json();
  const files=[...new Set(Object.values(manifest).flatMap(b=>[...b.photos,...b.sounds].map(m=>m.src)))];
  let at=0,done=0;
  async function worker(){
    while(at<files.length){
      const path=files[at++];
      if(!/^assets\/media\/[a-z0-9-]+\.(?:webp|mp3)$/.test(path))throw Error('Ruta desconocida');
      const url=new URL(path,base).href;
      if(!await media.match(url))await media.add(new Request(url,{cache:'reload'}));
      send({state:'working',done:++done,count:files.length});
    }
  }
  const results=await Promise.allSettled(Array.from({length:3},worker));
  if(results.some(r=>r.status==='rejected'))throw Error('Descarga incompleta');
  await media.put(marker,new Response('ok'));
}
self.addEventListener('message',ev=>{
  const port=ev.ports[0];if(!port)return;
  if(ev.data==='status'){ev.waitUntil(caches.open(mediaCache).then(c=>c.match(marker)).then(m=>port.postMessage({state:m?'ready':'idle'})));return;}
  if(ev.data!=='save')return;
  subscribers.add(port);
  if(!packTask){
    packTask=saveAll().then(()=>send({state:'ready'}),()=>send({state:'error'})).finally(()=>{subscribers.clear();packTask=null;});
  }
  ev.waitUntil(packTask);
});