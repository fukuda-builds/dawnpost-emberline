/* Dawnpost Emberline — chase-view renderer.
   A hand-rolled perspective projection: world points are rotated into
   camera space (forward/right of the nose), then divided by depth.
   The whole world rolls a little against the bank so the horizon tilts;
   the plane, drawn last in the foreground, rolls the rest of the way. */
(function () {
  'use strict';
  var DE = window.DE, P = DE.PAL;
  var W = DE.W, H = DE.H, F = DE.FOCAL;

  function makeProjector(plane) {
    var fx = Math.sin(plane.heading), fz = -Math.cos(plane.heading);
    var rx = Math.cos(plane.heading), rz = Math.sin(plane.heading);
    var horizon = H * 0.455 + plane.pitch * 430;
    return {
      horizon: horizon,
      /* Project a world point; null when behind the camera. */
      pt: function (x, z, alt) {
        var dx = x - plane.x, dz = z - plane.z;
        var fwd = dx * fx + dz * fz;
        if (fwd < 6) return null;
        var right = dx * rx + dz * rz;
        var s = F / fwd;
        return { x: W / 2 + right * s, y: horizon - (alt - plane.alt) * s,
                 s: s, fwd: fwd };
      },
      /* Screen x for a compass bearing (for sun and far peaks). */
      bearingX: function (bearing) {
        var d = DE.angDiff(plane.heading, bearing);
        if (Math.abs(d) > 1.25) return null;
        return W / 2 + Math.tan(d) * F;
      }
    };
  }

  function poly(ctx, pts, fill) {
    if (pts.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function drawSky(ctx, proj, plane, t) {
    var g = ctx.createLinearGradient(0, -160, 0, proj.horizon + 60);
    g.addColorStop(0, P.skyTop);
    g.addColorStop(0.45, P.skyMid);
    g.addColorStop(0.78, P.skyLow);
    g.addColorStop(1, P.skyGlow);
    ctx.fillStyle = g;
    ctx.fillRect(-420, -320, W + 840, proj.horizon + 380);

    /* Stars fading near the zenith. */
    var rnd = DE.rng(99);
    ctx.fillStyle = 'rgba(255,246,227,0.75)';
    for (var i = 0; i < 70; i++) {
      var sx = rnd() * (W + 600) - 300, sy = rnd() * 240 - 140;
      var a = 0.25 + rnd() * 0.6;
      ctx.globalAlpha = a * DE.clamp(1 - (sy + 140) / 300, 0, 1);
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;

    /* The rising sun, east of north, with a wide ember glow. When the sun
       itself is off-frame, clamp the glow to the frame edge so the dawn
       still warms that side of the sky. */
    var sunX = proj.bearingX(0.85);
    if (sunX !== null) {
      var sunY = proj.horizon - 118;
      var glowX = DE.clamp(sunX, -60, W + 60);
      var onFrame = sunX > -80 && sunX < W + 80;
      var glow = ctx.createRadialGradient(glowX, sunY, 8, glowX, sunY, 430);
      glow.addColorStop(0, onFrame ? 'rgba(255,243,196,0.95)'
                                   : 'rgba(255,214,150,0.55)');
      glow.addColorStop(0.18, 'rgba(255,196,107,0.45)');
      glow.addColorStop(1, 'rgba(255,140,70,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(glowX - 440, sunY - 440, 880, 880);
      if (onFrame) {
        ctx.beginPath();
        ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
        ctx.fillStyle = P.sun;
        ctx.fill();
      }
    }

    /* Far mountain silhouettes, two parallax layers. */
    DE.world.farPeaks.forEach(function (peak, i) {
      var x = proj.bearingX(peak.bearing);
      if (x === null) return;
      var layer = i % 2;
      var hPx = peak.h * (layer ? 0.30 : 0.20);
      var wPx = peak.w * (layer ? 0.34 : 0.26);
      var base = proj.horizon + 14;
      ctx.beginPath();
      ctx.moveTo(x - wPx / 2, base);
      ctx.lineTo(x - wPx * 0.12, base - hPx * 0.72);
      ctx.lineTo(x, base - hPx);
      ctx.lineTo(x + wPx * 0.2, base - hPx * 0.6);
      ctx.lineTo(x + wPx / 2, base);
      ctx.closePath();
      ctx.fillStyle = layer ? 'rgba(58,50,96,0.92)' : 'rgba(107,74,110,0.75)';
      ctx.fill();
      if (peak.snow) {
        ctx.beginPath();
        ctx.moveTo(x - wPx * 0.055, base - hPx * 0.86);
        ctx.lineTo(x, base - hPx);
        ctx.lineTo(x + wPx * 0.07, base - hPx * 0.82);
        ctx.lineTo(x + wPx * 0.015, base - hPx * 0.88);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,214,178,0.9)';
        ctx.fill();
      }
    });
  }

  function drawSea(ctx, proj, plane, t) {
    var g = ctx.createLinearGradient(0, proj.horizon, 0, H + 320);
    g.addColorStop(0, P.seaFar);
    g.addColorStop(0.25, '#2c3a68');
    g.addColorStop(1, P.seaNear);
    ctx.fillStyle = g;
    ctx.fillRect(-420, proj.horizon - 2, W + 840, H - proj.horizon + 340);

    /* Sun glitter and wave sparkle, scrolling with the plane. */
    var rnd = DE.rng(1234);
    for (var i = 0; i < 150; i++) {
      var row = rnd();
      var y = proj.horizon + 6 + row * row * (H - proj.horizon + 160);
      var span = 300 + row * 1500;
      var x = ((rnd() * span - plane.x * (0.4 + row) - t * (6 + row * 22)) % span + span) % span
              + W / 2 - span / 2;
      var w = 6 + row * 46 * (0.5 + rnd());
      ctx.globalAlpha = 0.10 + row * 0.4 * (0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.7));
      ctx.fillStyle = i % 3 ? P.sparkle : '#bcd2ff';
      ctx.fillRect(x, y, w, 1.6 + row * 2.2);
    }
    ctx.globalAlpha = 1;

    /* Sun glitter path: a widening column of gold dashes on the water
       under the sun's azimuth (clamped to the frame edge when the sun is
       just off-screen), twinkling as it scrolls toward the plane. */
    var sunX = proj.bearingX(0.85);
    if (sunX !== null) {
      var pathX = DE.clamp(sunX, 60, W - 60);
      var grnd = DE.rng(777);
      for (var j = 0; j < 110; j++) {
        var grow = grnd();
        var gy = proj.horizon + 8 + grow * grow * (H - proj.horizon + 120);
        var spread = 26 + grow * 230;
        var gx = pathX + (grnd() - 0.5) * 2 * spread +
                 Math.sin(t * 1.7 + j * 2.3) * 6;
        var gw = 8 + grow * 52 * (0.4 + grnd());
        ctx.globalAlpha = (0.10 + grow * 0.30) *
                          (0.55 + 0.45 * Math.sin(t * 3.1 + j * 1.93));
        ctx.fillStyle = j % 4 ? '#ffcf8a' : '#fff0c0';
        ctx.fillRect(gx - gw / 2, gy, gw, 1.8 + grow * 2.4);
      }
      ctx.globalAlpha = 1;
    }
  }

  function islandPolygon(proj, isl, rScale, alt) {
    /* Keep the ahead points instead of dropping the whole layer when the
       island is close enough that one rim point slips behind the camera;
       the chord across the gap sits off-frame or under the plane. */
    var pts = [];
    for (var i = 0; i < 18; i++) {
      var a = (i / 18) * Math.PI * 2;
      var p = proj.pt(isl.x + Math.cos(a) * isl.r * rScale,
                      isl.z + Math.sin(a) * isl.r * rScale, alt);
      if (p) pts.push(p);
    }
    return pts.length >= 3 ? pts : null;
  }

  function drawIsland(ctx, proj, isl, t) {
    var centre = proj.pt(isl.x, isl.z, 0);
    if (!centre || centre.fwd > 6800) return;
    /* Stepped cone: thin sand beach, then green slopes to a lit top, so a
       close island reads as land rather than one flat sand or green disc. */
    var base = islandPolygon(proj, isl, 1.0, 0);
    var slope = islandPolygon(proj, isl, 0.87, isl.h * 0.10);
    var mid = islandPolygon(proj, isl, 0.58, isl.h * 0.45);
    var top = islandPolygon(proj, isl, 0.24, isl.h * 0.85);
    if (base) poly(ctx, base, P.sand);
    if (slope) poly(ctx, slope, P.island);
    if (mid) poly(ctx, mid, '#38604a');
    if (top) poly(ctx, top, P.islandLit);

    /* Dawn-lit rim on the peak. */
    var peak = proj.pt(isl.x, isl.z, isl.h);
    if (peak && centre.s > 0.05) {
      ctx.beginPath();
      ctx.ellipse(peak.x, peak.y, Math.max(3, isl.r * 0.16 * centre.s),
                  Math.max(2, isl.r * 0.05 * centre.s), 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,190,120,0.5)';
      ctx.fill();
    }
    /* Pines when close enough to read. */
    if (centre.s > 0.22) {
      ctx.fillStyle = '#1d382c';
      isl.trees.forEach(function (tree) {
        var p = proj.pt(tree.x, tree.z,
                        DE.world.groundHeightAt(tree.x, tree.z));
        if (!p) return;
        var th = tree.s * p.s;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - th);
        ctx.lineTo(p.x - th * 0.32, p.y);
        ctx.lineTo(p.x + th * 0.32, p.y);
        ctx.closePath();
        ctx.fill();
      });
    }
    /* Village windows, still lit against the dawn. */
    isl.houses.forEach(function (house) {
      var p = proj.pt(house.x, house.z,
                      DE.world.groundHeightAt(house.x, house.z) + 4);
      if (!p) return;
      var s = Math.max(1.6, house.size * p.s);
      ctx.fillStyle = P.village;
      ctx.fillRect(p.x - s / 2, p.y - s * 0.7, s, s * 0.7);
      ctx.globalAlpha = house.lit * (0.8 + 0.2 * Math.sin(t * 1.3 + house.x));
      ctx.fillStyle = P.window;
      ctx.fillRect(p.x - s * 0.22, p.y - s * 0.45, Math.max(1.4, s * 0.2),
                   Math.max(1.4, s * 0.2));
      ctx.globalAlpha = 1;
    });
    /* Island name on the chart, when near. */
    if (centre.s > 0.34) {
      ctx.font = '600 15px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,246,227,0.75)';
      ctx.fillText(isl.name, centre.x, centre.y + 26);
    }
  }

  function drawLighthouse(ctx, proj, t) {
    var lh = DE.world.lighthouse;
    var ground = DE.world.groundHeightAt(lh.x, lh.z);
    var base = proj.pt(lh.x, lh.z, ground);
    var top = proj.pt(lh.x, lh.z, ground + lh.h);
    if (!base || !top) return;
    var w = Math.max(3, 13 * base.s);
    /* Rotating twin beams, sweeping and fading with distance from the lamp. */
    var beamA = t * 0.55;
    ctx.save();
    [1, -1].forEach(function (dir) {
      var len = 320 * base.s * dir * Math.cos(beamA);
      var endX = top.x + len, endY = top.y + 34 * base.s;
      var half = Math.max(4, 20 * base.s);
      var bg = ctx.createLinearGradient(top.x, top.y, endX, endY);
      bg.addColorStop(0, 'rgba(255,233,168,' +
                       (dir > 0 ? 0.34 : 0.16) + ')');
      bg.addColorStop(1, 'rgba(255,233,168,0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(endX, endY - half);
      ctx.lineTo(endX, endY + half);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
    /* Striped tower. */
    for (var i = 0; i < 4; i++) {
      var y0 = DE.lerp(base.y, top.y, i / 4), y1 = DE.lerp(base.y, top.y, (i + 1) / 4);
      var w0 = w * (1 - i * 0.1), w1 = w * (1 - (i + 1) * 0.1);
      poly(ctx, [{ x: base.x - w0 / 2, y: y0 }, { x: base.x + w0 / 2, y: y0 },
                 { x: top.x + w1 / 2, y: y1 }, { x: top.x - w1 / 2, y: y1 }],
           i % 2 ? '#f2e3c2' : '#c24a38');
    }
    var glow = ctx.createRadialGradient(top.x, top.y, 1, top.x, top.y, 46 * base.s + 12);
    glow.addColorStop(0, 'rgba(255,240,180,0.95)');
    glow.addColorStop(1, 'rgba(255,200,100,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(top.x, top.y, 46 * base.s + 12, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRunway(ctx, proj, t) {
    var rw = DE.world.runway;
    var corners = [
      [-rw.width / 2, 0], [rw.width / 2, 0],
      [rw.width / 2, -rw.len], [-rw.width / 2, -rw.len]
    ].map(function (c) { return proj.pt(rw.x + c[0], rw.z + c[1], rw.elev); });
    if (corners.indexOf(null) >= 0) return;
    poly(ctx, corners, '#33304a');
    /* Apron of packed earth around the strip. */
    var apron = [[-rw.width, 60], [rw.width, 60], [rw.width, -rw.len - 60],
                 [-rw.width, -rw.len - 60]]
      .map(function (c) { return proj.pt(rw.x + c[0], rw.z + c[1], rw.elev - 1); });
    if (apron.indexOf(null) < 0) { ctx.globalAlpha = 0.5; poly(ctx, apron, '#6b543a'); ctx.globalAlpha = 1; }
    poly(ctx, corners, '#383550');
    /* Centreline dashes and threshold stripes. */
    ctx.strokeStyle = 'rgba(255,246,227,0.85)';
    for (var d = 40; d < rw.len - 30; d += 70) {
      var a = proj.pt(rw.x, rw.z - d, rw.elev + 0.5);
      var b = proj.pt(rw.x, rw.z - d - 34, rw.elev + 0.5);
      if (!a || !b) continue;
      ctx.lineWidth = Math.min(5, Math.max(1, 2.4 * a.s));
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (var sIdx = -2; sIdx <= 2; sIdx++) {
      var s0 = proj.pt(rw.x + sIdx * 8 - 2, rw.z - 8, rw.elev + 0.5);
      var s1 = proj.pt(rw.x + sIdx * 8 - 2, rw.z - 44, rw.elev + 0.5);
      var s2 = proj.pt(rw.x + sIdx * 8 + 2, rw.z - 44, rw.elev + 0.5);
      var s3 = proj.pt(rw.x + sIdx * 8 + 2, rw.z - 8, rw.elev + 0.5);
      if (s0 && s1 && s2 && s3) poly(ctx, [s0, s1, s2, s3], 'rgba(255,246,227,0.9)');
    }
    /* Approach lights on the centreline south of the threshold, leading
       the eye (and the plane) onto the strip. */
    for (var ap = 55; ap <= 190; ap += 45) {
      var app = proj.pt(rw.x, rw.z + ap, rw.elev + 2);
      if (!app || app.fwd < 90) continue;
      var ar = Math.min(6, Math.max(1.8, 3.2 * app.s));
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#fff0c0';
      ctx.beginPath(); ctx.arc(app.x, app.y, ar, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.22;
      ctx.beginPath(); ctx.arc(app.x, app.y, ar * 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    /* Edge lights, amber and breathing. */
    for (var e = 0; e <= rw.len; e += 55) {
      [-1, 1].forEach(function (side) {
        var p = proj.pt(rw.x + side * (rw.width / 2 + 3), rw.z - e, rw.elev + 2);
        if (!p) return;
        var r = Math.min(7, Math.max(1.8, 3.4 * p.s));
        ctx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 3 + e * 0.05);
        ctx.fillStyle = '#ffc46b';
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.25;
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      });
    }
  }

  function drawRing(ctx, proj, ring, state, t, isNext) {
    var p = proj.pt(ring.x, ring.z, ring.alt);
    if (!p) return null;
    /* A ring just threaded is behind the nose in spirit: once it is close
       ahead it would fill the sky as a giant halo, so retire it. */
    if (state === 'done' && p.fwd < 430) return null;
    var r = Math.max(9, 34 * p.s);
    var pulse = isNext ? 1 + Math.sin(t * 4.2) * 0.06 : 1;
    r *= pulse;
    ctx.save();
    if (state === 'done') {
      ctx.globalAlpha = 0.35 * DE.clamp((p.fwd - 430) / 500, 0, 1);
    }
    /* Wide dawn halo behind the next ring so the target reads at a
       glance, even small on screen; then hoop and bright core line. */
    if (isNext) {
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.45, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,170,80,0.16)';
      ctx.lineWidth = Math.max(6, r * 0.5);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = isNext ? 'rgba(255,196,107,0.45)' : 'rgba(255,215,107,0.22)';
    ctx.lineWidth = Math.max(4, r * 0.36);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = state === 'done' ? '#9fe8a8' : (isNext ? P.ringNext : P.ring);
    ctx.lineWidth = Math.max(2.4, r * 0.13);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.86, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = Math.max(1, r * 0.035);
    ctx.stroke();
    /* Sparkles riding the hoop. */
    if (isNext) {
      for (var i = 0; i < 8; i++) {
        var a = t * 1.8 + i * Math.PI / 4;
        ctx.fillStyle = '#fff6d8';
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r,
                Math.max(1.4, r * 0.045), 0, Math.PI * 2);
        ctx.fill();
      }
      /* Chevron pointing at the next ring. */
      ctx.fillStyle = P.ringNext;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r - 20);
      ctx.lineTo(p.x - 11, p.y - r - 38);
      ctx.lineTo(p.x + 11, p.y - r - 38);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    return p;
  }

  function drawBuoy(ctx, proj, buoy, state, t, isNext) {
    var p = proj.pt(buoy.x, buoy.z, 0);
    if (!p) return null;
    var r = Math.max(6, 34 * p.s);
    ctx.save();
    if (state === 'done') ctx.globalAlpha = 0.4;
    /* Target rings flat on the water. */
    [1, 0.66, 0.34].forEach(function (k, i) {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * k, r * k * 0.34, 0, 0, Math.PI * 2);
      ctx.strokeStyle = i === 1 ? 'rgba(255,246,227,0.9)' : P.buoy;
      ctx.lineWidth = Math.max(1.6, r * 0.07);
      ctx.stroke();
    });
    /* Light column so the next buoy reads from far off. */
    if (isNext) {
      var top = proj.pt(buoy.x, buoy.z, 150);
      if (top) {
        var g = ctx.createLinearGradient(0, top.y, 0, p.y);
        g.addColorStop(0, 'rgba(255,180,110,0)');
        g.addColorStop(1, 'rgba(255,180,110,0.34)');
        ctx.fillStyle = g;
        ctx.fillRect(p.x - r * 0.3, top.y, r * 0.6, p.y - top.y);
      }
    }
    /* The buoy itself, bobbing, flag flying. */
    var bob = Math.sin(t * 2 + buoy.x * 0.01) * 2 * p.s;
    var bs = Math.max(3, 9 * p.s);
    ctx.fillStyle = '#c24a38';
    ctx.beginPath();
    ctx.moveTo(p.x - bs, p.y + bob);
    ctx.lineTo(p.x + bs, p.y + bob);
    ctx.lineTo(p.x + bs * 0.4, p.y - bs * 1.1 + bob);
    ctx.lineTo(p.x - bs * 0.4, p.y - bs * 1.1 + bob);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f2e3c2';
    ctx.lineWidth = Math.max(1, bs * 0.16);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - bs * 1.1 + bob);
    ctx.lineTo(p.x, p.y - bs * 2.5 + bob);
    ctx.stroke();
    ctx.fillStyle = P.ringNext;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - bs * 2.5 + bob);
    ctx.lineTo(p.x + bs * 1.3, p.y - bs * 2.15 + bob);
    ctx.lineTo(p.x, p.y - bs * 1.8 + bob);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    return p;
  }

  /* Golden letters: glowing envelopes bobbing off the racing line. */
  function drawLetters(ctx, proj, letters, t) {
    (letters || []).forEach(function (L) {
      if (L.got) return;
      var p = proj.pt(L.x, L.z, L.alt + Math.sin(t * 2.2 + L.x * 0.01) * 5);
      if (!p || p.fwd > 2600) return;
      var s = Math.max(5, 17 * p.s);
      ctx.save();
      ctx.translate(p.x, p.y);
      var glow = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 2.1);
      glow.addColorStop(0, 'rgba(255,205,90,0.55)');
      glow.addColorStop(1, 'rgba(255,205,90,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, s * 2.1, 0, Math.PI * 2); ctx.fill();
      ctx.rotate(Math.sin(t * 1.7 + L.z * 0.01) * 0.22);
      ctx.fillStyle = '#ffd76b';
      ctx.strokeStyle = '#8a5a14'; ctx.lineWidth = Math.max(1, s * 0.09);
      ctx.beginPath(); ctx.rect(-s, -s * 0.68, s * 2, s * 1.36); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(138,90,20,0.85)';
      ctx.beginPath();
      ctx.moveTo(-s, -s * 0.68); ctx.lineTo(0, s * 0.12); ctx.lineTo(s, -s * 0.68);
      ctx.moveTo(-s, s * 0.68); ctx.lineTo(-s * 0.18, -s * 0.05);
      ctx.moveTo(s, s * 0.68); ctx.lineTo(s * 0.18, -s * 0.05);
      ctx.stroke();
      ctx.fillStyle = '#fff6d8';
      for (var i = 0; i < 4; i++) {
        var a = t * 2.6 + i * Math.PI / 2 + L.x;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * s * 1.45, Math.sin(a) * s * 1.05, Math.max(1.2, s * 0.11), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawClouds(ctx, proj, clouds, behind) {
    clouds.forEach(function (c) {
      var p = proj.pt(c.x, c.z, c.alt);
      if (!p || p.fwd > 5200) return;
      if (behind !== (p.fwd > 900)) return;
      var r = Math.min(150, c.r * p.s);
      if (r < 4) return;
      /* Wispy, not opaque: fade with closeness, and fade hard when the
         cloud sits over frame centre where rings and popups live. */
      var alpha = 0.20 * DE.clamp((p.fwd - 240) / 900, 0.25, 1);
      var centreDist = Math.hypot((p.x - W / 2) / 430, (p.y - 300) / 260);
      if (centreDist < 1) alpha *= 0.30 + 0.70 * centreDist;
      var rnd = DE.rng(c.seed);
      ctx.fillStyle = 'rgba(255,214,190,' + alpha + ')';
      for (var i = 0; i < c.puff; i++) {
        var ox = (rnd() - 0.5) * r * 1.15, oy = (rnd() - 0.5) * r * 0.30;
        ctx.beginPath();
        ctx.ellipse(p.x + ox, p.y + oy, r * (0.34 + rnd() * 0.30),
                    r * (0.14 + rnd() * 0.10), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(120,80,120,' + alpha * 0.55 + ')';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + r * 0.13, r * 0.72, r * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
      /* Ember-lit top edge keeps the dawn look at low alpha. */
      ctx.fillStyle = 'rgba(255,190,130,' + alpha * 0.8 + ')';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - r * 0.12, r * 0.55, r * 0.10, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawBirds(ctx, proj, birds, t) {
    ctx.strokeStyle = 'rgba(30,24,52,0.92)';
    ctx.fillStyle = 'rgba(30,24,52,0.92)';
    ctx.lineCap = 'round';
    birds.forEach(function (b) {
      var p = proj.pt(b.x, b.z, b.alt);
      if (!p || p.fwd > 1600) return;
      var s = Math.min(17, Math.max(3.5, 8.5 * p.s));
      var flap = Math.sin(t * 9 + b.phase) * s * 0.55;
      ctx.lineWidth = Math.max(1.6, s * 0.24);
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y - flap);
      ctx.quadraticCurveTo(p.x - s * 0.3, p.y + s * 0.2, p.x, p.y);
      ctx.quadraticCurveTo(p.x + s * 0.3, p.y + s * 0.2, p.x + s, p.y - flap);
      ctx.stroke();
      /* Small body so the silhouette reads at a glance. */
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + s * 0.06, s * 0.34, s * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawCrates(ctx, proj, crates) {
    crates.forEach(function (c) {
      var p = proj.pt(c.x, c.z, c.alt);
      if (!p) return;
      var s = Math.max(4, 11 * p.s);
      /* Little parachute over the mail crate. */
      ctx.fillStyle = '#e2703a';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - s * 1.15, s * 1.05, s * 0.42, 0, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,246,227,0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y - s * 1.1); ctx.lineTo(p.x - s * 0.4, p.y - s * 0.3);
      ctx.moveTo(p.x + s, p.y - s * 1.1); ctx.lineTo(p.x + s * 0.4, p.y - s * 0.3);
      ctx.stroke();
      ctx.fillStyle = '#a8733f';
      ctx.fillRect(p.x - s * 0.45, p.y - s * 0.3, s * 0.9, s * 0.75);
      ctx.strokeStyle = '#6e4a24';
      ctx.strokeRect(p.x - s * 0.45, p.y - s * 0.3, s * 0.9, s * 0.75);
      ctx.fillStyle = '#fff6e3';
      ctx.fillRect(p.x - s * 0.2, p.y - s * 0.12, s * 0.4, s * 0.3);
    });
  }

  function drawParticles(ctx, proj, particles) {
    particles.forEach(function (pt) {
      var p = pt.world ? proj.pt(pt.x, pt.z, pt.alt) : { x: pt.x, y: pt.y, s: 1 };
      if (!p) return;
      var r = Math.max(1, pt.size * (pt.world ? p.s : 1) * (pt.grow || 1));
      ctx.globalAlpha = DE.clamp(pt.life / pt.maxLife, 0, 1) * (pt.alpha || 1);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  /* The mail plane, chase view: cream fuselage, ember stripe, spinning
     prop blur at the nose, struts, pontoons, lit nav lights. */
  function drawPlane(ctx, plane, t, opts) {
    opts = opts || {};
    var cx = W / 2 + (opts.x || 0);
    var cy = H * 0.665 + (opts.y || 0) + Math.sin(t * 2.1) * 3 - plane.pitch * 46;
    var scale = opts.scale || 1;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(plane.bank * 0.92);
    ctx.scale(scale, scale);

    /* Soft shadow blob is skipped in the air; exhaust handled by particles. */

    /* Main wing, behind the fuselage, slight dihedral. */
    var wingG = ctx.createLinearGradient(-215, 0, 215, 0);
    wingG.addColorStop(0, '#d9c49a');
    wingG.addColorStop(0.5, P.planeBody);
    wingG.addColorStop(1, '#d9c49a');
    ctx.fillStyle = wingG;
    ctx.beginPath();
    ctx.moveTo(-218, -6); ctx.lineTo(-58, -34); ctx.lineTo(58, -34);
    ctx.lineTo(218, -6); ctx.lineTo(206, 16); ctx.lineTo(52, -6);
    ctx.lineTo(-52, -6); ctx.lineTo(-206, 16);
    ctx.closePath(); ctx.fill();
    /* Ember wingtips and aileron lines. */
    ctx.fillStyle = P.planeStripe;
    poly(ctx, [{ x: -218, y: -6 }, { x: -172, y: -14 }, { x: -164, y: 10 },
               { x: -206, y: 16 }], P.planeStripe);
    poly(ctx, [{ x: 218, y: -6 }, { x: 172, y: -14 }, { x: 164, y: 10 },
               { x: 206, y: 16 }], P.planeStripe);
    ctx.strokeStyle = 'rgba(120,84,50,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-196, 4); ctx.lineTo(-70, -16);
    ctx.moveTo(196, 4); ctx.lineTo(70, -16);
    ctx.stroke();
    ctx.fillStyle = 'rgba(138,59,42,0.85)';
    ctx.font = '700 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('EMBERLINE', -128, 2);
    ctx.fillText('DAWNPOST', 128, 2);

    /* Struts down to the pontoons. */
    ctx.strokeStyle = '#7a5a3a';
    ctx.lineWidth = 5;
    [[-96, 2, -78, 58], [-40, 6, -52, 58], [96, 2, 78, 58], [40, 6, 52, 58]]
      .forEach(function (s) {
        ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); ctx.stroke();
      });
    /* Pontoons. */
    [-66, 66].forEach(function (px) {
      var pg = ctx.createLinearGradient(px - 14, 0, px + 14, 0);
      pg.addColorStop(0, '#b98a58'); pg.addColorStop(0.5, '#e8cf9f');
      pg.addColorStop(1, '#b98a58');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(px, 66, 15, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = P.planeStripe;
      ctx.fillRect(px - 15, 52, 30, 7);
    });

    /* Tailplane and fin, nearer the camera, below the wing line. */
    ctx.fillStyle = '#e6d2a8';
    ctx.beginPath();
    ctx.moveTo(-104, 74); ctx.lineTo(-20, 58); ctx.lineTo(20, 58);
    ctx.lineTo(104, 74); ctx.lineTo(96, 90); ctx.lineTo(-96, 90);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.planeStripe;
    ctx.beginPath();
    ctx.moveTo(-7, 88); ctx.lineTo(-4, 30); ctx.quadraticCurveTo(0, 18, 9, 30);
    ctx.lineTo(12, 88);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff6e3';
    ctx.font = '700 15px Georgia, serif';
    ctx.fillText('✉', 2, 58);

    /* Fuselage: tapered body running away from the camera to the nose. */
    var bodyG = ctx.createLinearGradient(-34, 0, 34, 0);
    bodyG.addColorStop(0, '#cbb184');
    bodyG.addColorStop(0.42, P.planeBody);
    bodyG.addColorStop(0.62, '#fff3d4');
    bodyG.addColorStop(1, '#c4a878');
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.moveTo(-17, 92);
    ctx.quadraticCurveTo(-34, 30, -27, -38);
    ctx.quadraticCurveTo(-22, -84, 0, -92);
    ctx.quadraticCurveTo(22, -84, 27, -38);
    ctx.quadraticCurveTo(34, 30, 17, 92);
    ctx.quadraticCurveTo(0, 100, -17, 92);
    ctx.closePath(); ctx.fill();
    /* Ember cheatline down each flank. */
    ctx.strokeStyle = P.planeStripe;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-26, -30); ctx.quadraticCurveTo(-30, 34, -16, 86);
    ctx.moveTo(26, -30); ctx.quadraticCurveTo(30, 34, 16, 86);
    ctx.stroke();
    /* Mail roundel on the rear fuselage. */
    ctx.beginPath(); ctx.arc(0, 66, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#fff6e3'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = P.planeStripe; ctx.stroke();
    ctx.fillStyle = P.planeDark;
    ctx.font = '700 14px Georgia, serif';
    ctx.fillText('✉', 0, 71);

    /* Cockpit canopy with the pilot's silhouette inside. */
    var canG = ctx.createLinearGradient(0, -66, 0, -6);
    canG.addColorStop(0, '#bfe0f2');
    canG.addColorStop(0.5, '#5a7fa8');
    canG.addColorStop(1, '#33456e');
    ctx.fillStyle = canG;
    ctx.beginPath();
    ctx.ellipse(0, -34, 19, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(24,18,40,0.85)';
    ctx.beginPath(); ctx.arc(0, -22, 9.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -4, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(-7, -48, 5, 15, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, -34, 19, 34, 0, 0, Math.PI * 2); ctx.stroke();

    /* Engine cowling and the spinning prop blur at the nose. */
    ctx.fillStyle = P.planeDark;
    ctx.beginPath(); ctx.ellipse(0, -88, 21, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(0, -96);
    ctx.globalAlpha = 0.30;
    ctx.fillStyle = '#e8ddc4';
    ctx.beginPath(); ctx.ellipse(0, 0, 92, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#f7ecd2';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, 92, 17, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = '#5a4030';
    for (var i = 0; i < 2; i++) {
      var a = plane.propAngle + i * Math.PI;
      ctx.save();
      ctx.rotate(Math.sin(a) * 0.16);
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 46, Math.sin(a) * 3, 46, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#d9a05a';
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    /* Navigation lights: red port, green starboard, white tail. */
    var blink = (t % 1.4) < 0.9;
    [['#ff5a4a', -214, 2], ['#5aff8a', 214, 2]].forEach(function (l) {
      ctx.globalAlpha = blink ? 0.35 : 0.1;
      ctx.fillStyle = l[0];
      ctx.beginPath(); ctx.arc(l[1], l[2], 13, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(l[1], l[2], 4.5, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = '#fff6e3';
    ctx.beginPath(); ctx.arc(0, 94, 3.6, 0, Math.PI * 2); ctx.fill();

    ctx.restore();
  }

  /* Speed streaks at the frame edges when fast. */
  function drawStreaks(ctx, plane, t) {
    if (plane.speed < 62) return;
    var a = DE.clamp((plane.speed - 62) / 40, 0, 1) * 0.5;
    var rnd = DE.rng(Math.floor(t * 14) + 7);
    ctx.strokeStyle = 'rgba(255,240,214,' + a + ')';
    ctx.lineWidth = 2;
    for (var i = 0; i < 26; i++) {
      var ang = rnd() * Math.PI * 2;
      var r0 = 330 + rnd() * 260;
      var x = W / 2 + Math.cos(ang) * r0 * 1.35;
      var y = H / 2 + Math.sin(ang) * r0 * 0.8;
      var len = 26 + rnd() * 60;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len * 0.6);
      ctx.stroke();
    }
  }

  /* Full scene. Returns screen points of the current objective so the HUD
     can draw its guidance arrow. */
  function drawScene(ctx, st, t) {
    var plane = st.plane;
    var proj = makeProjector(plane);
    ctx.save();
    /* Screen shake on damage, horizon tilt against the bank. */
    if (plane.shake > 0.01) {
      ctx.translate((Math.random() - 0.5) * plane.shake * 16,
                    (Math.random() - 0.5) * plane.shake * 12);
    }
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-plane.bank * 0.52);
    ctx.translate(-W / 2, -H / 2);

    drawSky(ctx, proj, plane, t);
    drawSea(ctx, proj, plane, t);
    drawClouds(ctx, proj, st.clouds, true);

    /* Islands far to near so nearer land overlaps correctly. */
    var sorted = DE.world.islands.slice().sort(function (a, b) {
      return DE.dist2(plane.x, plane.z, b.x, b.z) -
             DE.dist2(plane.x, plane.z, a.x, a.z);
    });
    sorted.forEach(function (isl) { drawIsland(ctx, proj, isl, t); });
    drawLighthouse(ctx, proj, t);
    if (st.sortieIdx === 2 || st.screen === 'title') drawRunway(ctx, proj, t);

    var objectivePt = null;
    if (st.rings) {
      st.rings.forEach(function (ring, i) {
        var p = drawRing(ctx, proj, ring,
                         i < st.ringIdx ? 'done' : 'open', t, i === st.ringIdx);
        if (i === st.ringIdx) objectivePt = p;
      });
    }
    if (st.buoys) {
      st.buoys.forEach(function (buoy, i) {
        var p = drawBuoy(ctx, proj, buoy,
                         i < st.buoyIdx ? 'done' : 'open', t, i === st.buoyIdx);
        if (i === st.buoyIdx) objectivePt = p;
      });
    }
    if (st.sortieIdx === 2 && st.ringIdx >= (st.rings ? st.rings.length : 0)) {
      var rw = DE.world.runway;
      objectivePt = proj.pt(rw.x, rw.z - 120, rw.elev + 10);
    }
    drawLetters(ctx, proj, st.letters || [], t);
    drawCrates(ctx, proj, st.crates || []);
    drawBirds(ctx, proj, st.birds || [], t);
    drawParticles(ctx, proj, st.particles || []);
    drawClouds(ctx, proj, st.clouds, false);
    ctx.restore();

    drawStreaks(ctx, plane, t);
    if (!st.hidePlane) drawPlane(ctx, plane, t, st.planeOpts);
    return { objectivePt: objectivePt, horizon: proj.horizon, proj: proj };
  }

  DE.render = { drawScene: drawScene, drawPlane: drawPlane, makeProjector: makeProjector };
})();
