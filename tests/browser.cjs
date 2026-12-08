
  const {chromium,webkit,firefox}=require('playwright');
  const assert=require('node:assert/strict');
  const http=require('node:http'),path=require('node:path');
  const fs=require('node:fs/promises');
  const {pathToFileURL}=require('node:url');
  const root=path.resolve(__dirname,'..'),shots=path.join(root,'test-results');
  const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.webp':'image/webp','.png':'image/png','.mp3':'audio/mpeg','.css':'text/css'};
  async function local(){
    const prefix='/entre-ramas/';
    const server=http.createServer(async(req,res)=>{
      try{
        const url=new URL(req.url,'http://localhost');
        if(!url.pathname.startsWith(prefix)){res.writeHead(404).end();return;}
        const rel=decodeURIComponent(url.pathname.slice(prefix.length))||'index.html';
        const filename=path.resolve(root,rel);if(!filename.startsWith(root+path.sep)){res.writeHead(403).end();return;}
        const file=await fs.readFile(filename),type=mime[path.extname(filename)]||'application/octet-stream';
        const r=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
        if(r){const start=+r[1],end=r[2]?Math.min(+r[2],file.length-1):file.length-1;
          res.writeHead(206,{'Content-Type':type,'Accept-Ranges':'bytes','Content-Range':`bytes ${start}-${end}/${file.length}`,'Content-Length':end-start+1});res.end(file.subarray(start,end+1));}
        else{res.writeHead(200,{'Content-Type':type,'Content-Length':file.length});res.end(file);}
      }catch{res.writeHead(404).end();}
    });await new Promise(r=>server.listen(0,'127.0.0.1',r));
    return {url:`http://127.0.0.1:${server.address().port}${prefix}`,server};
  }
  async function widths(page,label){
    const value=await page.evaluate(()=>({page:document.documentElement.scrollWidth,client:innerWidth}));
    assert.ok(value.page<=value.client+1,`${label} horizontal ${JSON.stringify(value)}`);
  }
  async function launch(){
    const hosted=process.env.ENTRE_RAMAS_URL;
    const host=hosted?{url:hosted}:await local();
    const base=host.url;
    const read=n=>fs.readFile(path.join(root,'data',n+'.json'),'utf8').then(JSON.parse);
    const [birds,walks,media,eng]=await Promise.all([read('birds'),read('walks'),read('media'),import(pathToFileURL(path.join(root,'engine.mjs')).href)]);
    await fs.mkdir(shots,{recursive:true});
    const tally={engines:[],games:0,rounds:0,sounds:0,offline:false};
    try {
      const names=(process.env.ENTRE_BROWSERS||'chromium,webkit').split(',');
      for(const name of names){
        const browser=await ({chromium,webkit,firefox})[name].launch({headless:true});
        try {
          const ctx=await browser.newContext({viewport:{width:1366,height:850},locale:'es-ES',reducedMotion:'reduce'});
          const errors=[];
          const page=await ctx.newPage();page.setDefaultTimeout(18000);
          page.on('pageerror',err=>errors.push(err.message));
          await page.goto(base);await page.locator('.hero-photo img').waitFor();
          await page.evaluate(async()=>{await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));});
          await widths(page,name+' escritorio');await page.screenshot({path:path.join(shots,'inicio-'+name+'-escritorio.jpg'),quality:80});
          await page.getByRole('button',{name:'La dedicatoria'}).click();await page.getByRole('heading',{name:'Para mi prima',exact:true}).waitFor();await page.keyboard.press('Escape');
          const mobile=name==='chromium'?360:390;await page.setViewportSize({width:mobile,height:800});
          await page.evaluate(()=>window.scrollTo(0,0));await widths(page,name+' móvil');await page.screenshot({path:path.join(shots,'inicio-'+name+'-movil.jpg'),quality:82});
          await page.getByRole('link',{name:'Preparar el paseo',exact:true}).click();
          await page.locator('.setup-form').waitFor();await widths(page,'preparar');
          await page.screenshot({path:path.join(shots,'preparar-'+name+'.jpg'),quality:80});
          await page.getByRole('button',{name:'Empezar el paseo'}).click();await page.locator('.answers').waitFor();await widths(page,'encuentro');
          await page.screenshot({path:path.join(shots,'encuentro-'+name+'.jpg'),quality:82});
          await page.locator('.bird-photo img').evaluate(img=>img.decode());await page.getByRole('button',{name:'Ampliar foto'}).click();await page.locator('.zoomed').waitFor();await page.getByRole('button',{name:'Cerrar',exact:true}).click();
          const before=page.url();
          await page.evaluate(()=>{document.querySelector('.skip').focus();});await page.keyboard.press('Enter');assert.equal(page.url(),before);
          let session=await page.evaluate(()=>JSON.parse(localStorage.getItem('entre-ramas-1:attempt:'+location.hash.split('/')[1])));
          assert.equal(session.spec.n,7);
          const events=eng.makeRounds(session.spec,walks,birds,media);
          const played=[];
          let expected=0;
          async function playRounds(){
            for(let i=0;i<events.length;i++){
              const round=events[i];await page.locator('.answers').waitFor();const opts=await page.locator('[data-answer]').evaluateAll(els=>els.map(e=>e.dataset.answer));
              assert.deepEqual(opts,round.choices);played.push(opts);
              if(round.prompt==='sound'){
                const audio=page.locator('.listen audio');
                await audio.evaluate(async node=>{await node.play();});await page.waitForFunction(()=>{const a=document.querySelector('.listen audio');return a&&a.currentTime>0;});tally.sounds++;
                if(i===2){await page.getByRole('button',{name:'Usar la foto en este encuentro'}).click();await page.locator('.bird-photo').waitFor();}
              }
              const hints=i===1?2:i===3?1:0;
              for(let j=0;j<hints;j++)await page.locator('[data-action=hint]').click();
              if(i===1){await page.reload({waitUntil:'domcontentloaded'});await page.locator('.answers').waitFor();assert.equal(await page.locator('.clues li').count(),2);}
              const id=i===4?round.choices.find(x=>x!==round.id):round.id;
              await page.locator(`[data-answer="${id}"]`).click();await page.locator('.feedback').waitFor();
              expected+=eng.points(id===round.id,hints);
              await page.locator('[data-action=next]').click();tally.rounds++;
            }
          }
          await playRounds();await page.locator('.score-card').waitFor();
          const score=await page.locator('.score-row strong').innerText();assert.ok(score.startsWith(String(expected)));
          await page.evaluate(()=>Object.defineProperty(navigator,'share',{configurable:true,value:undefined}));
          await page.getByRole('button',{name:'Compartir este paseo'}).click();
          const url=await page.locator('#share-url').inputValue();assert.deepEqual(eng.readChallenge(new URL(url).search,walks),session.spec);
          const other=await browser.newContext({viewport:{width:390,height:844},locale:'es-ES'}),friend=await other.newPage();
          await friend.goto(url);await friend.getByRole('button',{name:'Jugar este paseo'}).click();await friend.locator('.answers').waitFor();
          for(let i=0;i<events.length;i++){
            const opts=await friend.locator('[data-answer]').evaluateAll(els=>els.map(e=>e.dataset.answer));assert.deepEqual(opts,played[i]);
            await friend.locator(`[data-answer="${events[i].id}"]`).click();await friend.locator('[data-action=next]').click();tally.rounds++;
          }
          await friend.locator('.score-card').waitFor();assert.ok((await friend.locator('.score-row strong').innerText()).startsWith('35'));tally.games+=2;
          await other.close();await page.getByRole('button',{name:'Cerrar',exact:true}).click();
          await page.getByRole('link',{name:'Mi cuaderno',exact:true}).click();await page.locator('.book-card').first().waitFor();assert.equal(await page.locator('.book-card').count(),7);
          await page.locator('.book-card>a').first().click();await page.locator('.bird-sheet').waitFor();
          await page.getByRole('link',{name:'Créditos',exact:true}).click();await page.locator('.credit-row').first().waitFor();assert.equal(await page.locator('.credit-row').count(),36);
          await page.locator('.credit-row summary').first().click();assert.ok(await page.locator('.credit-row[open] [href*="creativecommons.org"]').count()>=2);
          if(name==='chromium'){
            const regression=await browser.newContext({viewport:{width:320,height:568},serviceWorkers:'block'}), left=await regression.newPage(), right=await regression.newPage();
            await Promise.all([left.goto(base+'#preparar/navidad'),right.goto(base+'#preparar/ribera')]);
            await left.getByRole('link',{name:'Volver a paseos'}).focus();
            await left.keyboard.press('Tab');
            assert.equal(await left.evaluate(()=>document.activeElement.name),'length');
            const photos='**/assets/media/*.webp';
            const breakPhoto=route=>route.abort();
            await left.route(photos,breakPhoto);
            await left.getByRole('button',{name:'Empezar el paseo'}).click();
            await left.getByRole('button',{name:'Reintentar la foto'}).waitFor();
            assert.ok(await left.locator('.visual-description[open]').count());
            await left.unroute(photos,breakPhoto);
            await left.getByRole('button',{name:'Reintentar la foto'}).click();
            await left.getByRole('button',{name:'Ampliar foto'}).waitFor();
            const leftURL=left.url();
            await left.locator('[data-answer]').first().click();await left.locator('[data-action=next]').click();
            await right.getByRole('button',{name:'Empezar el paseo'}).click();await right.locator('.answers').waitFor();
            assert.notEqual(leftURL,right.url());
            await left.reload({waitUntil:'domcontentloaded'});await left.locator('.answers').waitFor();
            assert.match(await left.locator('.walk-top').innerText(),/Navidad entre encinas/);
            assert.equal(await left.locator('.quiz-col .eyebrow').textContent(),'Encuentro 2 de 7');
            assert.equal(await left.locator('.steps').getAttribute('aria-hidden'),'true');
            await left.getByRole('link',{name:'Volver a paseos'}).click();
            await left.locator('.saved-walks li').last().waitFor();
            assert.equal(await left.locator('.saved-walks li').count(),2);
            const audioFailure='**/assets/media/*.mp3';
            const badAudio=route=>route.abort();
            const voice=await regression.newPage();
            const vspec={v:2,walk:'navidad',n:7,mode:'mixto',seed:1234,classic:true};
            await voice.route(audioFailure,badAudio);await voice.goto(eng.challengeURL(vspec,base));
            await voice.getByRole('button',{name:'Jugar este paseo'}).click();
            await voice.locator('.sound-swap').click();await voice.getByRole('button',{name:'Reintentar el audio'}).waitFor();
            await voice.unroute(audioFailure,badAudio);await voice.getByRole('button',{name:'Reintentar el audio'}).click();
            await voice.locator('.listen audio').waitFor();
            await voice.locator('.listen audio').evaluate(a=>a.play());
            await voice.waitForFunction(()=>document.querySelector('.listen audio')?.currentTime>0);
            await voice.locator('[data-answer]').first().click();
            assert.match(await voice.locator('.revealed-audio small').innerText(),/Grabación de referencia/);
            await regression.close();            await page.setViewportSize({width:320,height:680});await widths(page,'320 créditos');await page.getByRole('link',{name:'Mi cuaderno',exact:true}).click();await widths(page,'320 cuaderno');
            await page.locator('[data-save-offline]').click();await page.waitForFunction(()=>document.querySelector('[data-offline] p')?.textContent.includes('Ya puedes'),{},{timeout:120000});
            await ctx.setOffline(true);await page.reload({waitUntil:'domcontentloaded'});await page.locator('.book-card').first().waitFor();
            const offlineSpec={v:1,walk:'ribera',n:10,mode:'mixto',seed:29638,classic:false};
            await page.goto(eng.challengeURL(offlineSpec,base));await page.getByRole('button',{name:'Jugar este paseo'}).click();await page.locator('.answers').waitFor();
            const offRounds=eng.makeRounds(offlineSpec,walks,birds,media);let voices=0;
            for(const r of offRounds){
              if(r.prompt==='sound'){await page.locator('.listen audio').evaluate(a=>a.play());await page.waitForFunction(()=>document.querySelector('.listen audio')?.currentTime>0);voices++;}else await page.locator('.bird-photo img').evaluate(i=>i.decode());
              await page.locator(`[data-answer="${r.id}"]`).click();await page.locator('[data-action=next]').click();tally.rounds++;
            }
            assert.ok(voices>0);await page.locator('.score-card').waitFor();tally.games++;tally.offline=true;
            await ctx.setOffline(false);
          }
          assert.deepEqual(errors,[]);await ctx.close();tally.engines.push(name);
        }finally{await browser.close();}
      }
      console.log(JSON.stringify(tally));
    }finally{if(host.server){host.server.closeAllConnections();host.server.close();}}
  }
  launch().catch(err=>{console.error(err);process.exitCode=1;});
