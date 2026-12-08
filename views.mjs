import {points} from './engine.mjs';

  const e = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const routePhotos = {ribera:'martin-pescador', campina:'abejaruco-europeo', bosque:'arrendajo-euroasiatico'};
  const routeNames = {navidad:'Dehesa',ribera:'Ribera',campina:'Campiña',bosque:'Bosque'};
  function credit(m, label='Foto', full=false, linkSource=true) {
    return `<span class="credit">${e(label)} · ${linkSource?`<a href="${e(m.source)}" target="_blank" rel="noopener">${e(m.author)}</a>`:e(m.author)} · <a href="${e(m.licenseUrl)}" target="_blank" rel="noopener">${e(m.license)}</a>${full && m.changes ? ` · ${e(m.changes)}` : ''}</span>`;
  }
  function pageTop(kicker, title, lead='') {
    return `<header class="page-top"><p class="eyebrow">${e(kicker)}</p><h1>${e(title)}</h1>${lead ? `<p class="lead">${e(lead)}</p>` : ''}</header>`;
  }
  function mediaOf(route, db) {
    if (route.id==='navidad') return db.cover;
    const candidates=db.media[routePhotos[route.id]]?.photos || [];
    return (route.id==='campina' && candidates[1]) || candidates[0] || db.media[route.stages[0].pool[0]].photos[0];
  }
  function routeTitle(w) {
    return w.id==='navidad' ? 'Navidad entre <em>encinas</em>' : e(w.name);
  }
  function home(db, active) {
    const hero=db.walks.find(w=>w.id==='navidad');
    const cardsFor=items=>items.map(({id,game})=>{
      const w=db.walks.find(v=>v.id===game.spec.walk);
      return `<li><div><strong>${e(w.name)}</strong><small>${game.answers.length} de ${game.spec.n} resueltos · ${game.spec.mode==='visual'?'Solo fotos':'Fotos y voces'}</small></div><a class="quiet-link" href="#jugar/${e(id)}" aria-label="Continuar ${e(w.name)}, ${game.answers.length} de ${game.spec.n} resueltos">Continuar</a></li>`;
    }).join('');
    const resume=active.length?`<aside class="saved-walks"><h2>${active.length===1?'Tu paseo a medias':'Tus paseos a medias'}</h2><ul>${cardsFor(active.slice(0,3))}</ul>${active.length>3?`<details><summary>Ver otros ${active.length-3} paseos guardados</summary><ul>${cardsFor(active.slice(3))}</ul></details>`:''}</aside>`:'';
    const shortIntro={ribera:'Del puente al carrizal, con una parada en las aguas tranquilas.',campina:'Entre eras y trigales, las aves salen temprano a cazar insectos.',bosque:'Entre robles y pinos, sigue las voces que llegan de las copas.'};
    const cards=db.walks.filter(w=>w.id!==hero.id).map(w=>{
      const m=mediaOf(w,db);
      return `<article class="walk-card ${e(w.id)}"><a class="card-image" href="#preparar/${e(w.id)}" tabindex="-1" aria-hidden="true"><img src="${e(m.src)}" loading="lazy" decoding="async" alt=""></a>
        <div class="card-copy"><p class="eyebrow">${e(routeNames[w.id])} <span>·</span> ${e(w.season)}</p><h3><a href="#preparar/${e(w.id)}">${e(w.name)}</a></h3><p>${e(shortIntro[w.id]||w.intro)}</p></div><div class="card-credit">${credit(m)}</div></article>`;
    }).join('');
    return `${resume}<section class="hero"><div class="hero-copy"><p class="eyebrow light"><span class="sprig" aria-hidden="true"></span>Paseo de invierno · Extremadura</p>
      <h1>${routeTitle(hero)}</h1><p class="hero-lead">De las últimas casas del pueblo a una charca entre encinas. Abre bien los ojos y escucha qué aves salen a tu encuentro.</p>
      <div class="hero-controls"><a class="button gold" href="#preparar/navidad">Preparar el paseo</a><button type="button" class="on-dark" data-action="help">Cómo se juega</button></div>
      <div class="hero-meta">7 o 10 aves <i></i> A tu ritmo</div></div>
      <figure class="hero-photo"><img src="${e(db.cover.src)}" fetchpriority="high" alt="Un petirrojo posa de perfil entre las ramas, con el pecho naranja a la luz."><figcaption><div><i class="little-rule"></i><strong>Petirrojo europeo</strong><span>Burgos</span></div>${credit(db.cover)}</figcaption></figure></section>
      <section class="more"><div class="section-title"><h2>Otros paseos</h2><p>Elige un paisaje para salir a observar.</p></div><div class="card-grid">${cards}</div></section>`;
  }
  function setup(w, choice, db, shared=false) {
    const m=mediaOf(w,db);
    const option=(group,value,title,note,checked)=>`<label class="opt"><input type="radio" name="${group}" value="${e(value)}"${checked?' checked':''}><span><strong>${e(title)}</strong>${note?`<small>${e(note)}</small>`:''}</span></label>`;
    const steps=w.stages.map((s,i)=>`<li><span>${i+1}</span>${e(s.name)}</li>`).join('');
    return `<a class="back" href="#paseos">Volver a paseos</a><section class="setup-grid">
       ${pageTop(shared?'Paseo compartido':`${routeNames[w.id]} · ${w.season}`,w.name,w.intro)}
       <div class="setup-form"><h2>${shared?'Han elegido este paseo para ti':'Prepara tu paseo'}</h2>
       ${shared?`<p>Recorrerás las mismas paradas y verás las mismas opciones que la persona que te envió el enlace.</p><div class="shared-spec"><strong>${choice.n} aves</strong><span>${choice.mode==='visual'?'Solo fotos':'Fotos y voces'}</span></div>`:
        `<fieldset><legend>¿Cuánto quieres caminar?</legend><div class="options">${option('length',7,'7 aves','Paseo breve',choice.n===7)}${option('length',10,'10 aves','Paseo largo',choice.n===10)}</div></fieldset>
         <fieldset><legend>¿Cómo quieres reconocerlas?</legend><div class="options">${option('mode','mixto','Fotos y voces','Con sonido',choice.mode==='mixto')}${option('mode','visual','Solo fotos','En silencio',choice.mode==='visual')}</div></fieldset>`}
       <p class="rules-note">Cada acierto vale <strong>5 puntos</strong>. Con una pista vale <strong>3</strong> y con dos, <strong>1</strong>.</p>
       <button class="button pine wide" data-action="${shared?'start-shared':'start'}" type="button">${shared?'Jugar este paseo':'Empezar el paseo'}</button></div>
       <div class="setup-stages"><h2 class="small-head">Por dónde pasarás</h2><ol class="tramos">${steps}</ol></div>
       <figure class="setup-figure"><div class="setup-img"><img src="${e(m.src)}" alt="" decoding="async"></div><figcaption class="setup-caption">${credit(m)}</figcaption></figure></section>`;
  }
  function displayDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso||'')) return '';
    return new Intl.DateTimeFormat('es-ES',{dateStyle:'long',timeZone:'UTC'}).format(new Date(iso+'T12:00:00Z'));
  }
  function mediaProblem(kind) {
    return `<div class="media-problem" data-media-problem hidden><p role="status"></p><button class="button secondary" type="button" data-action="retry-media">Reintentar ${kind==='audio'?'el audio':'la foto'}</button></div>`;
  }
  function soundOrigin(m, id) {
    const note=id==='gallineta-comun' ? 'Llamada nocturna en vuelo' : 'Grabación de referencia';
    return [note,m.place,displayDate(m.date)].filter(Boolean).map(e).join(' · ');
  }
  function soundPanel(m) {
    const peaks=Array.isArray(m.peaks)?m.peaks:[];
    return `<div class="listen" data-media><p class="eyebrow light">Grabación de campo</p><p class="listen-title">Escucha el ave</p>
      ${peaks.length?`<div class="wave" aria-hidden="true">${peaks.map(x=>`<i style="height:${Math.round(5+64*Math.max(0,Math.min(1,x)))}px"></i>`).join('')}</div>`:''}
      <audio controls playsinline preload="metadata" aria-label="Escuchar la grabación del ave" src="${e(m.src)}"></audio>${mediaProblem('audio')}<button type="button" data-action="visual" class="on-dark alternate">Usar la foto en este encuentro</button></div>`;
  }
  function encounter({s,round,w,db,total}) {
    const b=db.byId.get(round.id), entry=db.media[b.id], a=s.answers[s.index];
    const sound=entry.sounds[round.sound], img=entry.photos[round.photo];
    const listening=s.spec.mode==='mixto' && !!sound && ((round.prompt==='sound') !== s.visual);
    const visibleSound=listening&&!a;
    const hasBonus=b.id==='petirrojo-europeo' && !!entry.sounds.find(x=>x.date==='2025-12-25');
    const activeHints=a?a.hints:s.hints;
    const score=a?points(a.choice===b.id,a.hints):0;
    const cells=Array.from({length:s.spec.n},(_,i)=>`<i class="${i<s.answers.length?'filled':i===s.index?'here':''}"></i>`).join('');
    const choices=round.choices.map((id,i)=>`<button class="answer" data-answer="${e(id)}" type="button"><span>${String.fromCharCode(65+i)}</span>${e(db.byId.get(id).name)}</button>`).join('');
    const clues=b.hints.slice(0,activeHints).map((text,i)=>`<li><strong>Pista ${i+1}</strong> ${e(text)}</li>`).join('');
    const mediaCaption=visibleSound?credit(sound,'Voz',false,false):credit(img,'Foto',false,!!a);
    const description=!a&&db.aspects[b.id]?`<details class="visual-description"><summary>Descripción visual</summary><p>${e(db.aspects[b.id])}</p></details>`:'';
    const swap=!a&&!visibleSound&&sound&&s.spec.mode==='mixto'?'<button type="button" class="sound-swap" data-action="visual">Escuchar el ave</button>':'';
    const showHint=activeHints<2?`<button class="hint" type="button" data-action="hint">Pedir ${activeHints?'la segunda':'una'} pista <span>· ${activeHints?'1 punto':'3 puntos'}</span></button>`:'';
    const extraSound=a&&sound&&s.spec.mode==='mixto'?`<div class="revealed-audio" data-media><span>Su voz en el campo</span><audio controls playsinline preload="none" aria-label="Escuchar a ${e(b.name)}" src="${e(sound.src)}"></audio>${mediaProblem('audio')}${credit(sound,'Voz')}<small>${soundOrigin(sound,b.id)}</small></div>`:'';
    return `<div class="walk-top"><a class="back" href="#paseos">Volver a paseos</a><span>${e(w.name)}</span><strong>${total} ${total===1?'punto':'puntos'}</strong></div>
      <div class="steps" aria-hidden="true">${cells}</div>
      <section class="encounter"><div class="media-col">${visibleSound?soundPanel(sound):`<figure class="bird-photo" data-media><img src="${e(img.src)}" alt="${a?e(b.name):e(db.aspects[b.id]||'Ave del encuentro')}">${mediaProblem('foto')}<button class="enlarge" type="button" data-action="zoom">Ampliar foto</button></figure>`}<div class="under-photo">${mediaCaption}${swap}</div>${visibleSound?'':description}
      <div class="scene"><span class="route-dot" aria-hidden="true"></span><div><strong>Tramo ${round.stage+1} · ${e(w.stages[round.stage].name)}</strong><p>${e(w.stages[round.stage].scene)}</p></div></div></div>
      <div class="quiz-col"><p class="eyebrow">Encuentro ${s.index+1} de ${s.spec.n}</p>${a?
        `<div class="feedback ${score?'right':'miss'}" role="status">${score?`¡La has reconocido! · +${score}`:`Elegiste ${e(db.byId.get(a.choice).name)} · 0 puntos`}</div><h1>${e(b.name)}</h1><p class="scientific">${e(b.scientific)}</p><p class="fieldmark">${e(b.fieldmark)}</p>
         ${hasBonus&&s.spec.walk==='navidad'&&s.spec.mode==='mixto'?`<p class="christmas">La grabación de este petirrojo la hizo Samuel Ramón Álvarez el día de Navidad en Vega de Espinareda, León.</p>`:''}
         <button class="button pine next" data-action="next" type="button">${s.index===s.spec.n-1?'Ver mi paseo':'Siguiente encuentro'}</button>${extraSound}`:
        `<h1>¿Qué ave ${visibleSound?'escuchas':'ves'}?</h1><p class="worth">Puedes ganar ${points(true,activeHints)} ${activeHints===2?'punto':'puntos'}.</p>
         ${clues?`<ol class="clues" aria-live="polite">${clues}</ol>`:''}<div class="answers">${choices}</div>${showHint}`}</div></section>`;
  }
  function results(s,w,rounds,db,total) {
    const hits=rounds.filter((r,i)=>s.answers[i].choice===r.id).length;
    const list=rounds.map((r,i)=>{const b=db.byId.get(r.id),m=db.media[r.id].photos[r.photo],a=s.answers[i],value=points(a.choice===r.id,a.hints);
      return `<li><a href="#ave/${e(r.id)}"><img src="${e(m.src)}" alt="" loading="lazy"><span>${e(b.name)}<small>${e(w.stages[r.stage].name)}</small></span><b>+${value}</b></a>${credit(m)}</li>`;}).join('');
    return `<section class="score-card"><p class="eyebrow light">Paseo terminado</p><h1>${e(w.name)}</h1><div class="score-row"><strong>${total}<small> / ${s.spec.n*5} puntos</small></strong><span>${hits} de ${s.spec.n} aves reconocidas</span></div>
       <div class="hero-controls"><button class="button gold" data-action="share" type="button">Compartir este paseo</button><button type="button" class="on-dark" data-action="again">Otro paseo por aquí</button></div><p>Quien reciba el enlace jugará los mismos encuentros.</p></section>
       <div class="section-title"><h2>Las aves de hoy</h2><a class="quiet-link" href="#cuaderno">Abrir mi cuaderno</a></div><ul class="result-list">${list}</ul>`;
  }
  function book(db, bookState) {
    const seen=Object.keys(bookState.seen).filter(id=>db.byId.has(id));
    const grid=seen.sort((a,b)=>db.byId.get(a).name.localeCompare(db.byId.get(b).name,'es')).map(id=>{const b=db.byId.get(id),img=db.media[id].photos[0];return `<article class="book-card"><a href="#ave/${e(id)}"><img src="${e(img.src)}" alt="" loading="lazy"><span>${e(b.name)}<i>${e(b.scientific)}</i></span></a>${credit(img)}</article>`;}).join('');
    return `${pageTop('Cuaderno de campo','Mis aves','Aquí vuelven las aves que has encontrado. Abre una ficha para fijarte en sus rasgos o escuchar su voz.')}
       <div class="book-count"><strong>${seen.length} <span>de ${db.birds.length} especies</span></strong><span>${Object.keys(bookState.finished).length} ${Object.keys(bookState.finished).length===1?'paseo terminado':'paseos terminados'} en este navegador</span></div>
       ${grid?`<div class="book-grid">${grid}</div>`:`<div class="empty"><p>Tu primera ficha llegará al resolver un encuentro.</p><a class="button pine" href="#paseos">Elegir un paseo</a></div>`}`;
  }
  function birdPage(b,db,bookState) {
    const entry=db.media[b.id], s=bookState.seen[b.id];
    const sounds=entry.sounds.map(m=>`<div class="voice-item" data-media><audio controls playsinline preload="none" aria-label="Escuchar a ${e(b.name)}" src="${e(m.src)}"></audio>${mediaProblem('audio')}${credit(m,'Voz',true)}<p>${soundOrigin(m,b.id)}</p></div>`).join('');
    return `<a class="back" href="#cuaderno">Volver a mi cuaderno</a><article class="bird-sheet"><figure><img src="${e(entry.photos[0].src)}" alt="${e(b.name)}"><figcaption>${credit(entry.photos[0],'Foto',true)}</figcaption></figure>
      <div>${pageTop(b.family,b.name)}<p class="scientific">${e(b.scientific)}</p><h2 class="small-head">Cómo reconocerla</h2><p class="fieldmark">${e(b.fieldmark)}</p>
      ${s?`<p class="worth">La has encontrado ${s.sightings} ${s.sightings===1?'vez':'veces'}.</p>`:''}
      ${sounds?`<h2 class="small-head">Su voz</h2>${sounds}`:''}<a class="quiet-link" href="${e(b.guide)}" target="_blank" rel="noopener">Consultar la guía de la especie</a></div></article>`;
  }
  function credits(db) {
    const item=(m,label)=>`<li>${credit(m,label,true)}${m.soundId?`<small>Sonido ${e(m.soundId)}${m.licenseRecord?` · <a href="${e(m.licenseRecord)}" target="_blank" rel="noopener">Ficha de licencia en GBIF</a>`:""}</small>`:""}${m.observation&&!m.soundId?`<small><a href="${e(m.observation)}.json" target="_blank" rel="noopener">Datos de la observación en iNaturalist</a></small>`:""}${m.place?`<small>${e(m.place)}${displayDate(m.date)?` · ${e(displayDate(m.date))}`:''}</small>`:''}</li>`;
    const rows=[...db.birds].sort((a,b)=>a.name.localeCompare(b.name,'es')).map(b=>`<details class="credit-row"><summary>${e(b.name)}</summary><ul>${db.media[b.id].photos.map(m=>item(m,'Fotografía')).join('')}${db.media[b.id].sounds.map(m=>item(m,'Grabación')).join('')}</ul><a href="${e(b.guide)}" target="_blank" rel="noopener">Fuente de la ficha de campo</a></details>`).join('');
    return `${pageTop('Fuentes y licencias','Créditos','Estas imágenes y voces se deben a personas que salieron al campo y compartieron sus observaciones. Cada crédito enlaza con la pieza original y su licencia.')}
      <section class="credits-intro"><div><h2>Fotografía de portada</h2>${credit(db.cover,'Petirrojo europeo',true)}</div><div><h2>Datos y pistas</h2><p>Pistas originales contrastadas con <a href="https://seo.org/guia-de-aves/" target="_blank" rel="noopener">SEO/BirdLife</a>. La selección regional se apoya en <a href="https://doi.org/10.15468/aomfnb" target="_blank" rel="noopener">eBird, vía GBIF (Cornell Lab of Ornithology)</a>, bajo <a href="https://creativecommons.org/licenses/by/4.0/deed.es" target="_blank" rel="noopener">CC BY 4.0</a>. Las localidades de cada archivo indican dónde se tomó.</p></div></section>
      <h2 class="list-heading">Fotos y grabaciones por especie</h2>${rows}`;
  }

export {e, credit, routeNames, pageTop, home, setup, encounter, results, book, birdPage, credits};
