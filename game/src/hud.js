/* Dawnpost Emberline — lit instruments and every screen that is not the
   world itself: title, refit choice, victory, defeat debrief, pause, help.
   Big type throughout so the HUD reads at thumbnail size. */
(function () {
  'use strict';
  var DE = window.DE, P = DE.PAL;
  var W = DE.W, H = DE.H;

  function panel(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fillStyle = P.panel;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,107,0.45)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  function text(ctx, str, x, y, size, color, align, weight) {
    ctx.font = (weight || '700') + ' ' + size + 'px Georgia, serif';
    ctx.textAlign = align || 'center';
    ctx.fillStyle = 'rgba(10,6,24,0.55)';
    ctx.fillText(str, x + 2, y + 2);
    ctx.fillStyle = color || P.ink;
    ctx.fillText(str, x, y);
  }

  /* One round brass-rimmed gauge with a lit needle and digital readout. */
  function gauge(ctx, x, y, r, frac, label, value, color, dangerBelow) {
    ctx.save();
    var g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
    g.addColorStop(0, '#2c2450');
    g.addColorStop(1, '#171233');
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#c99a5e'; ctx.stroke();
    ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(255,220,160,0.7)';
    ctx.beginPath(); ctx.arc(x, y, r - 4, 0, Math.PI * 2); ctx.stroke();
    /* Ticks from -225deg to 45deg sweep. */
    for (var i = 0; i <= 10; i++) {
      var a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      var danger = dangerBelow !== undefined && i / 10 < dangerBelow;
      ctx.strokeStyle = danger ? P.bad : 'rgba(255,246,227,0.75)';
      ctx.lineWidth = i % 5 === 0 ? 3 : 1.6;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r - 10), y + Math.sin(a) * (r - 10));
      ctx.lineTo(x + Math.cos(a) * (r - (i % 5 === 0 ? 20 : 16)),
                 y + Math.sin(a) * (r - (i % 5 === 0 ? 20 : 16)));
      ctx.stroke();
    }
    var na = Math.PI * 0.75 + DE.clamp(frac, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = color;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(na) * r * 0.18, y - Math.sin(na) * r * 0.18);
    ctx.lineTo(x + Math.cos(na) * (r - 14), y + Math.sin(na) * (r - 14));
    ctx.stroke();
    ctx.fillStyle = '#e8cf9f';
    ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
    text(ctx, label, x, y + r * 0.52, 14, P.dim, 'center', '700');
    text(ctx, value, x, y + r + 24, 21, P.ink, 'center', '700');
    ctx.restore();
  }

  /* Compass strip across the top centre, heading bug in the middle.
     Ticks and cardinal letters scroll with the exact (unrounded) heading:
     iterate absolute 5-degree marks around the heading so marks exist at
     every heading, not only when the rounded degrees happen to align. */
  function compass(ctx, heading) {
    var cx = W / 2, y = 34, w = 430, pxPerDeg = 3.4;
    panel(ctx, cx - w / 2, y - 24, w, 52, 12);
    var deg = DE.compass(heading);
    var exact = heading * 180 / Math.PI;
    var names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S',
                  225: 'SW', 270: 'W', 315: 'NW' };
    ctx.save();
    ctx.beginPath(); ctx.rect(cx - w / 2 + 8, y - 24, w - 16, 52); ctx.clip();
    var first = Math.ceil((exact - 62) / 5) * 5;
    for (var mark = first; mark <= exact + 62; mark += 5) {
      var hd = ((mark % 360) + 360) % 360;
      var x = cx + (mark - exact) * pxPerDeg;
      var cardinal = hd % 45 === 0;
      /* Tick: small every 5, taller every 15, tallest at cardinals. */
      var tickH = cardinal ? 15 : (hd % 15 === 0 ? 11 : 7);
      ctx.fillStyle = cardinal ? P.ringNext : 'rgba(255,246,227,0.85)';
      ctx.fillRect(x - (cardinal ? 1.5 : 1), y - 19, cardinal ? 3 : 2, tickH);
      if (cardinal) {
        text(ctx, names[hd], x, y + 7, hd % 90 === 0 ? 25 : 20,
             hd === 0 ? P.ringNext : P.ink);
      } else if (hd % 30 === 0) {
        /* Two-digit tens (03, 06, 12 ...) between the cardinals. */
        var tens = String(hd / 10);
        text(ctx, (tens.length < 2 ? '0' : '') + tens, x, y + 5, 16, P.dim);
      }
    }
    ctx.restore();
    ctx.fillStyle = P.ringNext;
    ctx.beginPath();
    ctx.moveTo(cx, y - 16); ctx.lineTo(cx - 8, y - 28); ctx.lineTo(cx + 8, y - 28);
    ctx.closePath(); ctx.fill();
    text(ctx, deg + '°', cx, y + 24, 17, P.ringNext);
  }

  function objectiveArrow(ctx, st, objectivePt) {
    if (!objectivePt) return;
    var onScreen = objectivePt.x > 70 && objectivePt.x < W - 70 &&
                   objectivePt.y > 90 && objectivePt.y < H - 130;
    if (onScreen) return;
    /* Clamp an arrow to the frame edge, pointing at the objective. */
    var dx = objectivePt.x - W / 2, dy = objectivePt.y - H / 2;
    var a = Math.atan2(dy, dx);
    var x = DE.clamp(objectivePt.x, 64, W - 64);
    var y = DE.clamp(objectivePt.y, 110, H - 150);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = P.ringNext;
    ctx.strokeStyle = 'rgba(90,50,10,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(26, 0); ctx.lineTo(-14, -15); ctx.lineTo(-6, 0); ctx.lineTo(-14, 15);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  /* Chart of the archipelago: islands, objectives, golden letters and
     the plane as a heading arrow, north up. */
  function drawMinimap(ctx, st, t) {
    var x = W - 272, y = 146, w = 250, h = 184;
    panel(ctx, x, y, w, h, 14);
    text(ctx, 'EMBERLINE CHART', x + w / 2, y + 22, 15, P.dim);
    var mx = function (wx) { return x + 14 + (wx + 1650) / 3300 * (w - 28); };
    var mz = function (wz) { return y + 32 + (750 - wz) / 6750 * (h - 62); };
    ctx.save();
    ctx.beginPath(); ctx.rect(x + 8, y + 28, w - 16, h - 56); ctx.clip();
    ctx.fillStyle = 'rgba(61,74,122,0.55)';
    ctx.fillRect(x + 8, y + 28, w - 16, h - 56);
    DE.world.islands.forEach(function (isl) {
      ctx.fillStyle = isl.village ? '#4a7a52' : '#2e4a3f';
      ctx.beginPath();
      ctx.ellipse(mx(isl.x), mz(isl.z), Math.max(3, isl.r / 3300 * (w - 28)),
                  Math.max(2, isl.r / 6750 * (h - 62)), 0, 0, Math.PI * 2);
      ctx.fill();
    });
    var rw = DE.world.runway;
    ctx.strokeStyle = '#ffc46b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(mx(rw.x), mz(rw.z)); ctx.lineTo(mx(rw.x), mz(rw.z - rw.len)); ctx.stroke();
    (st.letters || []).forEach(function (L) {
      if (L.got) return;
      ctx.fillStyle = '#ffd76b';
      ctx.fillRect(mx(L.x) - 2.5, mz(L.z) - 2, 5, 4);
    });
    var objs = st.rings || st.buoys || [];
    var cur = st.rings ? st.ringIdx : st.buoyIdx;
    objs.forEach(function (o, i) {
      ctx.beginPath();
      ctx.arc(mx(o.x), mz(o.z), i === cur ? 5 + Math.sin(t * 5) * 1.4 : 3, 0, Math.PI * 2);
      ctx.fillStyle = i < cur ? '#9fe8a8' : (i === cur ? '#fff0b0' : 'rgba(255,215,107,0.65)');
      ctx.fill();
    });
    if (st.landingPhase) {
      ctx.beginPath(); ctx.arc(mx(rw.x), mz(rw.z - 120), 6 + Math.sin(t * 5) * 1.6, 0, Math.PI * 2);
      ctx.strokeStyle = '#fff0b0'; ctx.lineWidth = 2.4; ctx.stroke();
    }
    var p = st.plane;
    ctx.translate(mx(p.x), mz(p.z));
    ctx.rotate(p.heading);
    ctx.fillStyle = '#fff6e3';
    ctx.strokeStyle = '#8a3b2a'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3.5); ctx.lineTo(-6, 7);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    text(ctx, '✉ ' + (st.lettersGot || 0) + '/' + ((st.letters || []).length) + ' GOLDEN LETTERS',
         x + w / 2, y + h - 10, 15, P.ringNext);
  }

  /* Approach aid on final: localizer + glideslope diamonds, distance
     to threshold and a target speed, like a brass ILS. */
  function drawApproach(ctx, st) {
    if (!st.landingPhase) return;
    var p = st.plane, rw = DE.world.runway;
    var info = DE.world.runwayInfo(p.x, p.z);
    var dist = Math.max(0, Math.round(p.z - rw.z));
    var idealAlt = rw.elev + dist * 0.052;
    var glide = DE.clamp((p.alt - idealAlt) / 60, -1, 1);
    var loc = DE.clamp(info.lateral / 130, -1, 1);
    var x = W / 2 - 160, y = H - 166, w = 320, h = 92;
    panel(ctx, x, y, w, h, 12);
    text(ctx, 'APPROACH · ' + (dist >= 1000 ? (dist / 1000).toFixed(1) + ' km' : dist + ' m') +
              ' · target 92 kt', W / 2, y + 24, 17, P.ringNext);
    /* Localizer: diamond slides with centreline offset. */
    text(ctx, 'LOC', x + 34, y + 56, 14, P.dim);
    ctx.strokeStyle = 'rgba(255,246,227,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 70, y + 50); ctx.lineTo(x + w - 70, y + 50); ctx.stroke();
    [-0.5, 0, 0.5].forEach(function (k) {
      ctx.beginPath(); ctx.arc(W / 2 + k * (w - 140), y + 50, 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,246,227,0.7)'; ctx.fill();
    });
    ctx.save(); ctx.translate(W / 2 + loc * (w / 2 - 70), y + 50); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = Math.abs(loc) < 0.25 ? P.good : P.warn;
    ctx.fillRect(-7, -7, 14, 14); ctx.restore();
    /* Glideslope readout. */
    var gsTxt = Math.abs(glide) < 0.22 ? 'ON GLIDESLOPE' :
                (glide > 0 ? 'HIGH — ease her down' : 'LOW — add power');
    text(ctx, 'GS  ' + gsTxt, W / 2, y + 80, 16,
         Math.abs(glide) < 0.22 ? P.good : P.warn);
  }

  function drawHUD(ctx, st, scene, t) {
    var p = st.plane;
    compass(ctx, p.heading);
    drawMinimap(ctx, st, t);
    drawApproach(ctx, st);
    objectiveArrow(ctx, st, scene.objectivePt);

    /* Mission banner, top left. */
    panel(ctx, 22, 18, 372, 92, 14);
    text(ctx, st.sortie.name.toUpperCase(), 42, 52, 23, P.ringNext, 'left');
    text(ctx, st.objectiveText, 42, 84, 20, P.ink, 'left', '600');
    if (st.combo > 1) {
      text(ctx, 'COMBO ×' + st.combo, 42, 132, 26,
           'hsl(' + (44 - Math.min(30, st.combo * 4)) + ',100%,72%)', 'left');
    }

    /* Score, top right — big enough for a thumbnail. */
    panel(ctx, W - 272, 18, 250, 92, 14);
    text(ctx, 'SCORE', W - 147, 50, 17, P.dim);
    text(ctx, DE.fmt(st.score + st.sortieScore), W - 147, 92, 42, P.ink);
    if (st.sortieIdx > 0 || st.medals.length) {
      text(ctx, 'campaign ' + DE.fmt(st.score), W - 147, 132, 17, P.dim);
    }

    /* Crosswind readout under the compass. */
    var wind = st.windNow || { x: 0, z: 0 };
    var windSpd = Math.round(Math.hypot(wind.x, wind.z) * 1.94);
    if (windSpd >= 8) {
      var gusty = st.sortie.gust > 1.5;
      text(ctx, (gusty ? '⚠ CROSSWIND ' : 'WIND ') + windSpd + ' kt' +
                (wind.x > 1 ? ', pushing right' : wind.x < -1 ? ', pushing left' : ''),
           W / 2, 92, 21, gusty ? P.warn : P.dim);
    }

    /* Instruments: speed and altitude left, fuel and hull right. */
    var knots = Math.round(p.speed * 1.94);
    var feet = Math.round(p.alt * 3.28);
    gauge(ctx, 104, H - 118, 72, p.speed / 104, 'AIRSPEED',
          knots + ' kt', p.stalled ? P.bad : P.ringNext, 0.25);
    gauge(ctx, 268, H - 118, 72, p.alt / 620, 'ALTITUDE',
          DE.fmt(feet) + ' ft', '#bfe0f2');
    gauge(ctx, W - 268, H - 118, 72, p.fuel / p.fuelMax, 'FUEL',
          Math.round(p.fuel) + '', p.fuel < 18 ? P.bad : P.warn, 0.16);
    gauge(ctx, W - 104, H - 118, 72, p.hull / p.hullMax, 'HULL',
          Math.round(p.hull) + '', p.hull < 30 ? P.bad : P.good, 0.28);

    /* Throttle bar between the right gauges. */
    var tx = W / 2 - 130, ty = H - 44;
    panel(ctx, tx, ty - 24, 260, 44, 10);
    text(ctx, p.boosting ? 'BOOST!' : 'THROTTLE', tx + 16, ty + 6, 15, p.boosting ? P.warn : P.dim, 'left');
    ctx.fillStyle = 'rgba(255,246,227,0.18)';
    ctx.fillRect(tx + 104, ty - 8, 140, 14);
    var tg = ctx.createLinearGradient(tx + 104, 0, tx + 244, 0);
    tg.addColorStop(0, '#ffb35c'); tg.addColorStop(1, '#ff7a4a');
    ctx.fillStyle = tg;
    ctx.fillRect(tx + 104, ty - 8, 140 * p.throttle, 14);

    /* Warnings centre-frame. */
    if (p.stalled && (t % 0.7) < 0.45) {
      text(ctx, '⚠ STALL — NOSE DOWN, ADD POWER', W / 2, 168, 34, P.bad);
    } else if (p.fuel <= 0) {
      text(ctx, 'ENGINE OUT — GLIDE TO SAFETY', W / 2, 168, 32, P.bad);
    } else if (p.alt < 46 && p.vy < -7 && !st.landingPhase) {
      text(ctx, 'PULL UP', W / 2, 168, 34, P.warn);
    }
    if (st.message && t < st.messageUntil) {
      var fade = DE.clamp((st.messageUntil - t) / 0.5, 0, 1);
      ctx.globalAlpha = fade;
      text(ctx, st.message, W / 2, 216, 30, P.ringNext);
      ctx.globalAlpha = 1;
    }

    /* Score popups float up and fade. */
    st.popups.forEach(function (pop) {
      ctx.globalAlpha = DE.clamp(pop.life / pop.maxLife, 0, 1);
      text(ctx, pop.text, pop.x, pop.y, pop.size || 30, pop.color || P.ringNext);
      ctx.globalAlpha = 1;
    });

    if (st.muted) text(ctx, 'MUTED (M)', W - 60, H - 216, 16, P.dim, 'right');
  }

  /* ---------- screens ---------- */

  function dim(ctx, alpha) {
    ctx.fillStyle = 'rgba(12,8,28,' + alpha + ')';
    ctx.fillRect(0, 0, W, H);
  }

  function drawTitle(ctx, st, t) {
    dim(ctx, 0.22);
    text(ctx, '✉  DAWNPOST', W / 2, 128, 76, P.ink);
    text(ctx, 'E M B E R L I N E', W / 2, 188, 54, P.ringNext);
    text(ctx, 'Fly the dawn mail over the Emberline islands — rings, cargo, and one storm landing.',
         W / 2, 232, 23, P.ink, 'center', '600');
    panel(ctx, W / 2 - 430, 262, 860, 196, 18);
    var lines = [
      ['1  DAWN RINGS', 'Thread 8 glowing rings — centred passes build combo'],
      ['2  CARGO RUN', 'Drop mail crates (SPACE) onto the buoy targets'],
      ['3  STORM LANDING', 'Gusty crosswind, 4 rings, then grease the runway']
    ];
    lines.forEach(function (l, i) {
      text(ctx, l[0], W / 2 - 396, 312 + i * 52, 25, P.ringNext, 'left');
      text(ctx, l[1], W / 2 - 396 + 300, 312 + i * 52, 21, P.ink, 'left', '600');
    });
    text(ctx, 'Refit your plane between sorties. Medals for every dawn run.',
         W / 2, 442, 19, P.dim, 'center', '600');
    var pulse = 0.72 + 0.28 * Math.sin(t * 3.2);
    ctx.globalAlpha = pulse;
    text(ctx, 'PRESS ENTER OR CLICK TO FLY', W / 2, 528, 36, P.ringNext);
    ctx.globalAlpha = 1;
    text(ctx, 'W/S throttle · Arrows pitch/roll · SPACE drop · SHIFT boost · P pause · H help · M mute',
         W / 2, 576, 21, P.ink, 'center', '600');
    text(ctx, 'Chase the golden letters ✉ off the racing line. Watch fuel, hull and the stall.',
         W / 2, 606, 19, P.dim, 'center', '600');
  }

  function drawRefit(ctx, st, t) {
    dim(ctx, 0.45);
    text(ctx, st.lastSortieName + ' COMPLETE', W / 2, 108, 44, P.ink);
    text(ctx, 'Sortie score ' + DE.fmt(st.lastSortieScore) + '   ·   Medal: ' +
              st.lastMedal + '   ·   Campaign ' + DE.fmt(st.score),
         W / 2, 152, 26, P.ringNext, 'center', '600');
    text(ctx, 'CHOOSE ONE REFIT — it stays fitted for the rest of the campaign',
         W / 2, 208, 24, P.ink);
    DE.missions.REFITS.forEach(function (refit, i) {
      var x = 120 + i * 360, y = 248, w = 320, h = 300;
      var owned = st.refits[refit.id];
      var hover = st.refitHover === i;
      panel(ctx, x, y, w, h, 20);
      if (hover && !owned) {
        ctx.strokeStyle = P.ringNext; ctx.lineWidth = 4;
        ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
      }
      ctx.globalAlpha = owned ? 0.45 : 1;
      text(ctx, refit.icon, x + w / 2, y + 92, 62, P.ringNext);
      text(ctx, refit.name, x + w / 2, y + 148, 27, P.ink);
      /* Wrap the description by hand into short lines. */
      var words = refit.desc.split(' '), line = '', ly = y + 192;
      words.forEach(function (word) {
        if ((line + ' ' + word).length > 30) {
          text(ctx, line, x + w / 2, ly, 19, P.dim, 'center', '600');
          ly += 27; line = word;
        } else line = line ? line + ' ' + word : word;
      });
      if (line) text(ctx, line, x + w / 2, ly, 19, P.dim, 'center', '600');
      text(ctx, owned ? 'ALREADY FITTED' : 'PRESS ' + (i + 1) + ' OR CLICK',
           x + w / 2, y + h - 28, 20, owned ? P.dim : P.ringNext);
      ctx.globalAlpha = 1;
    });
    text(ctx, 'Next: ' + DE.missions.SORTIES[st.sortieIdx].name + ' — ' +
              DE.missions.SORTIES[st.sortieIdx].brief,
         W / 2, 612, 21, P.ink, 'center', '600');
  }

  function medalBadge(ctx, x, y, medal) {
    var colors = { Gold: '#ffd76b', Silver: '#dfe6f2', Bronze: '#e09a5c' };
    ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fillStyle = colors[medal] || 'rgba(255,246,227,0.25)';
    ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(90,50,10,0.7)'; ctx.stroke();
    text(ctx, medal === '—' ? '·' : '★', x, y + 9, 26, '#5a3a10');
  }

  function drawVictory(ctx, st, t) {
    dim(ctx, 0.38);
    text(ctx, '✉  THE DAWN POST IS DELIVERED', W / 2, 118, 52, P.ringNext);
    text(ctx, st.landingNote || 'Every island wakes to its mail, on time.',
         W / 2, 164, 24, P.ink, 'center', '600');
    panel(ctx, W / 2 - 380, 196, 760, 300, 20);
    DE.missions.SORTIES.forEach(function (sortie, i) {
      var y = 262 + i * 78;
      medalBadge(ctx, W / 2 - 300, y - 10, st.medals[i] || '—');
      text(ctx, sortie.name, W / 2 - 252, y, 26, P.ink, 'left');
      text(ctx, (st.medals[i] || '—') + '  ·  ' + DE.fmt(st.sortieScores[i] || 0),
           W / 2 + 330, y, 26, P.ringNext, 'right');
    });
    text(ctx, 'LANDING: ' + (st.landingGrade || '—').toUpperCase(),
         W / 2, 478, 24, P.good);
    text(ctx, 'CAMPAIGN SCORE  ' + DE.fmt(st.score), W / 2, 562, 46, P.ink);
    var pulse = 0.72 + 0.28 * Math.sin(t * 3.2);
    ctx.globalAlpha = pulse;
    text(ctx, 'PRESS ENTER TO FLY THE DAWN AGAIN', W / 2, 626, 28, P.ringNext);
    ctx.globalAlpha = 1;
  }

  function drawDefeat(ctx, st, t) {
    dim(ctx, 0.5);
    text(ctx, 'THE MAIL GOES DOWN', W / 2, 150, 58, P.bad);
    panel(ctx, W / 2 - 420, 196, 840, 250, 20);
    text(ctx, 'WHAT HAPPENED', W / 2, 252, 22, P.dim);
    /* Wrap the debrief. */
    var words = (st.defeatReason || '').split(' '), line = '', ly = 302;
    words.forEach(function (word) {
      if ((line + ' ' + word).length > 52) {
        text(ctx, line, W / 2, ly, 27, P.ink, 'center', '600');
        ly += 38; line = word;
      } else line = line ? line + ' ' + word : word;
    });
    if (line) text(ctx, line, W / 2, ly, 27, P.ink, 'center', '600');
    text(ctx, st.sortie.name + '   ·   Score ' + DE.fmt(st.score + st.sortieScore),
         W / 2, 416, 25, P.ringNext, 'center', '600');
    var pulse = 0.72 + 0.28 * Math.sin(t * 3.2);
    ctx.globalAlpha = pulse;
    text(ctx, 'PRESS R TO RETRY THE SORTIE  ·  ENTER FOR A NEW CAMPAIGN',
         W / 2, 540, 28, P.ringNext);
    ctx.globalAlpha = 1;
  }

  function drawPause(ctx) {
    dim(ctx, 0.45);
    text(ctx, 'PAUSED', W / 2, 320, 56, P.ink);
    text(ctx, 'P or Enter to resume · R restart sortie · H help', W / 2, 372, 24,
         P.dim, 'center', '600');
  }

  function drawHelp(ctx) {
    dim(ctx, 0.55);
    panel(ctx, W / 2 - 430, 92, 860, 536, 20);
    text(ctx, 'HOW TO FLY THE DAWNPOST', W / 2, 152, 36, P.ringNext);
    var rows = [
      ['W / S', 'Throttle up / down — fuel burn follows the throttle'],
      ['Up / Down', 'Pitch: climb trades speed, dive buys it back'],
      ['Left / Right, A / D', 'Roll into a bank; bank turns the nose'],
      ['Mouse hold', 'Steer toward the pointer while held'],
      ['SPACE', 'Drop a mail crate (Cargo Run) — lead the buoy'],
      ['SHIFT', 'Ember boost — fast, but drinks fuel'],
      ['Golden letters', 'Fly through ✉ for +150 and a splash of fuel'],
      ['P · R · H · M', 'Pause · restart sortie · help · mute'],
      ['', ''],
      ['Watch for', 'Stall below 50 kt · birds · gusts · crosswind drift'],
      ['Landing', 'Line up on the lit strip, slow and shallow, wings level']
    ];
    rows.forEach(function (row, i) {
      var y = 200 + i * 40;
      if (row[0]) text(ctx, row[0], W / 2 - 392, y, 23, P.ringNext, 'left');
      text(ctx, row[1], W / 2 - 180, y, 22, P.ink, 'left', '600');
    });
    text(ctx, 'Press H or Enter to return', W / 2, 604, 21, P.dim, 'center', '600');
  }

  DE.hud = {
    drawHUD: drawHUD,
    drawTitle: drawTitle,
    drawRefit: drawRefit,
    drawVictory: drawVictory,
    drawDefeat: drawDefeat,
    drawPause: drawPause,
    drawHelp: drawHelp,
    panel: panel,
    text: text
  };
})();
