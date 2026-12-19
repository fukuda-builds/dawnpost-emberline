/* Dawnpost Emberline — the three dawn sorties, refits and medals.
   1 Dawn Rings: thread eight glowing rings in order, centred passes build
     a combo multiplier.
   2 Cargo Run: drop mail crates (Space) onto buoy targets — lead the drop.
   3 Storm Landing: gusty crosswind, four rings, then land on the lit
     island runway; alignment, descent and speed grade the touchdown. */
(function () {
  'use strict';
  var DE = window.DE;

  var SORTIES = [
    {
      id: 1, name: 'Sortie 1 — Dawn Rings', kind: 'rings',
      brief: 'Thread the eight dawn rings in order. Dead-centre passes build your combo.',
      wind: { x: 2.5, z: 0 }, gust: 0,
      medals: { bronze: 900, silver: 1700, gold: 2600 }
    },
    {
      id: 2, name: 'Sortie 2 — Cargo Run', kind: 'cargo',
      brief: 'Drop mail crates with SPACE onto the buoy targets. Lead your drop — crates keep your speed.',
      wind: { x: -4, z: 1 }, gust: 0.6,
      medals: { bronze: 800, silver: 1500, gold: 2300 }
    },
    {
      id: 3, name: 'Sortie 3 — Storm Landing', kind: 'landing',
      brief: 'Storm crosswind. Thread four rings, then line up on the lit runway and grease the landing.',
      wind: { x: 9, z: -2 }, gust: 3.4,
      medals: { bronze: 900, silver: 1600, gold: 2400 }
    }
  ];

  var REFITS = [
    { id: 'tank', name: 'Long-Range Tank', icon: '●',
      desc: '+30 fuel on every sortie. Firewall the throttle without watching the gauge.' },
    { id: 'hull', name: 'Reinforced Hull', icon: '■',
      desc: '+30 hull and a full repair. Birds, spray and gusts hurt less.' },
    { id: 'prop', name: 'Big Ember Prop', icon: '✦',
      desc: 'Stronger thrust and a faster top end. Climbs out of trouble.' }
  ];

  /* Ring courses: a gentle S over the archipelago, altitudes varied so the
     pilot pitches as well as turns. Each ring: x, z, alt. */
  function ringCourse(sortieId) {
    if (sortieId === 1) {
      return [
        { x: 0,    z: -420,  alt: 190 },
        { x: -260, z: -950,  alt: 230 },
        { x: 240,  z: -1500, alt: 180 },
        { x: -180, z: -2050, alt: 260 },
        { x: 330,  z: -2650, alt: 200 },
        { x: -60,  z: -3250, alt: 285 },
        { x: -420, z: -3850, alt: 215 },
        { x: 120,  z: -4500, alt: 240 }
      ];
    }
    /* Sortie 3: four rings that walk the pilot onto the runway approach. */
    return [
      { x: -520, z: -2700, alt: 250 },
      { x: 420,  z: -3450, alt: 215 },
      { x: -240, z: -4150, alt: 175 },
      { x: 150,  z: -4650, alt: 130 }
    ];
  }

  /* Buoy targets for the cargo run, strung between the islands. */
  function buoyCourse() {
    return [
      { x: 120,  z: -700 },
      { x: -380, z: -1350 },
      { x: 460,  z: -2000 },
      { x: -160, z: -2750 },
      { x: 300,  z: -3500 },
      { x: -420, z: -4250 }
    ];
  }

  /* Golden letters: optional collectibles strung between objectives,
     a little off the racing line so chasing them costs a turn. */
  function letterCourse(sortieId) {
    var pts;
    if (sortieId === 1) {
      pts = [[-130,-680,215],[-10,-1220,205],[240,-1770,225],[-75,-2350,235],
             [135,-2950,245],[-210,-3550,250],[-150,-4150,225]];
    } else if (sortieId === 2) {
      pts = [[-130,-1020,175],[40,-1670,190],[150,-2370,175],
             [-70,-3070,190],[-60,-3770,180]];
    } else {
      pts = [[-60,-3070,235],[90,-3800,195],[-45,-4400,155]];
    }
    return pts.map(function (p) { return { x: p[0], z: p[1], alt: p[2], got: false }; });
  }

  function medalFor(sortie, score) {
    if (score >= sortie.medals.gold) return 'Gold';
    if (score >= sortie.medals.silver) return 'Silver';
    if (score >= sortie.medals.bronze) return 'Bronze';
    return '—';
  }

  /* Grade a touchdown: alignment to runway heading, descent rate, speed,
     and how close to the centreline. Returns {grade, points, note}. */
  function gradeLanding(plane) {
    var info = DE.world.runwayInfo(plane.x, plane.z);
    var align = Math.abs(DE.angDiff(plane.heading, DE.world.runway.heading));
    var descent = -plane.vy;
    var score = 1000;
    score -= align * 900;
    score -= Math.max(0, descent - 2.2) * 130;
    score -= Math.max(0, plane.speed - 48) * 14;
    score -= Math.abs(info.lateral) * 9;
    score -= Math.abs(plane.bank) * 420;
    if (align > 0.5 || descent > 11 || plane.speed > 82 || Math.abs(plane.bank) > 0.55) {
      return { grade: 'Crash', points: 0,
               note: 'Too fast, too steep or too crooked — the gear folded on touchdown.' };
    }
    score = Math.max(120, Math.round(score));
    if (score >= 850) return { grade: 'Greased', points: score,
      note: 'A greased landing. The dawn post arrives without a wrinkle.' };
    if (score >= 620) return { grade: 'Firm', points: score,
      note: 'Firm but honest. The mail is dry and the plane is whole.' };
    return { grade: 'Hard', points: score,
      note: 'A hard arrival — crates rattled, pride dented, post delivered.' };
  }

  DE.missions = {
    SORTIES: SORTIES,
    REFITS: REFITS,
    ringCourse: ringCourse,
    buoyCourse: buoyCourse,
    letterCourse: letterCourse,
    medalFor: medalFor,
    gradeLanding: gradeLanding
  };
})();
