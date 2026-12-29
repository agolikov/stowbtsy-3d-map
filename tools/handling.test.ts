/** Run with node --test tools/handling.test.ts. All distances in metres. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { drive, impact, suspension } from '../src/handling.ts';

const car = { wb: 2.55, pull: 1, top: 40, pow: 62, acc: 4.4, soft: 1, hold: 1 };
const start = (v = 20) => ({ v, side: 0, steer: 0, nose: 0, roll: 0, air: false });
const rest = { x: 0, turn: null, y: 0, brake: false };
const parking = { ...rest, brake: true };
const dt = 1/60;

function stop(grip: number, loose = 0, step = dt) {
  const m = start(), s = suspension();
  let distance = 0;
  for (let i = 0; i < 12/step && m.v > 0; i++) {
    drive(m, s, car, { ...rest, y: -1 }, grip, loose, 0, step);
    distance += m.v * step;
  }
  assert.equal(m.v, 0);
  return distance;
}

test('braking from 72 km/h responds to weather and road surface', () => {
  const dry = stop(1), wet = stop(.82), snow = stop(.64);
  assert.ok(dry > 21 && dry < 25 && wet > dry * 1.15 && snow > wet * 1.15);
  assert.ok(stop(1,1) > stop(1,.4) && stop(1,.4) > dry);
  assert.ok(Math.abs(stop(1,0,dt/2)-dry) < .15);
});

test('parking brake holds on a slope, including when reversing or pressing the accelerator', () => {
  for (const v of [-5,0,5]) for (const grade of [-.2,.2]) {
    const m = start(v), s = suspension();
    for (let i = 0; i < 240; i++) {
      drive(m, s, car, { ...parking, y: 1 }, .64, 0, grade, dt);
      assert.ok(m.v*v >= 0);
    }
    assert.equal(m.v, 0);
  }
});

test('a locked rear axle slides out in a turn, then recovers', () => {
  for (const sign of [-1,1]) {
    const m = start(), s = suspension();
    for (let i = 0; i < 60; i++) drive(m, s, car, { ...parking, x: sign }, 1, 0, 0, dt);
    assert.ok(m.side*sign < -1 && s.skid > .8 && m.roll*sign > 0 && m.nose < 0);
    for (let i = 0; i < 180; i++) drive(m, s, car, rest, 1, 0, 0, dt);
    assert.ok(Math.abs(m.side) < .01 && Math.abs(m.roll) < .001 && Math.abs(m.nose) < .001);
  }
});

test('tyres can neither turn nor brake the car in the air', () => {
  const m = { ...start(), side: 1, air: true };
  const angle = drive(m, suspension(), car, { ...parking, x: 1 }, 1, 0, .3, dt);
  assert.deepEqual([angle, m.v, m.side], [0,20,1]);
});

test('glancing impacts remove only the closing velocity, including in reverse', () => {
  const m = { v: 10, side: -3 };
  assert.equal(impact(m, 0, 0, 1), 3);
  assert.deepEqual(m, { v: 10, side: 0 });
  assert.equal(impact(m, 0, 1, 0), 0);
  m.v = -10;
  assert.equal(impact(m, 0, 1, 0), 10);
  assert.ok(m.v > 0 && m.v < 2);
});

test('easy handling turns tighter, stops sooner and runs straight again at once, in snow too', () => {
  const turn = (easy: boolean, grip: number) => { const m = start(14), s = suspension(); let h = 0, t = 0; while (h < Math.PI/2) { h += drive(m, s, car, { ...rest, x: 1, y: .3 }, grip, 0, 0, dt, easy); t += dt; } let on = 0; for (let i = 0; i < 60; i++) on += drive(m, s, car, rest, grip, 0, 0, dt, easy); return { t, on, side: Math.abs(m.side) }; };
  for (const grip of [1, .64]) {
    const real = turn(false, grip), easy = turn(true, grip);
    assert.ok(easy.t < real.t * .7 && easy.on < .15 && easy.side < .01);
    const m = start(), s = suspension(); let d = 0; while (m.v > 0) { drive(m, s, car, { ...rest, y: -1 }, grip, 0, 0, dt, true); d += m.v * dt; }
    assert.ok(d < stop(grip) * .8);
  }
});

test('a car made to drift is held in it by the throttle, swings over and straightens; another car is not', () => {
  const bimmer = { ...car, wb: 2.83, acc: 6.4, pow: 140, top: 66, hold: 1.1, drift: 1 }, angle = (m: { v: number; side: number }) => Math.atan2(-m.side, m.v);
  for (const easy of [true, false]) for (const sign of [-1, 1]) for (const v of [8, 16, 30]) {
    const m = start(v), s = suspension(), go = (n: number, x: number, brake = false, y = 1) => { let h = 0; for (let i = 0; i < n; i++) h += drive(m, s, bimmer, { x: x*sign, turn: null, y, brake }, 1, 0, 0, dt, easy); return h*sign; };
    go(20, 1, true); const turned = go(180, 1);
    assert.ok(s.drift === 1 && angle(m)*sign > .5 && angle(m)*sign < .75 && turned > 1.2 && s.skid > .8 && m.steer*sign < 0);
    assert.ok(Math.hypot(m.v, m.side) > 6 && Math.hypot(m.v, m.side) < 27);
    go(60, -1); assert.ok(s.drift === 1 && angle(m)*sign < -.4);
    go(90, 0); assert.ok(s.drift === 0 && Math.abs(m.side) < .1);
    go(20, 1, true); go(120, 0, false, 0); assert.ok(s.drift === 0 && Math.abs(m.side) < .1);
  }
  const m = start(16), s = suspension(); for (let i = 0; i < 90; i++) drive(m, s, bimmer, { x: 1, turn: null, y: 1, brake: false }, 1, 0, 0, dt, true); assert.equal(s.drift, 0);
  const plain = start(16), q = suspension(); for (let i = 0; i < 90; i++) drive(plain, q, car, { x: 1, turn: null, y: 1, brake: i < 20 }, 1, 0, 0, dt, true); assert.ok(q.drift === 0 && Math.abs(plain.side) < 1);
});

test('without the easy handling the driven rear wheels let go under full throttle in a bend, and grip again without it', () => {
  const bimmer = { ...car, wb: 2.83, acc: 6.4, pow: 140, top: 66, hold: 1.1, drift: 1 }, m = start(12), s = suspension(), go = (n: number, x: number, y: number) => { for (let i = 0; i < n; i++) drive(m, s, bimmer, { x, turn: null, y, brake: false }, 1, 0, 0, dt, false); };
  go(60, 1, .5); assert.equal(s.drift, 0); go(60, 1, 1); assert.equal(s.drift, 1); go(60, 0, 0); assert.ok(s.drift === 0 && Math.abs(m.side) < .1);
});

test('a hand brake on all four wheels stops the car much sooner and keeps its tail in line', () => {
  const lambo = { ...car, wb: 2.65, acc: 10, pow: 275, top: 74, hold: 1.5 };
  for (const easy of [true, false]) for (const x of [0, 1]) {
    const run = (c: typeof car) => { const m = start(22), s = suspension(); let d = 0, slip = 0; while (Math.hypot(m.v, m.side) > .3) { drive(m, s, c, { x, turn: null, y: 1, brake: true }, 1, 0, 0, dt, easy); d += Math.hypot(m.v, m.side) * dt; if (m.v > 2) slip = Math.max(slip, Math.abs(Math.atan2(m.side, m.v))); } return { d, slip, drift: s.drift }; };
    const firm = run({ ...lambo, park: 1 } as typeof car), usual = run(lambo); assert.ok(firm.d < usual.d * .75 && firm.slip < .15 && firm.drift === 0);
  }
});
