/* Dawnpost Emberline — shared constants, palette and tiny helpers.
   Classic scripts (no modules) so the game runs straight from file://. */
(function () {
  'use strict';
  var DE = window.DE = window.DE || {};

  DE.W = 1280;
  DE.H = 720;
  DE.FOCAL = 760;              // projection focal length, pixels
  DE.TITLE = 'DAWNPOST EMBERLINE';

  /* Dawn palette: ember orange against violet-blue shadow. */
  DE.PAL = {
    skyTop: '#241a4d', skyMid: '#6b3a6e', skyLow: '#e2703a', skyGlow: '#ffc46b',
    sun: '#fff3c4', seaFar: '#3d4a7a', seaNear: '#1d2c52', sparkle: '#ffd9a0',
    island: '#2e4a3f', islandLit: '#4a7a52', sand: '#c99a5e',
    mountain: '#3a3260', mountainLit: '#7a5a7e', snow: '#f4e8dd',
    village: '#2b2340', window: '#ffcf7a',
    planeBody: '#f2e3c2', planeStripe: '#e2703a', planeDark: '#8a3b2a',
    ring: '#ffd76b', ringNext: '#fff0b0', buoy: '#ff8a5c',
    ink: '#fff6e3', dim: '#d8c9a8', panel: 'rgba(18,14,34,0.72)',
    good: '#9fe8a8', warn: '#ffb35c', bad: '#ff7a6b'
  };

  DE.clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };
  DE.lerp = function (a, b, t) { return a + (b - a) * t; };
  /* Frame-rate independent smoothing factor. */
  DE.damp = function (rate, dt) { return 1 - Math.exp(-rate * dt); };
  DE.dist2 = function (ax, az, bx, bz) {
    var dx = ax - bx, dz = az - bz; return dx * dx + dz * dz;
  };
  /* Shortest signed angle from a to b, radians. */
  DE.angDiff = function (a, b) {
    var d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  /* Deterministic pseudo-random from an integer seed (stable scenery). */
  DE.rng = function (seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };
  DE.fmt = function (n) {
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  };
  /* Heading radians (0 = north) to compass degrees 0..359. */
  DE.compass = function (heading) {
    var d = Math.round(heading * 180 / Math.PI) % 360;
    return d < 0 ? d + 360 : d;
  };
})();
