// Ranks cables and chargers from short charging tests. No DOM code in here.
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

/**
 * test: { cable, charger, from, to, minutes, ticks }
 * ticks: [[minutes, percent], ...] each time the battery went up by a step. Timing from step
 * to step is far more exact than reading the percentage at the start and the end.
 */
export function speed(test) {
  const t = test.ticks || [];
  if (t.length >= 3) {
    const [a, b] = [t[0], t.at(-1)], gain = b[1] - a[1], time = b[0] - a[0];
    if (gain > 0 && time > 0) return { perMin: gain / time, error: Math.min(0.5, 0.3 / gain) };
  }
  const gain = test.to - test.from;
  if (!(gain > 0) || !(test.minutes > 0)) return { perMin: 0, error: 1 };
  return { perMin: gain / test.minutes, error: Math.min(1, 1 / gain) };
}
export const watts = (perMin, batteryWh) => (perMin / 100) * 60 * batteryWh;

export function problem(test) {
  if (!(test.minutes >= 1)) return 'That test was under a minute. Give it at least 5 minutes.';
  if (test.to < test.from) return 'The battery went down. Either nothing was charging, or the phone was busy.';
  if (test.to - test.from < 2 && !(test.ticks?.length >= 3)) return test.minutes >= 10 ? null : 'The battery moved less than 2%. Leave it charging a bit longer.';
  return null;
}
export function caution(test) {
  if (test.to > 80) return 'Went above 80%, where phones slow down on purpose';
  if (speed(test).error > 0.25) return 'Short test, so this is rough';
  return null;
}

function pairs(tests) {
  const map = new Map();
  for (const t of tests) {
    const key = JSON.stringify([t.cable, t.charger]);
    if (!map.has(key)) map.set(key, { cable: t.cable, charger: t.charger, speeds: [], errors: [] });
    const s = speed(t); map.get(key).speeds.push(s.perMin); map.get(key).errors.push(s.error);
  }
  return [...map.values()].map((p) => ({ cable: p.cable, charger: p.charger, perMin: mean(p.speeds), error: Math.min(...p.errors), runs: p.speeds.length }));
}

/**
 * Compares things of one kind (cables, say) only where the other half was the same.
 * A weak charger hides a weak cable, so the lowest fair comparison is the telling one.
 */
function rank(all, kind, other) {
  const out = [];
  for (const name of new Set(all.map((p) => p[kind]))) {
    let ratio = null, error = 0, against = null;
    for (const p of all.filter((x) => x[kind] === name)) {
      const same = all.filter((x) => x[other] === p[other]);
      if (same.length < 2) continue;
      const best = same.reduce((a, b) => (b.perMin > a.perMin ? b : a));
      const r = best.perMin > 0 ? p.perMin / best.perMin : 1;
      if (ratio === null || r < ratio) { ratio = r; error = best === p ? p.error : Math.hypot(p.error, best.error); against = p[other]; }
    }
    const fastest = Math.max(...all.filter((x) => x[kind] === name).map((x) => x.perMin));
    const unsure = ratio !== null && ratio < 0.85 && ratio * (1 + error) > 0.9;
    out.push({ name, ratio, error, against, fastest, level: ratio === null ? 'untested' : unsure ? 'unsure' : ratio >= 0.85 ? 'good' : ratio >= 0.6 ? 'slower' : 'slow' });
  }
  return out.sort((a, b) => (b.ratio ?? -1) - (a.ratio ?? -1) || b.fastest - a.fastest);
}

export function analyse(tests) {
  if (!tests.length) return null;
  const all = pairs(tests), best = all.reduce((a, b) => (b.perMin > a.perMin ? b : a));
  const cables = rank(all, 'cable', 'charger'), chargers = rank(all, 'charger', 'cable');
  const slowCables = cables.filter((c) => c.level === 'slow' || c.level === 'slower'), slowChargers = chargers.filter((c) => c.level === 'slow' || c.level === 'slower');
  const has = (cable, charger) => all.some((p) => p.cable === cable && p.charger === charger);

  // The most useful next test: anything not yet tried with the fastest partner.
  let next = null;
  for (const c of cables) if (!next && !has(c.name, best.charger)) next = { cable: c.name, charger: best.charger };
  for (const c of chargers) if (!next && !has(best.cable, c.name)) next = { cable: best.cable, charger: c.name };
  const shaky = [...cables, ...chargers].find((c) => c.level === 'unsure');
  if (!next && shaky) next = cables.includes(shaky) ? { cable: shaky.name, charger: shaky.against, again: true } : { cable: shaky.against, charger: shaky.name, again: true };

  let verdict;
  const worst = [...slowCables.map((c) => ({ ...c, kind: 'cable' })), ...slowChargers.map((c) => ({ ...c, kind: 'charger' }))].sort((a, b) => a.ratio - b.ratio)[0];
  if (all.length < 2) verdict = { type: 'more', text: 'One done. Now change only the cable' };
  else if (worst) verdict = { type: 'found', text: `The ${worst.kind} "${worst.name}" is slowing you down`, worst };
  else if (next && !next.again) verdict = { type: 'more', text: 'No weak link yet, but not everything has been compared' };
  else if (shaky) verdict = { type: 'more', text: `"${shaky.name}" might be slow, but the test was too short to say` };
  else verdict = { type: 'fine', text: 'They all charge at about the same speed' };
  return { best, cables, chargers, next, verdict, pairs: all };
}
