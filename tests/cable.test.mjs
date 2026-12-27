import test from 'node:test';
import assert from 'node:assert/strict';
import { speed, watts, analyse, problem, caution } from '../cable/engine.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `got ${a}, wanted ${b}`);
// A made up house: the slowest part of the chain sets the speed, in percent per minute.
const CABLES = { braided: 2, white: 1.9, old: 0.5 }, CHARGERS = { brick: 1.8, laptop: 0.45 };
const run = (cable, charger, minutes = 12) => {
  const from = 30, to = from + Math.floor(Math.min(CABLES[cable], CHARGERS[charger], 1.8) * minutes);
  return { cable, charger, from, to, minutes };
};

test('speed and watts', () => {
  assert.equal(speed({ from: 20, to: 30, minutes: 10 }).perMin, 1);
  near(watts(1, 19), 11.4, 1e-9);
  assert.equal(speed({ from: 20, to: 20, minutes: 10 }).perMin, 0);
});

test('timing between battery steps is more exact than start and end readings', () => {
  // True speed is 0.5 per minute. The test begins and ends part way through a step.
  const t = { from: 20, to: 24, minutes: 9.8, ticks: [[1.8, 21], [3.8, 22], [5.8, 23], [7.8, 24]] };
  near(speed(t).perMin, 0.5, 1e-9);
  assert.ok(speed(t).error < speed({ ...t, ticks: [] }).error);
});

test('finds the bad cable', () => {
  const a = analyse([run('braided', 'brick'), run('white', 'brick'), run('old', 'brick')]);
  assert.equal(a.verdict.worst.name, 'old'); assert.equal(a.verdict.worst.kind, 'cable');
  assert.equal(a.cables.find((c) => c.name === 'white').level, 'good');
});

test('finds the bad charger and does not blame a cable for it', () => {
  const a = analyse([run('braided', 'brick'), run('braided', 'laptop')]);
  assert.equal(a.verdict.worst.name, 'laptop'); assert.equal(a.verdict.worst.kind, 'charger');
  const b = analyse([run('braided', 'brick'), run('white', 'laptop')]); // two things changed at once
  assert.equal(b.verdict.type, 'more'); assert.ok(b.next);
});

test('a weak charger does not clear a weak cable that also failed on a strong one', () => {
  const a = analyse([run('braided', 'laptop'), run('old', 'laptop'), run('braided', 'brick'), run('old', 'brick')]);
  assert.equal(a.cables.find((c) => c.name === 'old').level, 'slow');
});

test('asks for the missing test with the fastest partner', () => {
  const a = analyse([run('braided', 'laptop'), run('old', 'laptop'), run('braided', 'brick')]);
  assert.deepEqual(a.next, { cable: 'old', charger: 'brick' });
});

test('equal gear is called equal, and a short test is not trusted', () => {
  assert.equal(analyse([run('braided', 'brick', 20), run('white', 'brick', 20)]).verdict.type, 'fine');
  const a = analyse([{ cable: 'a', charger: 'c', from: 30, to: 34, minutes: 4 }, { cable: 'b', charger: 'c', from: 30, to: 33, minutes: 4 }]);
  assert.equal(a.verdict.type, 'more'); assert.equal(a.next.again, true);
});

test('checks on a finished test', () => {
  assert.match(problem({ from: 30, to: 31, minutes: 0.5 }), /minute/);
  assert.match(problem({ from: 30, to: 29, minutes: 8 }), /down/);
  assert.match(problem({ from: 30, to: 31, minutes: 6 }), /longer/);
  assert.equal(problem({ from: 30, to: 30, minutes: 12 }), null); // truly that slow
  assert.match(caution({ from: 75, to: 85, minutes: 9 }), /80%/);
  assert.equal(analyse([]), null);
});
