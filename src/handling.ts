/** Metres and seconds in the frame of the car. Positive side speed is to the right. */
interface Chassis {
  wb: number; pull: number; top: number; acc: number; pow: number; hold: number; soft: number; /** made to drift: how readily, 0 or nothing for a car that is not */ drift?: number; /** the hand brake grips all four wheels: how much shorter it stops the car, whose tail then stays in line */ park?: number;
}
interface Motion { v: number; side: number; steer: number; roll: number; nose: number; air: boolean }
interface Controls { x: number; turn: number | null; y: number; brake: boolean }
export function suspension() {
  return { rollRate: 0, pitchRate: 0, skid: 0, turn: 0, lateral: 0, drive: 0, /** 0 or 1: the rear is out and the driver keeps it there */ drift: 0, turnedBy: 0 };
}
type Suspension = ReturnType<typeof suspension>;
const limit = (x: number, max: number) => Math.min(max, Math.max(-max, x));
const follow = (x: number, target: number, rate: number, dt: number) => target + (x - target) * Math.exp(-rate * dt);

/** Easy handling, as in arcade games: how much more the tyres hold, on top of what the car has. The rivals of a race get part of it. */
export const HELP = .55, HELPFOE = .25;

/** The caller splits long frames into steps of at most 1/60 s. Returns the change of heading.
 * `easy` lets the car go where it is pointed: more grip, a quicker wheel, stronger brakes, little sliding, and mild wet and soft ground. */
export function drive(m: Motion, s: Suspension, car: Chassis, input: Controls,
    groundGrip: number, loose: number, grade: number, dt: number, easy = false) {
  const v = m.v, speed = Math.abs(v), soft = loose * car.soft * (easy ? .5 : 1), help = easy ? HELP : 0;
  const grip = (easy ? .5 + .5 * groundGrip : groundGrip) * (1 - .4 * soft), hold = grip * (car.hold + help);
  const pedal = Math.abs(input.y) > .05 ? input.y : 0;
  const stopping = pedal * v < 0;
  const rolling = .12 + .0009 * v * v + soft * (.5 + .05 * speed);
  const slope = 9.81 * grade / Math.hypot(1, grade);
  const brake = 8.4 * grip * Math.max(1, car.hold) * (easy ? 1.35 : 1), back = easy ? 9 : 7;
  let force = 0;
  if (input.brake || stopping) {
    // The parking brake also holds on hills. Braking must never itself select reverse.
    const strength = Math.max(input.brake ? 6 * grip * (1 + (car.park ?? 0)) : 0, stopping ? Math.abs(pedal) * brake : 0);
    force = limit(slope - v / dt, strength);
  } else if (pedal > 0) {
    force = pedal * car.pull * Math.min(car.acc * grip, car.pow / Math.max(6, speed))
      * Math.max(0, Math.min(1, car.top - v));
  } else if (pedal < 0 && v > -back) {
    force = pedal * Math.min(easy ? 4.2 : 2.6, brake);
  }
  if (m.air) force = 0;
  let forward = v;
  if (!m.air) {
    forward += (force - slope) * dt;
    forward -= limit(forward, rolling * dt);
    if (!pedal && speed < .1 && Math.abs(slope) < .4) forward = 0;
  }

  if (slide(m, s, car, input, force, slope, grip, rolling, dt, easy)) return springs(m, s, car, dt);

  const maxTurn = Math.min(easy ? .7 : .6, 7.4 * hold * car.wb / Math.max(4, v * v));
  const wheel = input.turn !== null;
  const target = wheel ? limit(input.turn! * .62, maxTurn) : input.x * maxTurn;
  m.steer = follow(m.steer, target, wheel ? 16 : input.x ? easy ? 6.5 : 3.4 : easy ? 12 : 5.5, dt);

  // The same contact patches must carry both the braking and the cornering load.
  // Steer gently into understeer at the limit. A locked rear axle can slide much further.
  const held = input.brake ? Math.min(1, speed / 5) : 0, lock = car.park ? held * .3 : held;
  const demand = Math.abs(force) / (9.81 * hold) * (easy ? .45 : 1);
  const capacity = m.air ? 0 : 8.6 * hold * Math.sqrt(Math.max(.04, 1 - demand * demand)) * (1 - .55 * lock);
  const wanted = forward / car.wb * Math.tan(m.steer);
  const rate = limit(wanted, (capacity + 3.5 * hold) / Math.max(1, speed));
  const slip = Math.atan2(m.side, Math.max(2, speed));
  const yaw = rate * (1 + lock * .42) + slip * Math.sign(v) * (1.7 - lock);
  s.turn = m.air ? 0 : limit(yaw, speed * 1.1 / car.wb);
  const angle = s.turn * dt;
  const lateral = limit(forward * s.turn - m.side * (5 + 9 * grip) * (easy ? 1.7 : 1) * (1 - .78 * lock), capacity);
  // Rotate momentum into the new body frame. The tyre force acts across the mean heading.
  const side = m.side + lateral * dt * .5;
  m.v = forward * Math.cos(angle) + side * Math.sin(angle);
  m.side = side * Math.cos(angle) - forward * Math.sin(angle) + lateral * dt * .5;
  if (!m.air && Math.abs(m.side) < .001) m.side = 0;
  if (!m.air && Math.abs(m.v) < .001) m.v = 0;

  s.turnedBy = angle; s.lateral = lateral; s.drive = force;
  const scrub = Math.max(Math.abs(m.side) / 3, (Math.hypot(force, lateral) / (9.81 * hold) - .78) * 3, held);
  s.skid = follow(s.skid, m.air ? 0 : Math.min(1, scrub) * Math.min(1, speed / 4), 12, dt);
  return springs(m, s, car, dt);
}

const ENTER = 6, LEAVE = 3.5;
/** A drift, for a car made to: the hand brake with the wheel turned breaks the rear loose, the throttle keeps it out.
 * Without the easy handling the throttle alone does it too: floored in a bend taken at the limit, the driven rear wheels let go.
 * The wheel sets the angle: into the bend for more of it, straight for less, the other way swings the car over to the other side.
 * Works with the speed along the path and the angle between it and the nose, so it neither gains speed by itself nor spins round. */
function slide(m: Motion, s: Suspension, car: Chassis, input: Controls, force: number, slope: number, grip: number, rolling: number, dt: number, easy: boolean) {
  const x = limit(input.turn ?? input.x, 1), gas = input.y > .05, speed = Math.hypot(m.v, m.side);
  if (!car.drift || m.air || m.v < LEAVE) { s.drift = 0; return false; }
  if (!s.drift && input.brake && Math.abs(x) > .25 && m.v > ENTER) s.drift = 1;
  if (!s.drift && !easy && input.y > .85 && Math.abs(x) > .6 && m.v > ENTER && m.v < 20 && Math.abs(s.lateral) > 6.2 * grip * car.hold && s.lateral * x > 0) s.drift = 1;
  if (!s.drift) return false;
  // positive when the nose points to the right of the path
  const at = Math.atan2(-m.side, m.v), want = gas || input.brake ? x * .58 + Math.sign(at || x) * .05 : 0;
  if (Math.abs(at) < .09 && Math.abs(want) < .1) { s.drift = 0; return false; }
  const to = follow(at, want, (gas || input.brake ? 3.4 : 5) * car.drift, dt), a = Math.abs(to);
  // The rear tyres spin: they push less, and what goes sideways slows the car.
  const push = force > 0 ? force * .62 : force, scrub = (1 + .2 * speed) * Math.sin(a) / .46;
  const v = Math.max(0, speed + ((push - slope) * Math.cos(to) - scrub - rolling) * dt);
  s.lateral = 10.5 * Math.sqrt(grip) * limit(to / .42, 1) * Math.min(1, speed / 7);
  const bend = s.lateral / Math.max(4, speed) * dt;
  m.v = v * Math.cos(to); m.side = -v * Math.sin(to); s.turnedBy = bend + to - at; s.turn = s.turnedBy / dt; s.drive = push;
  // the front wheels look where the car really goes
  m.steer = follow(m.steer, limit(-to * .9 + x * .12, .6), 11, dt);
  s.skid = follow(s.skid, Math.min(1, .35 + a * 1.6), 12, dt);
  return true;
}

/** Damped body springs. The model's nose rises about +Z, the outer wheels compress. */
function springs(m: Motion, s: Suspension, car: Chassis, dt: number) {
  const load = Math.min(1.3, Math.max(.7, car.wb / 2.7)), hz = 12 / load;
  s.rollRate += ((limit(s.lateral * .0052 * load, .06) - m.roll) * hz * hz - 1.42 * hz * s.rollRate) * dt;
  s.pitchRate += ((limit(s.drive * .0045, .04) - m.nose) * hz * hz - 1.32 * hz * s.pitchRate) * dt;
  m.roll += s.rollRate * dt;
  m.nose += s.pitchRate * dt;
  return s.turnedBy;
}

/** Resolve only the closing part of the velocity. Sliding along a wall preserves tangent speed. */
export function impact(m: Pick<Motion, 'v' | 'side'>, heading: number, nx: number, nz: number) {
  const len = Math.hypot(nx, nz) || 1, c = Math.cos(heading), s = Math.sin(heading);
  const along = (nx * c + nz * s) / len, across = (nz * c - nx * s) / len;
  const closing = Math.max(0, -m.v * along - m.side * across);
  const impulse = closing * (closing > 4 ? 1.1 : 1);
  m.v += impulse * along;
  m.side += impulse * across;
  return closing;
}
