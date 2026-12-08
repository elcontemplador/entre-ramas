export const VERSION = 2;
const supportedVersions = [1, VERSION];
const winterPhotos = {
  'gorrion-comun':'gorrion-comun-2', 'urraca-comun':'urraca-comun-2',
  'jilguero-europeo':'jilguero-europeo-2', 'petirrojo-europeo':'petirrojo-europeo',
  'carbonero-comun':'carbonero-comun-3', 'herrerillo-comun':'herrerillo-comun-2',
  'lavandera-blanca':'lavandera-blanca', 'anade-azulon':'anade-azulon-2',
  'garza-real':'garza-real-2', 'grulla-comun':'grulla-comun',
};
export const modes = ['mixto', 'visual'];

export function shuffle(items, random) {
  const values = [...items];
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

function generator(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), state | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function validSpec(spec, walks) {
  return !!spec && supportedVersions.includes(spec.v) && walks.some(w => w.id === spec.walk)
    && [7, 10].includes(spec.n) && modes.includes(spec.mode)
    && Number.isInteger(spec.seed) && spec.seed >= 0 && spec.seed <= 0xffffffff
    && typeof spec.classic === 'boolean' && (!spec.classic || spec.walk === 'navidad');
}

export function readChallenge(search, walks) {
  const p = new URLSearchParams(search);
  if (!p.has('p')) return null;
  if (!supportedVersions.some(v => p.get('v') === String(v)) || !/^[0-9a-z]{1,7}$/.test(p.get('s') || '')
      || !['7', '10'].includes(p.get('n')) || !['0','1'].includes(p.get('c'))) return null;
  const spec = {v:Number(p.get('v')), walk:p.get('p'), n:Number(p.get('n')), mode:p.get('m'),
    classic:p.get('c') === '1', seed:parseInt(p.get('s'), 36)};
  return validSpec(spec, walks) ? spec : null;
}

export function challengeURL(spec, base) {
  const url = new URL(base);
  url.hash = '';
  url.search = new URLSearchParams({v:String(spec.v), p:spec.walk, n:String(spec.n),
    s:spec.seed.toString(36), m:spec.mode, c:spec.classic ? '1' : '0'}).toString();
  return url.href;
}

export function gameKey(s) {
  return [s.v, s.walk, s.n, s.mode, s.seed, Number(s.classic)].join('.');
}

function drawStages(walk, n, random) {
  const groups = walk.stages.map(stage => shuffle([...new Set(stage.pool)], random));
  const ideal = n === 7 ? [2,3,2] : [3,4,3];
  const sizes = [];
  for (let a = 1; a < n - 1; a++) {
    for (let b = 1; b < n - a; b++) {
      const row = [a,b,n-a-b];
      if (row.every((size,i) => size <= groups[i].length)) sizes.push(row);
    }
  }
  const penalty = row => row.reduce((sum,size,i) => sum + (size-ideal[i])**2, 0);
  sizes.sort((a,b) => penalty(a)-penalty(b));
  for (const quotas of sizes) {
    const used = new Set(), result = [];
    function fill(stage, start, count) {
      if (stage === groups.length) return true;
      if (count === quotas[stage]) return fill(stage+1, 0, 0);
      const group = groups[stage];
      for (let i=start; i<=group.length-(quotas[stage]-count); i++) {
        const id=group[i];
        if (used.has(id)) continue;
        used.add(id);
        result.push({id, stage});
        if (fill(stage, i+1, count+1)) return true;
        result.pop();
        used.delete(id);
      }
      return false;
    }
    if (fill(0,0,0)) return result;
  }
  throw Error('Este paseo necesita más especies en sus tramos.');
}

export function makeRounds(spec, walks, birds, media) {
  if (!validSpec(spec, walks)) throw Error('Enlace de paseo incorrecto.');
  const walk = walks.find(w => w.id === spec.walk);
  const byId = new Map(birds.map(b => [b.id,b]));
  const random = generator(spec.seed);
  const featured = spec.classic ? (spec.n === 7 ? walk.featured : walk.extended) : null;
  let stage = 0;
  const route = featured && featured.length === spec.n ? featured.map(id => {
    const i = walk.stages.findIndex((s,k) => k >= stage && s.pool.includes(id));
    if (i !== -1) stage = i;
    return {id,stage};
  }) : drawStages(walk, spec.n, random);
  const local = [...new Set(walk.stages.flatMap(s=>s.pool))];
  const voiced = route.filter((r,i) => i>0 && media[r.id]?.sounds?.length);
  const selected = new Set();
  if (spec.mode === 'mixto') {
    if (spec.classic) for (const id of ['petirrojo-europeo','grulla-comun']) {
      if (voiced.some(b=>b.id===id)) selected.add(id);
    }
    for (const r of shuffle(voiced,random)) {
      if (selected.size >= Math.floor(spec.n*0.43)) break;
      selected.add(r.id);
    }
  }
  return route.map(({id, stage}) => {
    const bird=byId.get(id);
    const alternatives=[];
    const add=(arr,limit) => {
      for (const key of arr) {
        if (alternatives.length>=limit) break;
        if (key!==id && byId.has(key) && !alternatives.includes(key)) alternatives.push(key);
      }
    };
    add(shuffle(bird.confusions || [],random),2);
    add(shuffle(local,random),3);
    add(shuffle([...byId.keys()],random),3);
    const {photos, sounds}=media[id];
    const choices=shuffle([id,...alternatives],random);
    const drawnPhoto=Math.floor(random()*photos.length);
    const preferred=spec.v>=2&&spec.classic
      ? photos.findIndex(m=>m.src==='assets/media/'+winterPhotos[id]+'.webp') : -1;
    return {id, stage, prompt:selected.has(id)?'sound':'photo', choices,
      photo:preferred>=0 ? preferred : drawnPhoto, sound:sounds.length ? Math.floor(random()*sounds.length) : 0};
  });
}

export function points(correct, hints) {
  return correct ? [5,3,1][Math.min(2,Math.max(0,hints))] : 0;
}

export function validSession(s, walks, rounds) {
  if (!s || !validSpec(s.spec,walks) || !Array.isArray(s.answers)
      || s.answers.length>s.spec.n || !Number.isInteger(s.index) || s.index<0 || s.index>=s.spec.n
      || !Number.isInteger(s.hints) || s.hints<0 || s.hints>2 || typeof s.visual!=='boolean'
      || typeof s.done!=='boolean') return false;
  if (!(s.answers.length===s.index || s.answers.length===s.index+1)) return false;
  if (s.done && s.answers.length!==s.spec.n) return false;
  return s.answers.every((a,i)=>a && rounds[i].choices.includes(a.choice)
    && Number.isInteger(a.hints) && a.hints>=0 && a.hints<=2);
}
