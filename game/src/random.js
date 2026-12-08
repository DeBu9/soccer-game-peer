// A tiny seeded random number generator (mulberry32): the same seed always deals the same
// crowd, the same kickoff jitter and the same AI coin flips, so a staged screenshot scene
// renders identically on every machine.

export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random in [min, max) from a generator made by makeRandom. */
export function range(rand, min, max) {
  return min + rand() * (max - min);
}

/** Pick one element of a non-empty array with the generator. */
export function pick(rand, items) {
  return items[Math.floor(rand() * items.length) % items.length];
}
