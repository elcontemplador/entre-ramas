import {attachOffline, refreshOffline, offlineBox} from './offline.mjs';
import {VERSION, makeRounds, points, challengeURL, readChallenge} from './engine.mjs';
import {e, credit, home, setup, encounter, results, book, birdPage, credits} from './views.mjs';
import {prefix, attemptPrefix, createStorage, createJournal} from './journal.mjs';
async function launch(){
  const main=document.querySelector('#main'), modal=document.querySelector('#modal'), modalBody=document.querySelector('#modal-body');
  const storage=createStorage(()=>window.localStorage);
  const [birds,walks,media,cover,aspects]=await Promise.all(['birds','walks','media','cover','aspects'].map(async name=>{
    const response=await fetch('./data/'+name+'.json');if(!response.ok)throw Error('No se pudo abrir '+name);return response.json();
  }));
  const db={birds,walks,media,cover,aspects,byId:new Map(birds.map(b=>[b.id,b]))};
  const journal=createJournal(storage,walks,spec=>makeRounds(spec,walks,birds,media));
  journal.migrate();
  let choice=storage.get('options',{n:7,mode:'mixto'});
  if(!choice||![7,10].includes(choice.n)||!['mixto','visual'].includes(choice.mode))choice={n:7,mode:'mixto'};
  let session=null, attempt=null, rounds=[], warned=false;
  let shared=readChallenge(location.search,walks);
  const badLink=new URLSearchParams(location.search).has('p')&&!shared;
  if(!location.hash&&shared)history.replaceState(null,'',location.pathname+location.search+'#reto');
  const helpText='<h2 id="modal-heading">Cómo jugar</h2><p>Elige un paisaje y la duración del paseo. En cada parada encontrarás un ave y cuatro nombres posibles.</p><ol class="help-list"><li><strong>Mira o escucha.</strong> Amplía los detalles de la foto o vuelve a escuchar la grabación. Puedes pasar a la foto en cualquier momento.</li><li><strong>Pide una pista si la necesitas.</strong> Un acierto vale 5 puntos. Después de la primera pista vale 3 y después de la segunda, 1.</li><li><strong>Descubre el ave.</strong> Al responder, la sumas a tu cuaderno y descubres una señal para reconocerla la próxima vez.</li></ol><p>Puedes dejar varios paseos a medias y retomarlos desde Paseos en este navegador. Al terminar puedes enviar el mismo paseo a otra persona.</p>';
  function modalOpen(html, closeText='Cerrar'){
    document.querySelectorAll('audio').forEach(a=>a.pause());document.querySelector('.modal-close').textContent=closeText;
    modalBody.innerHTML=html;if(!modal.open)modal.showModal();
  }
  function announce(text){const node=document.querySelector('#live');node.textContent='';requestAnimationFrame(()=>{node.textContent=text;});}
  function persist(){if(!journal.save(attempt,session)&&!warned){warned=true;announce('El navegador guarda este paseo solo mientras la pestaña esté abierta.');}}
  const total=()=>session.answers.reduce((sum,a,i)=>sum+points(a.choice===rounds[i].id,a.hints),0);
  function go(hash,clearQuery=false){
    if(clearQuery){history.replaceState(null,'',location.pathname+location.hash);shared=null;}
    if(location.hash==='#'+hash)render(true);else location.hash=hash;
  }
  function start(spec){
    attempt=Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('');
    session={spec,index:0,hints:0,visual:false,answers:[],done:false};
    persist();
    go('jugar/'+attempt,true);
  }
  function openAttempt(id){
    const row=id?{id,game:journal.load(id)}:journal.list()[0];
    session=row?.game||null;
    attempt=session?row.id:null;
    rounds=session?makeRounds(session.spec,walks,birds,media):[];
  }
  function upToDate(){
    const latest=journal.load(attempt);
    if(!latest||JSON.stringify(latest)===JSON.stringify(session))return true;
    render(false);
    announce('Este paseo se actualizó en otra pestaña.');
    return false;
  }
  function fresh(id,classic){start({v:VERSION,walk:id,n:choice.n,mode:choice.mode,classic,seed:crypto.getRandomValues(new Uint32Array(1))[0]});}
  function render(focus=false){
    const [route,id='']=(location.hash.slice(1)||'paseos').split('/');
    let section='paseos',title='Paseos',html;
    if(route==='jugar'||route==='resultado')openAttempt(id);
    const w=session?walks.find(v=>v.id===session.spec.walk):null;
    document.querySelectorAll('audio').forEach(a=>a.pause());
    if(route==='preparar'&&walks.some(x=>x.id===id)){
      const walk=walks.find(v=>v.id===id);html=setup(walk,choice,db);title=walk.name;
    }else if(route==='reto'&&shared){
      const walk=walks.find(v=>v.id===shared.walk);html=setup(walk,shared,db,true);title='Paseo compartido';
    }else if(route==='jugar'&&session&&!session.done){
      html=encounter({s:session,round:rounds[session.index],w,db,total:total()});title=`Encuentro ${session.index+1} · ${w.name}`;
    }else if((route==='resultado'||route==='jugar')&&session?.done){
      html=results(session,w,rounds,db,total());title='Paseo terminado';
    }else if(route==='cuaderno'){
      html=book(db,journal.book())+offlineBox;title='Mi cuaderno';section=route;
    }else if(route==='ave'&&db.byId.has(id)){
      html=birdPage(db.byId.get(id),db,journal.book());title=db.byId.get(id).name;section='cuaderno';
    }else if(route==='creditos'){
      html=credits(db);title='Créditos';section=route;
    }else{
      html=(badLink&&location.search?'<aside class="resume">El enlace de este reto está incompleto. Puedes elegir otro paseo aquí.</aside>':'')+home(db,journal.list().filter(row=>!row.game.done));
    }
    main.innerHTML=html;
    refreshOffline();
    document.title=title+' · Entre ramas';
    document.querySelectorAll('[data-section]').forEach(a=>{if(a.dataset.section===section)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
    if(focus){window.scrollTo({top:0,behavior:'instant'});main.focus({preventScroll:true});}
  }
  function selectAnswer(id){
    if(!session||!upToDate()||session.done||session.answers[session.index]||!rounds[session.index].choices.includes(id))return;
    const b=rounds[session.index],hintCount=session.hints;session.answers.push({choice:id,hints:hintCount});
    persist();render(false);
    const heading=main.querySelector('.quiz-col h1');heading.tabIndex=-1;heading.focus({preventScroll:true});
    if(matchMedia('(max-width:760px)').matches)main.querySelector('.quiz-col').scrollIntoView({block:'start'});
    announce((id===b.id?'Acierto. ':'Era ')+db.byId.get(b.id).name+'. '+points(id===b.id,hintCount)+' puntos.');
  }
  function next(){
    if(!session||!upToDate()||session.done||!session.answers[session.index])return;
    if(session.index===session.spec.n-1){
      session.done=true;persist();go('resultado/'+attempt);
    }else{session.index++;session.hints=0;session.visual=false;persist();render(true);}
  }
  function shareDialog(url){
    modalOpen(`<h2 id="modal-heading">Comparte este paseo</h2><p>Este enlace conserva el recorrido, las aves y el orden de las respuestas. Cada persona juega su propia partida.</p><label class="share-label" for="share-url">Enlace al paseo</label><input id="share-url" class="share-url" readonly value="${e(url)}"><button class="button pine" type="button" data-action="copy">Copiar enlace</button><p class="copy-status" role="status"></p>`);
  }
  async function share(){
    if(!session)return;const url=challengeURL(session.spec,location.href);
    if(navigator.share){try{await navigator.share({title:'Entre ramas · '+walks.find(w=>w.id===session.spec.walk).name,text:'¿Reconoces las aves de este paseo?',url});return;}catch(err){if(err.name==='AbortError')return;}}
    shareDialog(url);
  }
  async function copy(){
    const input=document.querySelector('#share-url');if(!input)return;
    try{if(!navigator.clipboard)throw Error();await navigator.clipboard.writeText(input.value);document.querySelector('.copy-status').textContent='Enlace copiado.';}
    catch{input.focus();input.select();document.querySelector('.copy-status').textContent='El enlace está seleccionado. Usa la opción Copiar de tu dispositivo.';}
  }
  function hint(){
    if(!session||!upToDate()||session.done||session.answers[session.index]||session.hints>=2)return;
    session.hints++;persist();
    const quiz=main.querySelector('.quiz-col'),shell=document.createElement('div');
    shell.innerHTML=encounter({s:session,round:rounds[session.index],w:walks.find(x=>x.id===session.spec.walk),db,total:total()});
    const content=shell.querySelector('.quiz-col');quiz.replaceChildren(...content.childNodes);
    const clue=quiz.querySelector('.clues li:last-child');clue.tabIndex=-1;clue.focus({preventScroll:true});announce(clue.textContent);
  }
  document.querySelector('.skip').addEventListener('click',ev=>{ev.preventDefault();main.focus({preventScroll:true});main.scrollIntoView({block:'start'});});
  document.addEventListener('change',ev=>{
    if(!ev.target.matches('.setup-form input[type=radio]'))return;
    if(ev.target.name==='length')choice.n=Number(ev.target.value);if(ev.target.name==='mode')choice.mode=ev.target.value;storage.set('options',choice);
  });
  document.addEventListener('click',ev=>{
    const btn=ev.target.closest('button');if(!btn)return;
    if(btn.dataset.answer){selectAnswer(btn.dataset.answer);return;}
    switch(btn.dataset.action){
      case 'help':modalOpen(helpText);break;
      case 'dedication':modalOpen('<p class="eyebrow">Una nota de Fernando</p><h2 id="modal-heading">Para mi prima</h2><p class="letter">Ojalá este cuaderno te acompañe en alguno de esos días en los que apetece salir, parar un momento y escuchar qué se mueve entre las ramas.</p><p class="letter">Para tus paseos por Castilla y Extremadura, y para los que quieras compartir.</p><p class="signature">Feliz Navidad,<br>Fernando</p>');break;
      case 'close':modal.close();break;
      case 'start':{const id=location.hash.split('/')[1];if(walks.some(w=>w.id===id))fresh(id,id==='navidad'&&!Object.values(journal.book().finished).some(x=>x.walk==='navidad'));break;}
      case 'start-shared':if(shared)start(shared);break;
      case 'hint':hint();break;
      case 'visual':if(session&&upToDate()&&!session.done&&!session.answers[session.index]){session.visual=!session.visual;persist();render(false);const audio=main.querySelector('.listen audio');const target=audio||main.querySelector('.quiz-col h1');if(!audio)target.tabIndex=-1;target.focus({preventScroll:true});announce(audio?'La grabación está lista.':'Ahora puedes identificarla por la foto.');}break;
      case 'zoom':{if(!main.querySelector('.bird-photo img')?.naturalWidth)break;const b=rounds[session.index],file=media[b.id].photos[b.photo];modalOpen(`<h2 id="modal-heading">Foto del encuentro</h2><img class="zoomed" src="${e(file.src)}" alt="${session.answers[session.index]?e(db.byId.get(b.id).name):'Ave para observar en detalle'}"><p>${credit(file,'Foto',false,!!session.answers[session.index])}</p>`);break;}
      case 'retry-media':retryMedia(btn);break;
      case 'next':next();break;
      case 'share':void share();break;
      case 'copy':void copy();break;
      case 'again':if(session){choice={n:session.spec.n,mode:session.spec.mode};fresh(session.spec.walk,false);}break;
    }
  });
  modal.addEventListener('click',ev=>{if(ev.target!==modal)return;const r=modal.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)modal.close();});
  function mediaState(element, message='', busy=false){
    const wrapper=element.closest('[data-media]');
    if(!wrapper)return;
    const notice=wrapper.querySelector('[data-media-problem]');
    const button=notice.querySelector('button');
    notice.hidden=!message;
    notice.querySelector('p').textContent=message;
    button.disabled=busy;
    element.hidden=!!message;
    const zoom=wrapper.querySelector('.enlarge');
    if(zoom)zoom.hidden=!!message;
  }
  function retryMedia(button){
    const element=button.closest('[data-media]').querySelector('img,audio');
    if(element.tagName==='AUDIO'){
      mediaState(element);
      element.load();
      element.focus({preventScroll:true});
      announce('Volviendo a cargar el audio.');
    }else{
      const path=element.getAttribute('src');
      const wrapper=element.closest('[data-media]');
      if(document.activeElement===button){wrapper.tabIndex=-1;wrapper.focus({preventScroll:true});}
      mediaState(element,'Cargando la foto…',true);
      element.removeAttribute('src');
      element.setAttribute('src',path);
      announce('Volviendo a cargar la foto.');
    }
  }
  main.addEventListener('error',ev=>{
    const el=ev.target;
    if(el.tagName==='AUDIO'){
      const message=el.closest('.listen')?'No se pudo cargar el audio. Puedes reintentarlo o usar la foto.':'No se pudo cargar el audio. Puedes reintentarlo.';
      mediaState(el,message);
    }else if(el.tagName==='IMG'&&el.closest('.bird-photo')){
      const description=main.querySelector('.visual-description');
      if(description)description.open=true;
      mediaState(el,description?'No se pudo cargar la foto. Puedes reintentarlo o usar la descripción visual.':'No se pudo cargar la foto. Puedes reintentarlo.');
      const wrapper=el.closest('[data-media]');
      if(document.activeElement===wrapper)wrapper.querySelector('[data-action=retry-media]').focus({preventScroll:true});
    }
  },true);
  main.addEventListener('load',ev=>{
    if(ev.target.tagName!=='IMG'||!ev.target.naturalWidth)return;
    const wrapper=ev.target.closest('.bird-photo');
    if(!wrapper)return;
    mediaState(ev.target);
    if(document.activeElement===wrapper)wrapper.querySelector('.enlarge').focus({preventScroll:true});
  },true);
  window.addEventListener('hashchange',()=>{if(modal.open)modal.close();render(true);});
  window.addEventListener('popstate',()=>{shared=readChallenge(location.search,walks);});
  window.addEventListener('storage',ev=>{
    if(!ev.key?.startsWith(prefix+attemptPrefix))return;
    if(location.hash==='#cuaderno'&&!main.contains(document.activeElement))render(false);
  });
  attachOffline();
  render(false);
}
launch().catch(() => {
  const main=document.querySelector('#main');
  main.innerHTML='<section class="empty"><h1>No se ha podido abrir el cuaderno</h1><p>Comprueba la conexión y vuelve a intentarlo.</p><button class="button pine" type="button">Volver a intentar</button></section>';
  main.querySelector('button').addEventListener('click',()=>location.reload());
});
