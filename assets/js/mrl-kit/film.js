// mrl-kit film.js VERSION bf51c0259852 (vendored from mrlololi-site/site/assets/js/kit/; do not edit here, run tools/sync-mrl-kit.mjs)
// Short films (v9.2, Iva 17.12.2026: «calm, but alive»). The markup is the finished picture. data-film="start" is
// its first frame, "run" plays it (CSS transitions, one delay per part: --at), "end" rests on the finished picture.
// The conductor (motion.js) decides when: in view, one at a time, three rounds, never with reduced motion or
// «Bewegung pausieren». From the second round on the picture eases back to its first frame before it plays again.
// Shared by mrlololi.com and Webprojekte (vendored).
import { demo, reduceMotion, motion } from './motion.js';

const BACK = 600;

// One picture. ms: its length. cues: [[ms, fn], ...] on the way; first / last: called with the start and the end frame.
export function strip(el, ms, { cues = [], first, last } = {}) {
  let timers = [];
  let left = -BACK; // when the picture left its finished frame: it needs BACK ms to ease to the first one
  const at = (t, fn) => timers.push(setTimeout(fn, t));
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  const set = (phase) => { el.dataset.film = phase; };
  const reset = () => { clear(); if (el.dataset.film !== 'start') left = performance.now(); set('start'); first?.(); };
  const finish = () => { clear(); set('end'); last?.(); };
  const play = () => {
    reset();
    const wait = Math.max(60, BACK - (performance.now() - left));
    at(wait, () => set('run'));
    for (const [t, fn] of cues) at(wait + t, fn);
    at(wait + ms, finish);
    return wait + ms;
  };
  return { el, ms: ms + BACK, reset, finish, play };
}

// Several pictures side by side play as one wave (step ms apart); where they stand one below the other (narrower than
// wide px) each plays on its own. There they take turns, and the waiting ones show their
// finished picture (nothing stands empty); rotate, idle: the same for several films() calls in one view. card: the element that plays its picture again when the pointer comes in.
export function films(root, strips, { wide = 1100, step = 900, rest = 6000, card, rotate = false, idle = 'start' } = {}) {
  if (!root || !strips.length) return;
  const alone = !matchMedia(`(min-width: ${wide}px)`).matches;
  const phone = matchMedia('(max-width: 799.98px)').matches; // there each picture plays once, when it comes in (motion.js)
  if (phone) idle = 'start';
  const hold = (hooks, el, i = 0) => {
    // Once played, a picture rests on its finished frame, also while another one has the turn.
    const d = demo(el, { ...hooks, rest, rotate: rotate || alone, idle: (i && !phone) || idle === 'end' ? 'end' : 'start', card: null, state: (p) => { if (p === 'run' && d) d.idle = 'end'; } });
    return d;
  };
  let timers = [];
  let seen = false;
  const row = alone ? null : hold({
    reset: () => { timers.forEach(clearTimeout); if (!seen) strips.forEach((s) => s.reset()); },
    finish: () => { timers.forEach(clearTimeout); strips.forEach((s) => s.finish()); },
    play: () => {
      seen = true;
      timers = strips.map((s, i) => setTimeout(s.play, i * step));
      return (strips.length - 1) * step + Math.max(...strips.map((s) => s.ms));
    },
  }, root);
  if (alone) strips.forEach((s, i) => hold(s, s.el, i));
  if (card && matchMedia('(hover: hover)').matches) {
    for (const s of strips) {
      s.el.closest(card)?.addEventListener('pointerenter', () => {
        if (reduceMotion.matches || motion.paused || s.el.dataset.film !== 'end' || row?.phase === 'run') return;
        s.play();
      });
    }
  }
}
