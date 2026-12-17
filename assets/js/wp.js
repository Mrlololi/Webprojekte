// Stage 7a (11.11.2026): the motion rules and the mascots of mrlololi.com on every Webprojekte page.
// Built on the vendored mascot kit (assets/js/mrl-kit/, same files as on the main site):
// - one «Bewegung pausieren» in the footer: html[data-motion="paused"] and localStorage «motion-paused»,
//   the same key as on mrlololi.com (one origin, so a pause there holds here and back);
// - the hub previews are short films (Iva 17.12.2026), played like the ones on mrlololi.com;
// - the 404 search loops calmly through the same conductor (rests, stops when paused or away);
// - every mascot group is one button: a hop with its signature move and a short line.
// Without JS nothing moves and the mascots are pictures; reduced motion: finished frames, no hops.
import { demo, initMotionToggle } from './mrl-kit/motion.js';
import { initPoke, setLines } from './mrl-kit/mascot-react.js';

const root = document.documentElement;

// Accessible names for mascot groups (R7: mascots stay silent; old speech lines archived under _altLines).
const LINES = {
  de: {
    one: '{name} winkt', many: '{names} winken', and: 'und',
    _altLines: {
      logik: ['Erst denken, dann bauen.', 'Ich prüfe das kurz.', 'Klingt logisch, oder?'],
      loesung: ['Das kriegen wir hin.', 'Schraube fest, läuft.', 'Einmal testen, bitte.'],
      live: ['Hallo!', 'Alles läuft.', 'Schön, dass Sie da sind.'],
      footer: ['Danke fürs Vorbeischauen!', 'Viel Spaß beim Ausprobieren!', 'Bis bald!'],
      lost: ['Gefunden!', 'Da ist das Blatt!'],
    },
  },
  en: {
    one: '{name} waves', many: '{names} wave', and: 'and',
    _altLines: {
      logik: ['Think first, then build.', 'Let me check that.', 'Sounds logical, right?'],
      loesung: ['We can fix that.', 'Bolt tight, it runs.', 'One more test, please.'],
      live: ['Hello!', 'All running.', 'Nice to see you.'],
      footer: ['Thanks for stopping by!', 'Have fun trying things!', 'See you soon!'],
      lost: ['Found it!', 'There is the page!'],
    },
  },
};
const lang = () => (/^de\b/i.test(root.lang) ? 'de' : 'en');

initMotionToggle();
initPoke({ lines: LINES[lang()], groups: '.footer-mascots, .nf__scene' });
// GeoAPP and Language Starter switch their language without a reload: the lines and names follow.
new MutationObserver(() => setLines(LINES[lang()])).observe(root, { attributes: true, attributeFilter: ['lang'] });

/* ---------- Hub: the three previews play in view, then rest ---------- */
const pv = (key) => document.querySelector(`.pv[data-pv="${key}"]`);
if (pv('ki')) {
  // Only here: the two apps keep their offline list without it.
  import('./mrl-kit/film.js').then(({ films, strip }) => {
    const ki = strip(pv('ki'), 3000), lang = strip(pv('lang'), 2800), geo = strip(pv('geo'), 2800);
    films(ki.el, [ki], { rotate: true, rest: 4000, card: '.project' });
    films(lang.el, [lang, geo], { rotate: true, idle: 'end', rest: 4000, wide: 736, step: 1200, card: '.project' });
  });
}

/* ---------- 404: Logik searches with the magnifier; a click and Live finds the page ---------- */
const nf = document.querySelector('.nf__scene');
if (nf) {
  demo(nf, { duration: 3000, rest: 3000 });
  nf.addEventListener('click', () => found(nf));
  nf.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') found(nf); });
}
function found(scene) {
  if (scene.classList.contains('is-found')) return;
  scene.classList.add('is-found');
  scene.dataset.say = 'lost';
  const live = scene.querySelector('svg.mascot[data-mascot="2"]');
  if (live) live.dataset.base = 'joy';
}

/* ---------- The project pages ---------- */
// GeoAPP's «30 = ოც + და + ათი» plays once on entry; paused it does not start, and a pause while it
// plays shows its finished frame (geoapp/js/app.js listens for «motion:change»). No other loops there.

/* ---------- Links to the apps carry the language of this page ---------- */
// href is the German link; on an English page the English one (data-href-en). The hub does this in
// landing.js too; here it covers the 404 page and the header links on the project pages.
if (/^en\b/i.test(root.lang)) document.querySelectorAll('a[data-href-en]').forEach((a) => a.setAttribute('href', a.dataset.hrefEn));
