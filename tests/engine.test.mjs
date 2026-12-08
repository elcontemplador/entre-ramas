import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createStorage,createJournal,prefix} from '../journal.mjs';
import {makeRounds, readChallenge, challengeURL, validSpec, validSession, points} from '../engine.mjs';
const read=n=>JSON.parse(readFileSync(new URL('../data/'+n+'.json',import.meta.url)));
const birds=read('birds'),walks=read('walks'),media=read('media');

test('6.400 paseos con encuentros únicos, ordenados y reproducibles',()=>{
  for(const v of [1,2])for(const w of walks)for(const mode of ['mixto','visual'])for(const n of [7,10])for(let seed=0;seed<200;seed++){
    const s={v,walk:w.id,n,mode,seed,classic:w.id==='navidad'&&seed%3===0};
    const rounds=makeRounds(s,walks,birds,media);
    const copy=readChallenge(new URL(challengeURL(s,'https://example.test/entre-ramas/#resultado')).search,walks);
    assert.deepEqual(copy,s);assert.deepEqual(makeRounds(copy,walks,birds,media),rounds);
    assert.equal(new Set(rounds.map(r=>r.id)).size,n);assert.equal(new Set(rounds.map(r=>r.stage)).size,3);
    rounds.forEach((r,i)=>{
      assert.ok(w.stages[r.stage].pool.includes(r.id));if(i)assert.ok(rounds[i-1].stage<=r.stage);
      assert.equal(new Set(r.choices).size,4);assert.ok(r.choices.includes(r.id));assert.ok(media[r.id].photos[r.photo]);
      if(r.prompt==='sound')assert.ok(media[r.id].sounds[r.sound]);
    });
    if(mode==='visual')assert.ok(rounds.every(r=>r.prompt==='photo'));
    else assert.ok(rounds.some(r=>r.prompt==='sound') && rounds.some(r=>r.prompt==='photo'));
    if(s.classic){assert.deepEqual(rounds.map(r=>r.id),n===7?w.featured:w.extended);assert.equal(rounds.at(-1).id,'grulla-comun');}
  }
});
test('Las pistas y los errores respetan el tanteo',()=>{assert.deepEqual([0,1,2].map(n=>points(true,n)),[5,3,1]);assert.equal(points(false,0),0);assert.equal(points(false,2),0);});
test('Los enlaces dañados y los estados imposibles se rechazan',()=>{
  const s={v:1,walk:'ribera',n:10,mode:'mixto',seed:1234,classic:false};
  for(const bad of [{n:6},{seed:-1},{seed:2**32},{walk:'otro'},{mode:'otra'},{v:3},{classic:true}])assert.equal(validSpec({...s,...bad},walks),false);
  for(const q of ['?p=ribera&n=9','?p=ribera&n=7&s=!&m=mixto&c=0&v=1','?p=otro&n=10&s=1&m=visual&c=0&v=1'])assert.equal(readChallenge(q,walks),null);
  const r=makeRounds(s,walks,birds,media),state={spec:s,index:0,hints:0,visual:false,answers:[],done:false};
  assert.ok(validSession(state,walks,r));assert.equal(validSession({...state,done:true},walks,r),false);
  assert.equal(validSession({...state,answers:[{choice:'desconocida',hints:1}]},walks,r),false);
});
test('Los retos de las dos versiones conservan la selección prevista',()=>{
  const s={v:1,walk:'navidad',n:10,mode:'visual',seed:3,classic:true};
  const old=makeRounds(s,walks,birds,media), current=makeRounds({...s,v:2},walks,birds,media);
  assert.deepEqual(old.map(({photo,...r})=>r),current.map(({photo,...r})=>r));
  assert.equal(media['grulla-comun'].photos[current.at(-1).photo].src,'assets/media/grulla-comun.webp');
  const g=current.find(r=>r.id==='jilguero-europeo');
  assert.equal(media[g.id].photos[g.photo].src,'assets/media/jilguero-europeo-2.webp');
  assert.deepEqual(readChallenge(new URL(challengeURL(s,'https://example.test/')).search,walks),s);
});
test('Migra la partida anterior y guarda dos paseos sin borrar los hallazgos',()=>{
  const values=new Map();
  const area={get length(){return values.size;},key:i=>[...values.keys()][i],getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  const areaProvider=()=>area;
  const rounds=spec=>makeRounds(spec,walks,birds,media);
  const old={spec:{v:1,walk:'navidad',n:7,mode:'mixto',seed:7,classic:true},index:0,hints:0,visual:false,answers:[],done:false};
  const first=rounds(old.spec)[0].id;
  old.answers.push({choice:first,hints:0});
  values.set(prefix+'session',JSON.stringify(old));
  values.set(prefix+'book',JSON.stringify({seen:{[first]:{sightings:1}},finished:{}}));
  const two={...old,spec:{...old.spec,walk:'ribera',classic:false,v:2},answers:[]};
  const id='1234567890abcdefabcdef12';
  const a=createJournal(createStorage(areaProvider),walks,rounds),b=createJournal(createStorage(areaProvider),walks,rounds);
  a.migrate();b.save(id,two);
  assert.equal(a.load('anterior').answers.length,1);assert.equal(a.load(id).spec.walk,'ribera');
  assert.equal(a.book().seen[first].sightings,1);
  const next=rounds(old.spec)[1].id;
  const resumed=a.load('anterior');resumed.answers.push({choice:next,hints:1});resumed.index=1;a.save('anterior',resumed);
  assert.equal(b.load(id).answers.length,0);assert.equal(b.load('anterior').answers.length,2);
  assert.equal(b.book().seen[next].sightings,1);
});