import {points, validSpec, validSession} from './engine.mjs';

export const prefix = 'entre-ramas-1:';
export const attemptPrefix = 'attempt:';
export const legacyId = 'anterior';
export const validId = id => typeof id === 'string' && /^(anterior|[0-9a-f]{24})$/.test(id);

export function createStorage(area) {
  const memory = new Map();
  return {
    get(key, fallback = null) {
      if (memory.has(key)) return memory.get(key);
      try { return JSON.parse(area().getItem(prefix + key)) ?? fallback; }
      catch { return fallback; }
    },
    set(key, data) {
      try {
        area().setItem(prefix + key, JSON.stringify(data));
        memory.delete(key);
        return true;
      } catch {
        memory.set(key, data);
        return false;
      }
    },
    keys(start) {
      const keys = new Set([...memory.keys()].filter(k => k.startsWith(start)));
      try {
        const a = area(), full = prefix + start;
        for (let i = 0; i < a.length; i++) {
          const key = a.key(i);
          if (key?.startsWith(full)) keys.add(key.slice(prefix.length));
        }
      } catch {}
      return [...keys];
    }
  };
}

export function createJournal(storage, walks, roundsFor) {
  function load(id) {
    if (!validId(id)) return null;
    const s = storage.get(attemptPrefix + id);
    if (!validSpec(s?.spec, walks) || !validSession(s, walks, roundsFor(s.spec))) return null;
    return s;
  }

  function save(id, s) {
    s.updated = Date.now();
    return storage.set(attemptPrefix + id, s);
  }

  function migrate() {
    if (storage.get(attemptPrefix + legacyId)) return;
    const old = storage.get('session');
    if (!validSpec(old?.spec, walks) || !validSession(old, walks, roundsFor(old.spec))) return;
    save(legacyId, {...old, migratedAnswers: old.answers.length, migratedDone: old.done});
  }

  function list() {
    return storage.keys(attemptPrefix).map(key => {
      const id = key.slice(attemptPrefix.length);
      return {id, game: load(id)};
    }).filter(row => row.game).sort((a,b) => b.game.updated - a.game.updated || a.id.localeCompare(b.id));
  }

  function book() {
    const old = storage.get('book');
    // Keep discoveries from before attempts were saved separately.
    const seen = {...old?.seen}, finished = {...old?.finished};
    for (const {id, game} of list()) {
      if (!game.answers.length) continue;
      const rounds = roundsFor(game.spec);
      const previouslyCounted = id === legacyId ? game.migratedAnswers : 0;
      for (let i = previouslyCounted; i < game.answers.length; i++) {
        const bird = rounds[i].id;
        seen[bird] = {sightings: (Number(seen[bird]?.sightings) || 0) + 1};
      }
      if (game.done && !(id === legacyId && game.migratedDone)) {
        const score = game.answers.reduce((sum,a,i) => sum + points(a.choice === rounds[i].id,a.hints),0);
        finished[id] = {walk: game.spec.walk, score};
      }
    }
    return {seen, finished};
  }

  return {load, save, list, migrate, book};
}
