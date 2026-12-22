const test = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./helpers');

const E = (id, o = {}) => ({ id, name: id, type: 'Standard', sets: 2, reps: '5', work: 0, rest: 60, after: 0, notes: '', ...o });
const W = (id, exercises = [E(id + '1')]) => ({ id, name: id, exercises });
async function open(t, state = {}, opts = {}) {
  const app = await openApp({ state: { workouts: [W('A'), W('B'), W('C')], history: [], ...state, settings: { ready: 0, rest: 60, qSets: 3, ...state.settings } }, ...opts });
  t.after(() => { assert.deepEqual(app.errors, []); return app.browser.close(); });
  return app.page;
}
const kind = (page, who = 'qt') => page.evaluate(w => { const s = (w === 'qt' ? qt : run).sess; return s.steps[s.i]?.kind + s.i; }, who);
const tap = (page, id) => page.click(`#${id}`, { position: { x: 30, y: 300 } });

test('tap anywhere ends a set, but never skips a rest', async t => {
  const page = await open(t);
  await page.click('#qMain'); await page.clock.runFor(5000);
  await tap(page, 'timer'); assert.equal(await kind(page), 'rest1');
  await page.clock.runFor(5000);
  await tap(page, 'timer'); assert.equal(await kind(page), 'rest1');
  await page.click('#qMain'); assert.equal(await kind(page), 'work2');
});

test('a timed set is not cut short by a stray tap', async t => {
  const page = await open(t, { workouts: [W('A', [E('Plank', { work: 45 })])] });
  await page.evaluate(() => startRun(state.workouts[0])); await page.clock.runFor(5000);
  await tap(page, 'run'); assert.equal(await kind(page, 'run'), 'work0');
  await page.click('#rMain'); assert.equal(await kind(page, 'run'), 'rest1');
});

test('double taps do not skip a step', async t => {
  const page = await open(t);
  await page.dblclick('#qMain'); assert.equal(await kind(page), 'work0');
  await page.clock.runFor(1000);
  await page.dblclick('#qMain'); assert.equal(await kind(page), 'rest1');
});

test('back right after a tap restores the set with its clock', async t => {
  const page = await open(t);
  await page.click('#qMain'); await page.clock.runFor(20000);
  await page.click('#qMain'); await page.clock.runFor(3000);
  await page.click('#qBack'); await page.clock.runFor(100);
  assert.equal(await kind(page), 'work0');
  assert.equal(await page.textContent('#timer .clock'), '0:23');
});

test('quick timer: pause shows the setup, a tap resumes', async t => {
  const page = await open(t);
  await page.click('#qMain'); await page.clock.runFor(1000); await page.click('#qMain'); await page.clock.runFor(10000);
  assert.equal(await page.isVisible('#presets'), false);
  await page.click('#qPause'); await page.clock.runFor(60000);
  assert.equal(await page.textContent('#timer .clock'), '50');
  assert.equal(await page.isVisible('#presets'), true);
  await page.click('[data-preset="2"]');                            // 2:00, 10s already rested
  await tap(page, 'timer'); await page.clock.runFor(100);
  assert.equal(await page.textContent('#timer .clock'), '1:50');
});

test('tabs hide while a timer runs and return when it ends', async t => {
  const page = await open(t);
  assert.equal(await page.isVisible('#tabs'), true);
  await page.click('#qMain'); assert.equal(await page.isVisible('#tabs'), false);
  await page.click('#qStop'); assert.equal(await page.isVisible('#tabs'), true);
});

test('a finished workout can be taken back to its last set', async t => {
  const page = await open(t, { workouts: [W('A', [E('x', { sets: 1 })])] });
  await page.evaluate(() => startRun(state.workouts[0])); await page.clock.runFor(30000);
  await page.click('#rMain'); assert.equal(await page.evaluate(() => state.history.length), 1);
  await page.clock.runFor(20000); await page.click('#undoFinish'); await page.clock.runFor(100);
  assert.equal(await page.evaluate(() => state.history.length), 0);
  assert.equal(await page.textContent('#run .clock'), '0:50');
  await page.clock.runFor(1000); await page.click('#rMain');
  assert.equal(await page.evaluate(() => state.history.length), 1);
});

// Reloading re-seeds localStorage from the init script, so the interrupted state is passed in as the seed.
async function interrupted(t, ms = 3000) {
  const p = await open(t, { workouts: [W('A', [E('Squat', { sets: 3 })])] });
  await p.evaluate(() => startRun(state.workouts[0])); await p.clock.runFor(5000);
  await p.click('#rMain'); await p.clock.runFor(ms);
  const s = await p.evaluate(() => JSON.parse(localStorage.getItem('wt-state'))), a = s.active;
  a.t -= 15000; ['started', 'stepStart', 'end', 'entered'].forEach(k => a.sess[k] -= 15000);   // the fake clock ran ahead of the next page's
  return s;
}
test('an interrupted workout is offered again and continues', async t => {
  const page = await open(t, await interrupted(t));
  assert.match(await page.textContent('#confirmMsg'), /Continue A\?\s+You were on Squat, set 2 of 3/);
  await page.click('#confirmScrim', { position: { x: 5, y: 5 } });        // a stray tap must not throw it away
  await page.click('#confirmYes'); await page.clock.runFor(100);
  assert.equal(await kind(page, 'run'), 'rest1');
  await page.clock.runFor(1000); await page.click('#rMain');
  assert.equal(await page.textContent('#run .setno'), 'Set 2 of 3');
});

test('an interrupted workout can be discarded; stale or broken ones are dropped', async t => {
  const s = await interrupted(t), page = await open(t, s);
  await page.click('#confirmNo');
  assert.equal(await page.evaluate(() => 'active' in JSON.parse(localStorage.getItem('wt-state'))), false);
  for (const active of [{ ...s.active, t: s.active.t - 5 * 3600e3 }, { t: Date.now() }, 'junk']) {
    const p = await open(t, { ...s, active });
    assert.equal(await p.evaluate(() => $('#confirmScrim').classList.contains('on')), false);
    assert.equal(await p.evaluate(() => 'active' in state), false);
  }
});

test('ending a workout forgets it', async t => {
  const page = await open(t);
  await page.evaluate(() => startRun(state.workouts[0])); await page.clock.runFor(1000);
  await page.click('#quit'); await page.click('#confirmYes');
  assert.equal(await page.evaluate(() => 'active' in state), false);
  assert.equal(await page.evaluate(() => state.history.length), 0);
});

test('workouts list starts with the next one in the rotation', async t => {
  const names = page => page.$$eval('#wlist .name', n => n.map(x => x.textContent));
  const a = await open(t); await a.click('[data-go="workouts"]');
  assert.deepEqual(await names(a), ['A', 'B', 'C']);
  const b = await open(t, { history: [{ name: 'B', t: Date.now(), secs: 60, sets: 2 }] });   // old entry, matched by name
  await b.click('[data-go="workouts"]'); assert.deepEqual(await names(b), ['C', 'A', 'B']);
  const c = await open(t, { history: [{ wid: 'C', name: 'renamed', t: Date.now(), secs: 60, sets: 2 }] });
  await c.click('[data-go="workouts"]'); assert.deepEqual(await names(c), ['A', 'B', 'C']);
});

test('editor saves as you go and can undo everything', async t => {
  const page = await open(t); await page.click('[data-go="workouts"]');
  await page.click('[data-edit="A"]'); await page.click('.ex-open');
  await page.click('[data-of="sets"][data-by="1"]'); await page.click('[data-of="rest"][data-by="1"]');
  await page.fill('[data-f="reps"]', '8-10'); await page.click('[data-of="reps"][data-by="1"]');
  const saved = () => page.evaluate(() => { const e = JSON.parse(localStorage.getItem('wt-state')).workouts[0].exercises[0]; return [e.sets, e.rest, e.reps]; });
  assert.deepEqual(await saved(), [3, 75, '9-11']);
  await page.click('#eMenu'); await page.click('text=Undo all changes');
  assert.deepEqual(await saved(), [2, 60, '5']);
});

test('backing out of an untouched new workout leaves nothing behind', async t => {
  const page = await open(t); await page.click('[data-go="workouts"]');
  await page.click('#newBtn'); await page.click('#editBack');
  assert.equal(await page.evaluate(() => state.workouts.length), 3);
  await page.click('#newBtn'); await page.fill('#wname', 'Legs'); await page.click('#editBack');
  assert.deepEqual(await page.evaluate(() => { const w = state.workouts[3]; return [w.name, w.exercises[0].name]; }), ['Legs', 'Exercise 1']);
});

test('removing an exercise can be undone', async t => {
  const page = await open(t, { workouts: [W('A', [E('x'), E('y')])] });
  await page.evaluate(() => openEditor('A')); await page.click('.ex-open'); await page.click('[data-act="del"]');
  const names = () => page.evaluate(() => state.workouts[0].exercises.map(e => e.name));
  assert.deepEqual(await names(), ['y']);
  await page.click('#toast button'); assert.deepEqual(await names(), ['x', 'y']);
});

test('exercises reorder by dragging and with the arrow keys', async t => {
  const page = await open(t, { workouts: [W('A', [E('x'), E('y'), E('z')])] });
  await page.evaluate(() => openEditor('A'));
  const names = () => page.evaluate(() => state.workouts[0].exercises.map(e => e.name).join(''));
  const h = await page.$$('.drag'), a = await h[0].boundingBox(), b = await h[2].boundingBox();
  await page.mouse.move(a.x + 20, a.y + 20); await page.mouse.down();
  await page.mouse.move(b.x + 20, b.y + 40, { steps: 5 }); await page.mouse.up();
  assert.equal(await names(), 'yzx');
  await page.focus('.ex[data-i="2"] .drag'); await page.keyboard.press('ArrowUp');
  assert.equal(await names(), 'yxz');
});

test('history: week count, delete with undo', async t => {
  const now = Date.now(), page = await open(t, { history: [{ name: 'Old', t: now - 40 * 864e5, secs: 600, sets: 5 }, { name: 'A', t: now, secs: 1200, sets: 9 }] });
  await page.click('[data-go="history"]');
  assert.match(await page.textContent('#hlist'), /1 workout this week/);
  await page.click('.hist >> nth=0'); await page.click('text=Delete from history');
  assert.equal(await page.evaluate(() => state.history.length), 1);
  await page.click('#toast button'); assert.equal(await page.evaluate(() => state.history[1].name), 'A');
});

test('nothing overflows sideways, from small phones to the desktop window', async t => {
  const long = 'Single-arm incline dumbbell press with a very long name';
  const page = await open(t, { workouts: [W(long, [E(long, { reps: '8-10', notes: 'Bench at 30 degrees, elbows tucked, slow on the way down' })])], history: [{ name: long, t: Date.now(), secs: 5400, sets: 30 }] });
  const check = async name => {
    const bad = await page.evaluate(() => { const w = innerWidth; return [...document.querySelectorAll('.screen.on *, #tabs *, .scrim.on *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > w + 1 || r.left < -1); }).map(e => e.className || e.id || e.tagName); });
    assert.deepEqual(bad, [], `${name} at ${page.viewportSize().width}`);
  };
  for (const [width, height] of [[320, 568], [390, 844], [480, 860], [380, 620]]) {
    await page.setViewportSize({ width, height });
    for (const s of ['timer', 'workouts', 'history', 'settings']) { await page.evaluate(s => go(s), s); await check(s); }
    await page.evaluate(() => { openEditor(state.workouts[0].id); $('.ex-open').click(); }); await check('edit');
    await page.evaluate(() => startRun(state.workouts[0])); await page.clock.runFor(1000); await check('work');
    const main = await (await page.$('#rMain')).boundingBox(); assert.ok(main.y + main.height <= height, 'main button on screen');
    await page.evaluate(() => { run.sess.stepStart -= 3700e3; }); await page.clock.runFor(100); await check('an hour in');
    await page.click('#rMain'); await page.clock.runFor(1000); await check('rest');
    await page.evaluate(() => exitRun());
  }
});

// iOS bug: an installed app's layout viewport is one status bar short, so the body is made taller than it (100lvh).
test('everything at the bottom follows the full screen height, not a short viewport', async t => {
  const page = await open(t); await page.setViewportSize({ width: 390, height: 782 });
  await page.evaluate(() => { document.documentElement.style.height = document.body.style.height = '844px'; });
  const bottom = sel => page.evaluate(s => $(s).getBoundingClientRect().bottom, sel);
  assert.equal(await bottom('#tabs'), 844);
  await page.evaluate(() => $('#wMenu').onclick()); assert.equal(await bottom('#menuScrim'), 844);
  await page.evaluate(() => closeMenu());
  await page.evaluate(() => startRun(state.workouts[0])); await page.clock.runFor(1000);
  assert.equal(await bottom('#run'), 844); assert.equal(await bottom('#run .lvl'), 844);
});
