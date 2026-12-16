// mrl-kit motion.js VERSION 1586c4738929 (vendored from mrlololi-site/site/assets/js/kit/; do not edit here, run tools/sync-mrl-kit.mjs)
// Motion conductor (design system 5.3, Stage 0): one active demo nearest the centre, max 3 rounds
// then rests on end frame (Infinity for ambient marquees), state reset without fade-to-0, no scene
// loops below 800 px (v8.1, Iva 15.12.2026: there each scene plays ONCE when it comes into view, see
// phoneSee), global pause via html[data-motion="paused"] / localStorage «motion-paused».
// Vendored into Webprojekte (tools/sync-mrl-kit.mjs); imports nothing (offline SW precaches only it).
export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 799.98px)');
const phoneStill = (d) => narrow.matches && Number.isFinite(d.rounds);
const all = [];
let io = null;
let near = null;
let lastTurn = null; // rotate: the demo whose round ended last
const SHARE = 1 / 3;
const MIN_REST = 2500;
const FADE = 450;
// One story beat (--t-beat): at most 0.6 s of action, the rest is reading time (design system 5.4).
export const BEAT = 1800;
// Phones: a scene takes its start frame while it is still outside the window, so nothing is seen to
// vanish; it plays once when half of it stands above the lowest fifth of the window (near) and keeps its
// end frame. Peeking in for PEEK ms without playing, it goes back to the end frame. One at a time here
// too (16.12.2026): the next scene waits for its turn, an ambient row holds where it is meanwhile.
const PEEK = 2500;
const restFor = (ms) => Math.min(4000, Math.max(MIN_REST, Math.round(0.6 * ms)));

const store = {
  get: (k) => { try { return sessionStorage.getItem(`demo-paused:${k}`) === '1'; } catch { return false; } },
  set: (k, v) => { try { sessionStorage.setItem(`demo-paused:${k}`, v ? '1' : '0'); } catch { /* not kept */ } },
};

// The global pause, remembered across visits (a convenience: without storage it simply starts off).
export const motion = {
  paused: (() => { try { return localStorage.getItem('motion-paused') === '1'; } catch { return false; } })(),
  set(v) {
    this.paused = v;
    try { localStorage.setItem('motion-paused', v ? '1' : '0'); } catch { /* not kept */ }
    document.documentElement.dataset.motion = v ? 'paused' : 'on';
    document.dispatchEvent(new CustomEvent('motion:change', { detail: v }));
    for (const d of all) { if (d.looping) stop(d, 'end'); else if (v) { clearTimeout(d.timer); d.hooks.finish(); set(d, 'end'); } paint(d); }
    decide();
  },
};
document.documentElement.dataset.motion = motion.paused ? 'paused' : 'on';

// The toggle «Bewegung pausieren» / «Bewegung abspielen» (Stage 6g: in the header and the footer, one
// state; every toggle shows it).
export function initMotionToggle() {
  const toggles = [...document.querySelectorAll('.motion-toggle')];
  const label = () => toggles.forEach((b) => {
    b.setAttribute('aria-pressed', String(motion.paused));
    // Webprojekte: a button without label attributes holds both texts in both languages (CSS shows one).
    if (!b.dataset.pauseLabel) return;
    const text = motion.paused ? b.dataset.playLabel : b.dataset.pauseLabel;
    const span = b.querySelector('.motion-toggle__text');
    if (span) span.textContent = text; else b.textContent = text;
    b.setAttribute('aria-label', text);
  });
  toggles.forEach((b) => { b.hidden = false; b.addEventListener('click', () => motion.set(!motion.paused)); });
  document.addEventListener('motion:change', label);
  label();
}

function observer() {
  if (io) return io;
  io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const d = all.find((x) => x.el === e.target);
      if (!d) continue;
      if (phoneStill(d)) { phoneSee(d, e.isIntersecting); continue; }
      const was = d.enough;
      d.enough = e.isIntersecting && (e.intersectionRatio >= SHARE || e.intersectionRect.height >= SHARE * innerHeight);
      if (!e.isIntersecting && was !== false) d.left = true;
      // Back in the window after it left: the three rounds start again.
      if (d.enough && d.left) { d.left = false; d.round = 0; d.done = false; }
    }
    decide();
  }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) });
  near = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const d = all.find((x) => x.el === e.target);
      if (!d || !phoneStill(d)) continue;
      d.enough = e.isIntersecting && (e.intersectionRatio >= 0.5 || e.intersectionRect.height >= SHARE * innerHeight);
      if (d.enough && d.auto && !d.played && !still(d)) once(d);
      else if (!d.enough && d.phase === 'start' && !d.looping) peek(d);
    }
  }, { rootMargin: '0px 0px -20% 0px', threshold: Array.from({ length: 11 }, (_, i) => i / 10) });
  document.addEventListener('visibilitychange', decide);
  // An entrance ends (kit/enter.js removes data-entering): the loop of that section may start now.
  new MutationObserver(() => decide()).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-entering'] });
  // A text selection inside a demo holds it.
  document.addEventListener('selectionchange', () => { if (all.some((d) => d.looping)) decide(); });
  reduceMotion.addEventListener('change', () => { all.forEach((d) => { if (d.looping) stop(d, 'end'); paint(d); }); decide(); });
  narrow.addEventListener('change', () => { all.forEach((d) => { if (phoneStill(d)) stop(d, 'end'); paint(d); }); decide(); });
  // Nearest to the centre changes while scrolling, also without crossing a threshold.
  let queued = false;
  addEventListener('scroll', () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; decide(); }); }, { passive: true });
  return io;
}

const still = (d) => d.paused || motion.paused || reduceMotion.matches;
function phoneSee(d, inside) {
  const came = inside && d.seen === false;
  d.seen = inside;
  if (!inside) { if (d.phase !== 'end') stop(d, 'end'); return; }
  if (!came || !d.auto || d.played || d.idle === 'end' || still(d)) return;
  stop(d, 'start');
  peek(d);
}
function peek(d) { clearTimeout(d.timer); d.timer = setTimeout(() => stop(d, 'end'), PEEK); }
const ambient = (d) => !Number.isFinite(d.rounds);
const playing = () => all.find((d) => phoneStill(d) && d.looping);
// The scene that played is over: the nearest waiting one, else the ambient row goes on.
function next() {
  if (!narrow.matches || playing()) return;
  const d = all.filter((x) => phoneStill(x) && x.enough && x.auto && !x.played && !still(x)).sort((a, b) => distance(a) - distance(b))[0];
  if (d) once(d);
  if (playing()) return;
  for (const x of all) if (x.phase === 'hold') set(x, 'run');
  decide();
}
// One round on a phone, then the end frame for good (until the visitor taps the picture again).
function once(d) {
  if (d.hooks.held?.()) return;
  if (playing()) { clearTimeout(d.timer); return; } // waits on its start frame, see next
  for (const x of all) if (ambient(x) && x.looping) set(x, 'hold');
  d.played = true;
  d.looping = true;
  const ms = run(d);
  paint(d);
  wait(d, ms, () => { stop(d, 'end'); paint(d); });
}

const set = (d, phase) => { d.phase = phase; d.el.dataset.play = phase; d.hooks.state?.(phase); };
const distance = (d) => { const r = d.el.getBoundingClientRect(); return Math.abs((r.top + r.bottom) / 2 - innerHeight / 2); };

// The default hold (pointer, focus or a selection inside), OR-ed with the caller's own.
function selectionIn(el) {
  const s = document.getSelection?.();
  return Boolean(s && !s.isCollapsed && s.rangeCount && el.contains(s.getRangeAt(0).commonAncestorContainer));
}
const held = (d) => Boolean(d.hooks.held?.()) || (!d.rotate && !d.claimed && (d.inside || d.focus || selectionIn(d.el)));

// stage.claim(el, ms): see the top of this file. Returns release().
let claim = null;
export const stage = {
  claim(el, ms = 0) {
    const mine = { el, until: ms > 0 ? performance.now() + ms : Infinity };
    claim = mine;
    for (const d of all) {
      const owner = d.el === el || d.el.contains(el) || el.contains(d.el);
      d.claimed = owner;
      if (!owner && d.looping) fadeOut(d);
    }
    const release = () => {
      if (claim !== mine) return;
      claim = null;
      for (const d of all) d.claimed = false;
      decide();
    };
    if (ms > 0) setTimeout(release, ms);
    return release;
  },
};
const claimed = () => Boolean(claim) && performance.now() < claim.until;

// A loop silenced by a claim: it settles to its end frame and holds there (never fades to transparent).
function fadeOut(d) {
  d.looping = false;
  clearTimeout(d.timer);
  d.hooks.finish();
  set(d, 'end');
  queueMicrotask(next);
}

// The free demo nearest the centre loops; every other one holds its start frame (its end, when paused).
function decide() {
  const can = (d) => d.auto && d.enough && !d.done && !d.paused && !motion.paused && !document.hidden && !reduceMotion.matches
    && !phoneStill(d) && !d.el.closest('[data-entering]') && (!claimed() || d.claimed);
  const free = all.filter(can);
  const best = turn(free) || free.sort((a, b) => distance(a) - distance(b))[0];
  for (const d of all) {
    if (!d.auto || phoneStill(d)) continue; // phones: phoneSee
    if (d === best) { if (!d.looping && !playing()) { d.looping = true; begin(d); } continue; }
    if (claimed() && !d.claimed) continue; // settled by the claim, it holds its end frame
    if (d.done && !d.looping) continue; // three rounds played: it stays on its end frame
    const rest = still(d) || d.idle === 'end';
    if (d.looping) stop(d, rest ? 'end' : 'start');
    else if (!rest && d.phase !== 'start') { d.hooks.reset(); set(d, 'start'); }
    else if (rest && d.phase !== 'end') { d.hooks.finish(); set(d, 'end'); }
  }
}

// Rotate: the one the visitor points at, else the one playing now, else the next after the last turn.
function turn(free) {
  const row = all.filter((d) => d.rotate);
  if (!row.length) return null;
  const ok = free.filter((d) => d.rotate);
  if (!ok.length) return null;
  const now = ok.find((d) => d.want) || ok.find((d) => d.looping);
  if (now) return now;
  const from = row.indexOf(lastTurn);
  for (let i = 1; i <= row.length; i++) { const d = row[(from + i + row.length) % row.length]; if (ok.includes(d)) return d; }
  return ok[0];
}

// Stage 0 (nothing ever disappears): a new round starts with a state change while every element stays visible.
function begin(d) {
  // Held (the visitor reads in it): no new round; it starts once the hold ends.
  if (held(d)) { d.timer = setTimeout(() => { if (d.looping) begin(d); }, 250); return; }
  cycle(d);
}

// The film starts from its first frame; returns its length in ms.
function run(d) {
  clearTimeout(d.timer);
  d.hooks.reset();
  set(d, 'start');
  void d.el.offsetWidth; // a reflow, so the CSS animations of «run» start again from 0
  set(d, 'run');
  d.el.dispatchEvent(new CustomEvent('demo:run'));
  return d.hooks.play() ?? d.duration;
}

function cycle(d) {
  const ms = run(d);
  // The round runs to its end (only the caller's own held() can stop its clock); the rest
  // after it waits for the default hold too.
  wait(d, ms, () => {
    d.hooks.finish();
    set(d, 'end');
    d.round = (d.round || 0) + 1;
    if (d.round >= d.rounds) { d.looping = false; d.done = true; decide(); return; }
    wait(d, d.rest, () => {
      if (!d.looping) return;
      if (!d.rotate) { cycle(d); return; }
      // Rotate: hand the turn on; this picture stays on its finished frame.
      lastTurn = d;
      d.want = false;
      stop(d, 'end');
      decide();
    }, () => held(d));
  });
}

// Waits ms of time that is not held, then fn. hold: the caller's own held() during a round, the
// default hold as well during the rest between rounds (Stage 7b).
function wait(d, ms, fn, hold = () => Boolean(d.hooks.held?.())) {
  let left = ms;
  let last = performance.now();
  // The time that really passed counts (timers run late; fixed steps would drift a round by 0.3 s).
  const step = () => {
    d.timer = setTimeout(() => {
      const now = performance.now();
      if (!hold()) left -= now - last;
      last = now;
      if (left <= 0) fn(); else step();
    }, Math.max(1, Math.min(left, 250)));
  };
  step();
}

function stop(d, frame) {
  if (d.looping) queueMicrotask(next);
  d.looping = false;
  clearTimeout(d.timer);
  if (frame === 'end') { d.hooks.finish(); set(d, 'end'); } else { d.hooks.reset(); set(d, 'start'); }
}

// The pause button: icon and label follow the state; under reduced motion it steps the frames.
function paint(d) {
  const b = d.button;
  if (!b) return;
  // A single-frame demo (a moving row) has nothing to step: no button there under reduced motion.
  if (reduceMotion.matches && d.frames < 2) b.setAttribute('data-wait', ''); else b.removeAttribute('data-wait');
  const mode = reduceMotion.matches ? 'step' : d.paused || (phoneStill(d) && !d.looping) ? 'play' : 'pause';
  b.dataset.mode = mode;
  b.querySelector('.loopctl__text').textContent = b.dataset[`${mode}Label`];
  if (mode === 'step') b.removeAttribute('aria-pressed'); else b.setAttribute('aria-pressed', String(mode === 'play'));
}

// el: the demo root. hooks: reset() start frame, play() starts it and returns its length in ms,
// finish() end frame, frame(i) for reduced motion (0 = start ... frames - 1 = end), state(phase).
// rest: ms on the end frame before the next round (at least 2.5 s). loadMs: it already plays from CSS
// on load (hero, 404); the loop takes over after that. held(): true while the demo should hold. button: its pause button (or null). manual:
// never autoplays (a card inside a group that loops as a chain). ambient: kept for the callers, no
// longer outside the one-demo rule (Stage 6f).
// tap (Stage 6g): a click or tap on the picture itself (or on the elements tap names) pauses or resumes
// this demo; a small state icon shows on hover and for a moment after the tap (CSS [data-tap]).
// Links, buttons and fields inside keep their own meaning.
// rotate, idle, card (Stage 7a): see the top of this file; card is the element whose hover or focus
// takes the turn (default: the demo itself).
// rounds (Stage 7b): rounds before the loop stops on its end frame (default 3, Infinity for ambient
// rows); rest given or clamp(2500, 0.6 x duration, 4000).
export function demo(el, { reset = () => {}, play = () => {}, finish = () => {}, frame, state, held, frames = 2, duration = 3000, rest, rounds = 3, loadMs = 0, button = null, manual = false, tap = false, key = el?.dataset.demo, rotate = false, idle = 'start', card = el }) {
  if (!el) return null;
  const d = { el, key, hooks: { reset, play, finish, state, held }, button, auto: !manual, phase: 'end', looping: false, enough: false, timer: 0, duration, rest: rest == null ? restFor(duration) : Math.max(MIN_REST, rest), rounds, round: 0, done: false, frames, step: frames - 1, paused: Boolean(key) && store.get(key), rotate, idle, want: false, inside: false, focus: false, claimed: false };
  // The default hold: the pointer or the focus inside (a selection is asked when it matters).
  el.addEventListener('pointerenter', () => { d.inside = true; });
  el.addEventListener('pointerleave', () => { d.inside = false; decide(); });
  el.addEventListener('focusin', () => { d.focus = true; });
  el.addEventListener('focusout', (e) => { if (!el.contains(e.relatedTarget)) { d.focus = false; decide(); } });
  if (rotate && card) {
    const want = () => {
      if (d.want) return;
      d.want = true;
      for (const x of all) if (x !== d && x.rotate && x.looping) stop(x, 'end');
      decide();
    };
    card.addEventListener('pointerenter', want);
    card.addEventListener('focusin', want);
    card.addEventListener('pointerleave', () => { d.want = false; });
    card.addEventListener('focusout', () => { d.want = false; });
  }
  // For the demo's own controls: skip to the end of this round, or start a round now.
  d.skip = () => {
    if (d.phase !== 'run') return;
    clearTimeout(d.timer);
    finish();
    set(d, 'end');
    if (phoneStill(d)) { d.looping = false; paint(d); next(); return; }
    if (d.looping) d.timer = setTimeout(() => { if (d.looping) cycle(d); }, d.rest);
  };
  d.replay = () => {
    d.round = 0;
    d.done = false;
    if (phoneStill(d) && !still(d)) { const p = playing(); if (p) stop(p, 'end'); stop(d, 'end'); d.played = false; if (d.enough) once(d); return; }
    if (still(d)) { finish(); set(d, 'end'); } else if (d.looping) cycle(d); else decide();
  };
  all.push(d);
  const toggle = () => {
    // Phones: the scene has played; a tap plays it once more, a tap while it plays ends it.
    if (phoneStill(d)) { if (d.looping) { stop(d, 'end'); paint(d); } else { d.paused = false; if (key) store.set(key, false); d.replay(); } return; }
    d.paused = !d.paused;
    if (!d.paused) { d.round = 0; d.done = false; } // resumed by the visitor: three rounds again
    if (key) store.set(key, d.paused);
    paint(d);
    if (d.paused) stop(d, 'end');
    decide();
  };
  if (tap && !manual) {
    const targets = typeof tap === 'string' ? [...el.querySelectorAll(tap)] : [el];
    const mark = () => targets.forEach((x) => { x.dataset.tap = d.paused ? 'paused' : 'on'; });
    mark();
    el.addEventListener('click', (e) => {
      const hit = targets.find((x) => x.contains(e.target));
      // Rule 7 (18.11.2026): a click on a mascot is the mascot's reaction, never a pause of the picture
      // (the pause cut CSS animations of that picture off mid-move).
      if (!hit || e.target.closest('a, button, input, select, textarea, summary, label, [role="button"], [data-poke]')) return;
      if (reduceMotion.matches || motion.paused) return;
      toggle();
      if (phoneStill(d)) return;
      mark();
      hit.classList.add('is-flash');
      setTimeout(() => hit.classList.remove('is-flash'), 1200);
    });
  }
  if (button) {
    paint(d);
    button.addEventListener('click', () => {
      if (reduceMotion.matches) {
        d.step = (d.step + 1) % frames;
        if (frame) frame(d.step); else if (d.step === frames - 1) finish(); else reset();
        el.dataset.play = d.step === frames - 1 ? 'end' : 'start';
        return;
      }
      toggle();
    });
  }
  if (reduceMotion.matches || !('IntersectionObserver' in window) || manual) return d;
  if (d.paused || motion.paused || phoneStill(d) || idle === 'end') { finish(); set(d, 'end'); }
  else if (loadMs > 0) {
    // Leave the CSS alone while it plays on load, rest on its end frame, then the loop decides (counts as round 1).
    d.auto = false;
    d.timer = setTimeout(() => {
      if (phoneStill(d)) { d.auto = true; finish(); set(d, 'end'); return; }
      d.round = 1;
      set(d, 'end');
      d.timer = setTimeout(() => { d.auto = true; decide(); }, d.rest);
    }, loadMs);
  } else {
    reset();
    set(d, 'start');
  }
  observer().observe(el);
  near.observe(el);
  return d;
}
