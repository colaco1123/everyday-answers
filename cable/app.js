import { $, h, store } from '../shared/ui.js';
import { analyse, speed, watts, problem, caution } from './engine.js';

const data = { tests: [], running: null, wh: null, ...(store('cable') || {}) };
const status = $('#status');
const save = () => { if (!store('cable', data)) status.textContent = 'This browser would not save it, so results will be gone when you close the page.'; };
const pct = () => (battery ? Math.round(battery.level * 100) : null);
let battery = null, lock = null, demo = false;

// ---- battery ---------------------------------------------------------------
try { battery = await navigator.getBattery?.() ?? null; } catch { battery = null; }
if (battery && battery.charging && battery.level === 1 && battery.chargingTime === 0) battery = null; // desktops report a full, fake battery
if (battery) {
  $('#from-field').hidden = true; $('#from').required = false;
  $('#mode').textContent = 'This browser can read the battery, so the test runs by itself. Keep this page open with the screen on.';
  battery.addEventListener('levelchange', () => {
    const r = data.running;
    if (r) { r.ticks.push([(Date.now() - r.at) / 60000, pct()]); save(); }
    tick();
  });
  battery.addEventListener('chargingchange', tick);
} else $('#mode').textContent = 'You can lock the phone while it charges. Come back in about 10 minutes and type the new percentage.';

async function stayAwake(on) {
  try {
    if (on && battery && document.visibilityState === 'visible') lock ??= await navigator.wakeLock?.request('screen');
    else if (!on) { await lock?.release(); lock = null; }
  } catch { /* the screen may sleep, the timer still works */ }
}
document.addEventListener('visibilitychange', () => { lock = null; if (data.running) { stayAwake(true); tick(); } });

// ---- running a test -----------------------------------------------------------
$('#setup').addEventListener('submit', (e) => {
  e.preventDefault();
  const cable = $('#cable').value.trim(), charger = $('#charger').value.trim(), from = battery ? pct() : $('#from').valueAsNumber;
  if (!cable || !charger || !(from >= 0)) return;
  if (battery && !battery.charging) { status.textContent = 'The phone says it is not charging. Plug it in first.'; return; }
  if (from >= 78) { status.textContent = 'The battery is too full. Phones slow down near 80%, so use it down to 70% first.'; return; }
  status.textContent = '';
  data.running = { cable, charger, from, at: Date.now(), ticks: [] };
  save(); stayAwake(true); render();
});
$('#running').addEventListener('submit', (e) => {
  e.preventDefault();
  const r = data.running, to = battery ? pct() : $('#to').valueAsNumber;
  if (!Number.isFinite(to)) { status.textContent = 'Type the battery percentage it shows now.'; $('#to').focus(); return; }
  const test = { cable: r.cable, charger: r.charger, from: r.from, to, minutes: (Date.now() - r.at) / 60000, ticks: r.ticks, date: new Date().toISOString() };
  const wrong = problem(test);
  if (wrong) { status.textContent = wrong; return; }
  data.tests.push(test); data.running = null; $('#to').value = ''; $('#from').value = to;
  status.textContent = 'Saved.'; save(); stayAwake(false); render();
});
$('#cancel').addEventListener('click', () => { data.running = null; status.textContent = ''; save(); stayAwake(false); render(); });

function tick() {
  const r = data.running; if (!r) return;
  const sec = Math.max(0, Math.floor((Date.now() - r.at) / 1000));
  $('#time').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  const steps = r.ticks.length;
  const text = battery ? (!battery.charging ? 'Charging has stopped. Check the plug.' : `From ${r.from}% to ${pct()}%. ` + (steps >= 5 ? 'That is plenty, you can finish now.' : steps >= 3 ? 'Good enough to finish. A few more minutes makes it more exact.' : 'Keep going.'))
    : `Started at ${r.from}%. ` + (sec > 600 ? 'You can finish now.' : 'Aim for about 10 minutes.');
  if ($('#progress').textContent !== text) $('#progress').textContent = text;
}
setInterval(tick, 1000);

// ---- results --------------------------------------------------------------------
const pace = (p) => `${p.toFixed(p < 1 ? 2 : 1)}% a minute` + (data.wh ? `, about ${watts(p, data.wh).toFixed(0)} W` : '');
const LEVEL = { good: ['Full speed', 'good'], slower: ['Slower', 'warn'], slow: ['Slow', 'bad'], unsure: ['Not sure yet', ''], untested: ['Not compared yet', ''] };

function bars(title, list) {
  return h('div', { class: 'rank' }, h('h3', {}, title), ...list.map((c) => h('div', { class: 'r' },
    h('div', { class: 't' }, h('span', {}, c.name), h('span', { class: LEVEL[c.level][1] }, LEVEL[c.level][0] + (c.ratio === null ? '' : `, ${Math.round(c.ratio * 100)}%`))),
    c.ratio !== null && h('div', { class: 'track' }, h('i', { style: `width:${Math.max(1, Math.round(c.ratio * 100))}%` })))));
}
const DEMO = [['Braided', 'Fast plug', 30, 48, 12], ['White, from the car', 'Fast plug', 30, 37, 12], ['Short black', 'Fast plug', 32, 49, 12], ['Braided', 'Laptop port', 35, 41, 12]]
  .map(([cable, charger, from, to, minutes]) => ({ cable, charger, from, to, minutes, date: new Date().toISOString() }));

function render() {
  const r = data.running, tests = demo && !data.tests.length ? DEMO : data.tests;
  $('#setup').hidden = !!r; $('#running').hidden = !r;
  if (r) {
    $('#run-title').textContent = `${r.cable} on ${r.charger}`; $('#to-field').hidden = !!battery;
    $('#run-note').textContent = battery ? 'Keep this page open and leave the phone alone.' : 'You can lock the phone or close this page. The timer keeps going.';
    tick();
  }
  for (const k of ['cable', 'charger']) $(`#${k}s`).replaceChildren(...[...new Set(data.tests.map((t) => t[k]))].map((v) => h('option', { value: v })));

  $('#demo').hidden = !!data.tests.length; $('#demo').textContent = demo ? 'Clear the made up results' : 'See it with made up results';
  const a = analyse(tests);
  if (!a) {
    $('#verdict').textContent = 'Run two tests to compare'; $('#next').textContent = 'Use the same charger and swap only the cable. That shows which cable is faster.';
    $('#ranks').replaceChildren(); $('#log').replaceChildren(); return;
  }
  $('#verdict').textContent = (tests === DEMO ? 'Made up example: ' : '') + a.verdict.text;
  const say = [];
  if (a.verdict.worst) say.push(`It ran at ${Math.round(a.verdict.worst.ratio * 100)}% of the best speed with the same ${a.verdict.worst.kind === 'cable' ? 'charger' : 'cable'}.`);
  if (a.verdict.type === 'fine') say.push('The phone itself is probably the limit.');
  if (a.pairs.length > 1) say.push(`Your fastest pair is ${a.best.cable} on ${a.best.charger}, at ${pace(a.best.perMin)}.`);
  if (a.next) say.push(`Most useful next test: ${a.next.cable} on ${a.next.charger}${a.next.again ? ', for longer this time' : ''}.`);
  else if (a.pairs.length < 2) say.push(`Keep the charger "${a.best.charger}" and try another cable.`);
  $('#next').textContent = say.join(' ');
  $('#ranks').replaceChildren(...(a.pairs.length > 1 ? [h('p', { class: 'small', style: 'margin-top:1rem' }, 'Speed compared with the best one tested in the same conditions.'), bars('Cables', a.cables), bars('Chargers', a.chargers)] : []));
  $('#log').replaceChildren(h('h3', {}, 'Tests so far'), h('div', { class: 'scroll' }, h('table', {},
    h('thead', {}, h('tr', {}, ...['Cable', 'Charger', 'Speed', ''].map((t) => h('th', {}, t)))),
    h('tbody', {}, ...tests.map((t, i) => { const c = caution(t); return h('tr', {}, h('td', {}, t.cable), h('td', {}, t.charger),
      h('td', {}, pace(speed(t).perMin), h('div', { class: 'small' }, `${t.from}% to ${t.to}% in ${t.minutes.toFixed(0)} min`), c && h('div', { class: 'small warn' }, c)),
      h('td', {}, tests !== DEMO && h('button', { type: 'button', class: 'link', 'aria-label': `Delete the test of ${t.cable} on ${t.charger}`, onclick: () => { data.tests.splice(i, 1); save(); render(); } }, 'Delete'))); })))),
  h('div', { class: 'field', style: 'margin-top:1rem;max-width:20rem' }, h('label', { for: 'wh' }, 'Battery size in mAh, to see watts (optional)'),
    h('input', { id: 'wh', type: 'number', min: 500, max: 30000, inputmode: 'numeric', value: data.wh ? Math.round(data.wh / 0.00385) : '', onchange: (e) => { const v = e.target.valueAsNumber; data.wh = v >= 500 && v <= 30000 ? v * 0.00385 : null; save(); render(); } })));
}
$('#demo').addEventListener('click', () => { demo = !demo; render(); });
render();
if (data.running) stayAwake(true);
