/* Dawnpost Emberline — the mail plane's flight model.
   Deliberately forgiving arcade physics with real teeth: throttle feeds
   thrust and fuel burn, pitch trades speed for height, bank turns the
   nose, and below stall speed the wing lets go and the nose drops.
   Controls answer at every speed — authority scales, never vanishes. */
(function () {
  'use strict';
  var DE = window.DE;

  var STALL_SPEED = 28;        // m/s — below this the wing stalls
  var MAX_SPEED = 92;

  function newPlane(refits) {
    return {
      x: 0, z: 260, alt: 190,          // metres; starts south, flying north
      heading: 0,                       // radians, 0 = north
      pitch: 0,                         // radians, + climbs
      bank: 0,                          // radians, + banks right
      speed: 52,                        // m/s
      throttle: 0.62,                   // 0..1
      vy: 0,                            // vertical speed m/s
      propAngle: 0,
      fuel: refits.tank ? 130 : 100,
      fuelMax: refits.tank ? 130 : 100,
      hull: refits.hull ? 130 : 100,
      hullMax: refits.hull ? 130 : 100,
      stalled: false,
      shake: 0,
      landed: false
    };
  }

  /* Advance one step. input: {throttleDelta, pitchIn, rollIn} each -1..1.
     wind: {x, z} m/s. Returns events: {stalled, gust} for sound/HUD. */
  function step(p, input, wind, refits, dt) {
    var ev = {};
    p.throttle = DE.clamp(p.throttle + input.throttleDelta * 0.55 * dt, 0, 1);

    /* Pitch and roll ease toward the pilot's ask; a stalled wing pitches
       down on its own until speed recovers. */
    var authority = DE.clamp(p.speed / 45, 0.35, 1.0);
    var targetPitch = input.pitchIn * 0.42 * authority;
    if (p.stalled) targetPitch = -0.38;
    p.pitch += (targetPitch - p.pitch) * DE.damp(3.2, dt);
    var targetBank = input.rollIn * 0.95 * authority;
    p.bank += (targetBank - p.bank) * DE.damp(3.6, dt);

    /* Bank turns the nose; the turn tightens with bank, loosens with speed. */
    p.heading += Math.sin(p.bank) * (15 / Math.max(24, p.speed)) * dt;

    /* Thrust vs drag vs gravity along the flight path. The big prop refit
       pulls harder and raises the top end. */
    p.boosting = !!input.boost && p.fuel > 0 && !p.landed;
    var thrust = p.throttle * (refits.prop ? 21 : 16.5) + (p.boosting ? 10.5 : 0);
    var drag = 0.0016 * p.speed * p.speed + 1.1;
    var gravity = Math.sin(p.pitch) * 17;
    p.speed += (thrust - drag - gravity) * dt;
    p.speed = DE.clamp(p.speed, 6, (refits.prop ? MAX_SPEED + 12 : MAX_SPEED) + (p.boosting ? 16 : 0));

    p.stalled = p.speed < STALL_SPEED && !p.landed;
    if (p.stalled) ev.stalled = true;

    /* Vertical speed follows pitch and speed; a stall sinks fast. */
    var targetVy = Math.sin(p.pitch) * p.speed * 0.82;
    if (p.stalled) targetVy = -16 - (STALL_SPEED - p.speed) * 0.7;
    p.vy += (targetVy - p.vy) * DE.damp(2.6, dt);

    var fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
    var groundSpeed = p.speed * Math.cos(p.pitch);
    p.x += (fx * groundSpeed + wind.x) * dt;
    p.z += (fz * groundSpeed + wind.z) * dt;
    p.alt += p.vy * dt;
    if (p.alt > 620) { p.alt = 620; p.vy = Math.min(p.vy, 0); }

    /* Fuel burn is tied to throttle: firewall it and the gauge falls. */
    p.fuel = Math.max(0, p.fuel - (0.22 + p.throttle * p.throttle * 0.95 + (p.boosting ? 1.5 : 0)) * dt);
    if (p.fuel <= 0) { p.throttle = 0; ev.flameout = true; }

    p.propAngle += dt * (4 + p.throttle * 46 + p.speed * 0.12);
    p.shake = Math.max(0, p.shake - dt * 2.4);
    return ev;
  }

  /* Apply hull damage; returns true if the airframe gives up. */
  function damage(p, amount) {
    p.hull = Math.max(0, p.hull - amount);
    p.shake = Math.min(1, p.shake + amount / 26);
    return p.hull <= 0;
  }

  DE.flight = {
    STALL_SPEED: STALL_SPEED,
    MAX_SPEED: MAX_SPEED,
    newPlane: newPlane,
    step: step,
    damage: damage
  };
})();
