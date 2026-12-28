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
