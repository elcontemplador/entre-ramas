import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync,statSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=new URL('../',import.meta.url);
const read=n=>JSON.parse(readFileSync(new URL('data/'+n+'.json',root)));
const birds=read('birds'), walks=read('walks'), media=read('media'), cover=read('cover'), aspects=read('aspects');
test('Catálogo completo, atribución individual y archivos reales',()=>{
  const ids=new Set(birds.map(b=>b.id));
  assert.equal(ids.size,36);assert.equal(walks.length,4);assert.deepEqual(new Set(Object.keys(media)),ids);
  assert.deepEqual(new Set(Object.keys(aspects)),ids);
  assert.deepEqual(new Set(walks.flatMap(w=>w.stages.flatMap(s=>s.pool))),ids);
  const files=new Set();
  for(const [id,b] of Object.entries(media)){
    assert.ok(b.photos.length>=2,id);assert.ok(b.sounds.length>=1,id);
    for(const s of b.sounds){assert.equal(s.peaks.length,48);assert.ok(s.peaks.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(Number.isFinite(s.duration)&&s.duration>0);assert.ok(s.soundId&&s.licenseRecord.startsWith('https://www.gbif.org/occurrence/'));}
  }
  for(const m of [cover,...Object.values(media).flatMap(b=>b.photos.concat(b.sounds))]){
    assert.ok(m.author && !m.author.includes('&amp;'));assert.ok(m.changes);assert.ok(m.source.startsWith('https://www.inaturalist.org/'));
    const license={'CC0 1.0':'https://creativecommons.org/publicdomain/zero/1.0/','CC BY 4.0':'https://creativecommons.org/licenses/by/4.0/'}[m.license];
    assert.ok(license);assert.equal(m.licenseUrl,license);assert.ok(!files.has(m.src));files.add(m.src);
    assert.ok(statSync(new URL(m.src,root)).size>500);
  }
  assert.equal(readdirSync(new URL('assets/media/',root)).length,files.size-1);
  assert.ok(media['petirrojo-europeo'].sounds.some(m=>m.date==='2025-12-25'));
});
test('Las fichas y los créditos que se publican corresponden al contenido',()=>{
  for(const b of birds){assert.equal(b.hints.length,2);assert.ok(b.fieldmark&&b.scientific);assert.ok(b.guide.startsWith('https://'));assert.ok(b.confusions.every(id=>id!==b.id&&media[id]));}
  execFileSync(process.execPath,['scripts/credits.cjs','--check'],{cwd:fileURLToPath(root)});
});