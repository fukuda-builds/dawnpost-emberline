/* Dawnpost Emberline — the Emberline archipelago.
   World units are metres. x grows east, z grows south, altitude is metres
   above the sea. Heading 0 flies north (toward -z). Everything here is
   fixed scenery: the same dawn, every flight. */
(function () {
  'use strict';
  var DE = window.DE;

  /* Islands: centre, radius, peak height, whether a village lights it. */
  var ISLANDS = [
    { x: -420, z: -900,  r: 340, h: 95,  village: true,  name: 'Emberwick' },
    { x:  520, z: -1500, r: 300, h: 130, village: false, name: 'Cinder Cay' },
    { x: -760, z: -2300, r: 420, h: 180, village: true,  name: 'Low Lantern' },
    { x:  380, z: -3200, r: 380, h: 150, village: true,  name: 'Postmistress Isle' },
    { x: -300, z: -4200, r: 460, h: 210, village: false, name: 'Ashfall' },
    { x:  900, z: -2600, r: 260, h: 90,  village: false, name: 'Gull Rock' },
    { x: -1150, z: -1400, r: 280, h: 120, village: false, name: 'West Ember' },
    { x:  150, z: -5400, r: 520, h: 240, village: true,  name: 'Dawnpost Home' },
    { x: 1250, z: -4600, r: 340, h: 160, village: false, name: 'Far Sable' },
    { x: -1300, z: -3600, r: 360, h: 170, village: true,  name: 'Salt Chapel' },
    { x:  60,  z:  500,  r: 300, h: 70,  village: true,  name: 'Home Field' },
    { x: -900, z: -5600, r: 400, h: 200, village: false, name: 'North Ash' }
  ];

  /* Lighthouse on the point of Emberwick, first thing the dawn route sees. */
  var LIGHTHOUSE = { x: -180, z: -1080, h: 78 };

  /* The storm-landing runway: a lit strip on Dawnpost Home, heading north.
     Threshold at (x, z), running toward -z for `len` metres. */
  var RUNWAY = { x: 150, z: -5050, len: 620, width: 46, heading: 0, elev: 26 };

  /* Mountain silhouettes for the far parallax layers (bearing, size). */
  var FAR_PEAKS = [];
  (function () {
    var rnd = DE.rng(20261219);
    for (var i = 0; i < 26; i++) {
      FAR_PEAKS.push({
        bearing: (i / 26) * Math.PI * 2 + rnd() * 0.14,
        dist: 5200 + rnd() * 2600,
        h: 420 + rnd() * 620,
        w: 900 + rnd() * 1100,
        snow: rnd() > 0.45
      });
    }
  })();

  /* Village houses per lit island, seeded so windows never move. */
  ISLANDS.forEach(function (isl, idx) {
    isl.houses = [];
    if (!isl.village) return;
    var rnd = DE.rng(7000 + idx * 131);
    var n = 16 + Math.floor(rnd() * 10);
    for (var i = 0; i < n; i++) {
      var a = rnd() * Math.PI * 2, rr = isl.r * (0.25 + rnd() * 0.5);
      isl.houses.push({
        x: isl.x + Math.cos(a) * rr,
        z: isl.z + Math.sin(a) * rr,
        lit: 0.55 + rnd() * 0.45,
        size: 7 + rnd() * 8
      });
    }
  });

  /* Pine trees scattered on the green islands. */
  ISLANDS.forEach(function (isl, idx) {
    isl.trees = [];
    var rnd = DE.rng(31000 + idx * 977);
    for (var i = 0; i < 46; i++) {
      var a = rnd() * Math.PI * 2, rr = isl.r * Math.sqrt(rnd()) * 0.92;
      isl.trees.push({ x: isl.x + Math.cos(a) * rr, z: isl.z + Math.sin(a) * rr,
                       s: 9 + rnd() * 12 });
    }
  });

  /* Clouds drift slowly east; positions wrap around the play area.
     Kept small and high so they dress the dawn sky without swallowing
     rings or the HUD; the renderer fades them further near frame centre. */
  function makeClouds() {
    var rnd = DE.rng(4242), clouds = [];
    for (var i = 0; i < 30; i++) {
      clouds.push({
        x: -2600 + rnd() * 5200, z: 600 - rnd() * 6800,
        alt: 300 + rnd() * 240, r: 52 + rnd() * 92, puff: 3 + Math.floor(rnd() * 3),
        seed: Math.floor(rnd() * 100000)
      });
    }
    return clouds;
  }

  /* Ground height under a point: island cone profile, runway plateau, else sea. */
  function groundHeightAt(x, z) {
    var h = 0, i, isl, d;
    for (i = 0; i < ISLANDS.length; i++) {
      isl = ISLANDS[i];
      d = Math.sqrt(DE.dist2(x, z, isl.x, isl.z));
      if (d < isl.r) {
        var t = 1 - d / isl.r;
        h = Math.max(h, isl.h * t * t * (3 - 2 * t));
      }
    }
    /* Flatten a plateau so the runway sits level on Dawnpost Home. */
    if (Math.abs(x - RUNWAY.x) < 150 && z < RUNWAY.z + 130 && z > RUNWAY.z - RUNWAY.len - 160) {
      h = RUNWAY.elev;
    }
    return h;
  }

  function overLand(x, z) { return groundHeightAt(x, z) > 3; }

  /* Distance from a point to the runway centreline segment, and progress
     along it (0 at threshold, 1 at the far end). */
  function runwayInfo(x, z) {
    var along = (RUNWAY.z - z) / RUNWAY.len;
    var lateral = x - RUNWAY.x;
    return { along: along, lateral: lateral,
             onStrip: along >= -0.05 && along <= 1.05 &&
                      Math.abs(lateral) <= RUNWAY.width / 2 };
  }

  DE.world = {
    islands: ISLANDS,
    lighthouse: LIGHTHOUSE,
    runway: RUNWAY,
    farPeaks: FAR_PEAKS,
    makeClouds: makeClouds,
    groundHeightAt: groundHeightAt,
    overLand: overLand,
    runwayInfo: runwayInfo
  };
})();
