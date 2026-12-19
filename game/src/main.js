/* Dawnpost Emberline — game state, sortie logic and the main loop.
   Screens: title → flying → refit → flying → victory / defeat, with
   pause and help overlays. ?shot=flight|title|landing|victory|defeat|refit
   freezes a deterministic rich scene for screenshots, no input needed. */
(function () {
  'use strict';
  var DE = window.DE;
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var statusEl = document.getElementById('status');

  var shot = null;
  try {
    shot = new URLSearchParams(window.location.search).get('shot');
  } catch (e) { shot = null; }
  if (shot) document.body.className = 'shot';

  var st = null;
  var time = 0;
  var birdTimer = 5, gustTimer = 4, exhaustAcc = 0, stallBeep = 0;

  function freshState() {
    return {
      screen: 'title', paused: false, help: false, muted: false,
      plane: null, sortie: DE.missions.SORTIES[0], sortieIdx: 0,
      rings: null, ringIdx: 0, buoys: null, buoyIdx: 0,
      crates: [], cratesLeft: 0, dropCooldown: 0,
      letters: [], lettersGot: 0,
      birds: [], clouds: DE.world.makeClouds(), particles: [], popups: [],
      score: 0, sortieScore: 0, sortieScores: [], medals: [],
      combo: 0, comboTimer: 0,
      refits: { tank: false, hull: false, prop: false },
      refitHover: -1,
      objectiveText: '', message: '', messageUntil: 0,
      windNow: { x: 0, z: 0 }, landingPhase: false,
      lastSortieName: '', lastSortieScore: 0, lastMedal: '—',
      landingGrade: '', landingNote: '', defeatReason: '',
      hidePlane: false, planeOpts: null
    };
  }

  function say(msg) { if (statusEl) statusEl.textContent = msg; }
  function message(msg, secs) {
    st.message = msg;
    st.messageUntil = time + (secs || 2.6);
    say(msg);
  }
  function popup(textStr, x, y, color, size) {
    st.popups.push({ text: textStr, x: x, y: y, color: color,
                     size: size || 32, life: 1.5, maxLife: 1.5 });
  }
  function burst(x, z, alt, color, n, speed, size, alpha) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      st.particles.push({
        world: true, x: x, z: z, alt: alt,
        vx: Math.cos(a) * speed * Math.random(),
        vz: Math.sin(a) * speed * Math.random(),
        vy: (Math.random() - 0.3) * speed,
        size: size * (0.6 + Math.random() * 0.8),
        color: color, alpha: alpha || 1,
        life: 0.9 + Math.random() * 0.7, maxLife: 1.4
      });
    }
  }

  function startSortie(idx) {
    st.sortieIdx = idx;
    st.sortie = DE.missions.SORTIES[idx];
    st.plane = DE.flight.newPlane(st.refits);
    if (st.refits.hull) st.plane.hull = st.plane.hullMax;
    st.sortieScore = 0;
    st.combo = 0; st.comboTimer = 0;
    st.crates = []; st.birds = []; st.particles = []; st.popups = [];
    st.letters = DE.missions.letterCourse(st.sortie.id);
    st.lettersGot = 0;
    st.landingPhase = false;
    st.rings = null; st.buoys = null;
    if (st.sortie.kind === 'rings' || st.sortie.kind === 'landing') {
      st.rings = DE.missions.ringCourse(st.sortie.id);
      st.ringIdx = 0;
    }
    if (st.sortie.kind === 'cargo') {
      st.buoys = DE.missions.buoyCourse();
      st.buoyIdx = 0;
      st.cratesLeft = st.buoys.length + 3;
    }
    st.screen = 'flying';
    st.paused = false;
    updateObjective();
    message(st.sortie.name + ' — ' + st.sortie.brief, 4.2);
    say(st.sortie.name + '. ' + st.sortie.brief);
  }

  function newCampaign() {
    var keepMuted = st ? st.muted : false;
    st = freshState();
    st.muted = keepMuted;
    startSortie(0);
  }

  function updateObjective() {
    if (st.sortie.kind === 'rings') {
      st.objectiveText = 'Ring ' + Math.min(st.ringIdx + 1, st.rings.length) +
                         ' of ' + st.rings.length + ' — centre it for combo';
    } else if (st.sortie.kind === 'cargo') {
      st.objectiveText = 'Buoy ' + Math.min(st.buoyIdx + 1, st.buoys.length) +
                         ' of ' + st.buoys.length + ' · crates left ' + st.cratesLeft;
    } else if (st.ringIdx < st.rings.length) {
      st.objectiveText = 'Storm ring ' + (st.ringIdx + 1) + ' of ' + st.rings.length;
    } else {
      st.objectiveText = 'Line up on the lit runway — slow, shallow, wings level';
    }
  }

  function completeSortie() {
    var medal = DE.missions.medalFor(st.sortie, st.sortieScore);
    st.medals[st.sortieIdx] = medal;
    st.sortieScores[st.sortieIdx] = st.sortieScore;
    st.lastSortieName = st.sortie.name;
    st.lastSortieScore = st.sortieScore;
    st.lastMedal = medal;
    st.score += st.sortieScore;
    st.sortieScore = 0;
    DE.audio.fanfare();
    if (st.sortieIdx >= 2) {
      st.screen = 'victory';
      confetti();
      say('Campaign complete. Score ' + st.score);
    } else {
      st.sortieIdx += 1;
      st.screen = 'refit';
      say(st.lastSortieName + ' complete, ' + medal + ' medal. Choose a refit.');
    }
  }

  function defeat(reason) {
    if (st.screen !== 'flying') return;
    st.defeatReason = reason;
    st.screen = 'defeat';
    DE.audio.crash();
    burst(st.plane.x, st.plane.z, Math.max(6, st.plane.alt), '#ffb35c', 40, 26, 7);
    burst(st.plane.x, st.plane.z, Math.max(6, st.plane.alt), '#5a5470', 30, 16, 11, 0.7);
    say('Sortie lost. ' + reason);
  }

  function confetti() {
    var colors = ['#ffd76b', '#ff8a5c', '#9fe8a8', '#bfe0f2', '#ff9ecb'];
    for (var i = 0; i < 130; i++) {
      st.particles.push({
        world: false, x: Math.random() * DE.W, y: -30 - Math.random() * 380,
        vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 130,
        size: 4 + Math.random() * 5, color: colors[i % colors.length],
        life: 3.4, maxLife: 3.4
      });
    }
  }

  /* ---------- per-frame updates ---------- */

  function updateWind(dt) {
    var base = st.sortie.wind, g = st.sortie.gust;
    st.windNow = {
      x: base.x + Math.sin(time * 0.7) * g + Math.sin(time * 2.3) * g * 0.45,
      z: base.z + Math.cos(time * 0.53) * g * 0.6
    };
    if (g > 1.5) {
      gustTimer -= dt;
      if (gustTimer <= 0) {
        gustTimer = 3.5 + Math.random() * 4;
        st.plane.shake = Math.min(1, st.plane.shake + 0.55);
        st.plane.bank += (Math.random() - 0.5) * 0.34;
        message('⚠ GUST — hold her steady!', 1.6);
        if (Math.random() < 0.4 && DE.flight.damage(st.plane, 3)) {
          defeat('Storm gusts shook the airframe apart over the Emberline. The hull gave up before the runway did.');
        }
      }
    }
  }

  function updateRings() {
    if (!st.rings || st.ringIdx >= st.rings.length) return;
    var ring = st.rings[st.ringIdx], p = st.plane;
    var horiz = Math.sqrt(DE.dist2(p.x, p.z, ring.x, ring.z));
    var altDiff = Math.abs(p.alt - ring.alt);
    if (horiz < 46 && altDiff < 38) {
      var offset = Math.sqrt(horiz * horiz + altDiff * altDiff);
      var centred = offset < 30;
      st.combo = centred ? st.combo + 1 : 1;
      st.comboTimer = 9;
      var mult = Math.min(st.combo, 5);
      var points = Math.round((170 + Math.max(0, 130 - offset * 2.4)) * mult);
      st.sortieScore += points;
      DE.audio.ring(st.combo);
      burst(ring.x, ring.z, ring.alt, '#ffd76b', 26, 20, 6);
      popup((centred ? 'CENTRED! +' : '+') + points, DE.W / 2, 300,
            centred ? '#fff0b0' : DE.PAL.ink, centred ? 40 : 32);
      if (st.combo > 1) popup('COMBO ×' + mult, DE.W / 2, 344, '#ffb35c', 28);
      st.ringIdx += 1;
      if (st.ringIdx >= st.rings.length) {
        if (st.sortie.kind === 'landing') {
          st.landingPhase = true;
          message('Rings done — line up on the lit runway. Slow, shallow, wings level.', 4);
          updateObjective();
        } else {
          st.sortieScore += Math.round(st.plane.fuel * 2 + st.plane.hull * 2);
          message('Course complete — fuel and hull bonus added.', 3);
          completeSortie();
        }
      } else {
        updateObjective();
      }
    }
  }

  function updateLetters() {
    var p = st.plane;
    (st.letters || []).forEach(function (L) {
      if (L.got) return;
      var d = Math.sqrt(DE.dist2(p.x, p.z, L.x, L.z));
      if (d < 52 && Math.abs(p.alt - L.alt) < 42) {
        L.got = true;
        st.lettersGot += 1;
        st.sortieScore += 150;
        p.fuel = Math.min(p.fuelMax, p.fuel + 4);
        DE.audio.letter();
        burst(L.x, L.z, L.alt, '#ffd76b', 30, 18, 6);
        popup('✉ GOLDEN LETTER +150', DE.W / 2, 300, '#ffd76b', 34);
        if (st.lettersGot >= st.letters.length) {
          st.sortieScore += 300;
          message('Every golden letter collected — +300 bonus!', 3);
        }
      }
    });
  }

  function dropCrate() {
    if (st.sortie.kind !== 'cargo' || st.dropCooldown > 0) return;
    if (st.cratesLeft <= 0) { message('No crates left!', 1.8); return; }
    var p = st.plane;
    st.cratesLeft -= 1;
    st.dropCooldown = 0.85;
    st.crates.push({
      x: p.x, z: p.z, alt: p.alt - 4,
      vx: Math.sin(p.heading) * p.speed, vz: -Math.cos(p.heading) * p.speed,
      vy: p.vy
    });
    DE.audio.drop();
    updateObjective();
  }

  function updateCrates(dt) {
    for (var i = st.crates.length - 1; i >= 0; i--) {
      var c = st.crates[i];
      c.vy -= 26 * dt;
      /* Parachute drag bleeds forward speed — lead less from high up. */
      c.vx *= Math.exp(-0.55 * dt);
      c.vz *= Math.exp(-0.55 * dt);
      c.x += (c.vx + st.windNow.x * 0.6) * dt;
      c.z += (c.vz + st.windNow.z * 0.6) * dt;
      c.alt += c.vy * dt;
      if (c.alt <= 1) {
        st.crates.splice(i, 1);
        burst(c.x, c.z, 3, '#dfe9ff', 22, 15, 6, 0.9);
        var buoy = st.buoys && st.buoys[st.buoyIdx];
        if (buoy) {
          var d = Math.sqrt(DE.dist2(c.x, c.z, buoy.x, buoy.z));
          if (d < 105) {
            var points = Math.round(Math.max(120, 460 - d * 3.6));
            st.sortieScore += points;
            DE.audio.splash(true);
            popup((d < 30 ? 'BULLSEYE! +' : 'Delivered +') + points,
                  DE.W / 2, 300, d < 30 ? '#fff0b0' : DE.PAL.good, 38);
            st.buoyIdx += 1;
            if (st.buoyIdx >= st.buoys.length) {
              st.sortieScore += Math.round(st.plane.fuel * 2 + st.plane.hull * 2);
              completeSortie();
              return;
            }
          } else {
            DE.audio.splash(false);
            message('Splash — ' + Math.round(d) + ' m from the buoy. Lead the drop less.', 2.4);
          }
        }
        if (st.cratesLeft <= 0 && st.crates.length === 0 &&
            st.buoyIdx < st.buoys.length) {
          message('Out of crates — heading home with what was delivered.', 3);
          completeSortie();
          return;
        }
        updateObjective();
      }
    }
  }

  function updateBirds(dt) {
    birdTimer -= dt;
    if (birdTimer <= 0) {
      birdTimer = 7 + Math.random() * 6;
      var p = st.plane;
      var bx = p.x + Math.sin(p.heading) * 620 + (Math.random() - 0.5) * 320;
      var bz = p.z - Math.cos(p.heading) * 620 + (Math.random() - 0.5) * 320;
      for (var i = 0; i < 6; i++) {
        st.birds.push({ x: bx + (i % 3 - 1) * 26, z: bz + Math.floor(i / 3) * 30,
                        alt: p.alt + (Math.random() - 0.5) * 36,
                        phase: Math.random() * 6, vx: -7 - Math.random() * 5 });
      }
    }
    for (var j = st.birds.length - 1; j >= 0; j--) {
      var b = st.birds[j];
      b.x += b.vx * dt;
      b.z += 4 * dt;
      var d2 = DE.dist2(b.x, b.z, st.plane.x, st.plane.z);
      if (d2 < 340 && Math.abs(b.alt - st.plane.alt) < 16) {
        st.birds.splice(j, 1);
        DE.audio.bird();
        burst(st.plane.x, st.plane.z, st.plane.alt, '#e8ddc4', 16, 14, 5);
        message('Bird strike! Hull damaged.', 2.2);
        if (DE.flight.damage(st.plane, 13)) {
          defeat('A bird strike finished a hull that was already hanging together on hope and rivets.');
          return;
        }
      } else if (d2 > 2600 * 2600) {
        st.birds.splice(j, 1);
      }
    }
  }

  function updateTouchdown() {
    var p = st.plane;
    var ground = DE.world.groundHeightAt(p.x, p.z);
    if (p.alt > ground + 2.5) return;
    var rw = DE.world.runwayInfo(p.x, p.z);
    if (st.landingPhase && rw.onStrip && ground >= DE.world.runway.elev - 2) {
      var result = DE.missions.gradeLanding(p);
      st.landingGrade = result.grade;
      st.landingNote = result.note;
      if (result.grade === 'Crash') {
        defeat(result.note + ' The storm landing beat you at the last metre.');
        return;
      }
      p.landed = true;
      st.sortieScore += result.points +
        Math.round(p.fuel * 2 + p.hull * 2);
      popup(result.grade.toUpperCase() + ' LANDING +' + result.points,
            DE.W / 2, 300, DE.PAL.good, 42);
      message(result.note, 4);
      completeSortie();
      return;
    }
    if (ground > 3) {
      defeat('You flew into the island at ' + Math.round(p.speed * 1.94) +
             ' kt. The Emberline hills are unmarked and unforgiving.');
      return;
    }
    /* Water: a gentle touch skips and damages; anything else ditches. */
    if (p.fuel <= 0) {
      defeat('Out of fuel, you ditched in the dawn sea. The throttle is thirsty — ease off between objectives.');
      return;
    }
    if (p.vy > -6.5 && p.speed < 62 && Math.abs(p.bank) < 0.35) {
      p.alt = 9; p.vy = 7; p.pitch = Math.max(p.pitch, 0.12);
      DE.audio.thud();
      burst(p.x, p.z, 3, '#dfe9ff', 34, 22, 7, 0.95);
      message('Hard water touch — hull damaged, climb away!', 2.4);
      if (DE.flight.damage(p, 19)) {
        defeat('One water touch too many: the pontoons tore away and the mail went swimming.');
      }
    } else {
      defeat('You hit the sea at ' + Math.round(p.speed * 1.94) +
             ' kt with the nose ' + (p.vy < -9 ? 'dropping fast' : 'banked over') +
             '. The dawn route ends in spray.');
    }
  }

  function updateParticles(dt) {
    for (var i = st.particles.length - 1; i >= 0; i--) {
      var pt = st.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { st.particles.splice(i, 1); continue; }
      if (pt.world) {
        pt.x += (pt.vx || 0) * dt;
        pt.z += (pt.vz || 0) * dt;
        pt.alt += (pt.vy || 0) * dt;
        pt.vy -= 6 * dt;
      } else {
        pt.x += (pt.vx || 0) * dt + Math.sin(time * 3 + i) * 22 * dt;
        pt.y += (pt.vy || 0) * dt;
      }
    }
    for (var j = st.popups.length - 1; j >= 0; j--) {
      st.popups[j].life -= dt;
      st.popups[j].y -= 34 * dt;
      if (st.popups[j].life <= 0) st.popups.splice(j, 1);
    }
  }

  function updateFlying(dt) {
    var input = DE.input;
    if (input.hit('Space')) dropCrate();
    st.dropCooldown = Math.max(0, st.dropCooldown - dt);
    updateWind(dt);
    var controls = input.flightControls();
    var ev = DE.flight.step(st.plane, controls, st.windNow, st.refits, dt);
    if (ev.stalled) {
      stallBeep -= dt;
      if (stallBeep <= 0) { stallBeep = 0.55; DE.audio.stall(); }
    }
    if (st.comboTimer > 0) {
      st.comboTimer -= dt;
      if (st.comboTimer <= 0) st.combo = 0;
    }
    /* Exhaust puffs, damage smoke, low spray. */
    exhaustAcc += dt * (6 + st.plane.throttle * 22);
    while (exhaustAcc > 1) {
      exhaustAcc -= 1;
      var p = st.plane;
      st.particles.push({
        world: true, x: p.x - Math.sin(p.heading) * 14,
        z: p.z + Math.cos(p.heading) * 14, alt: p.alt - 2,
        vx: -Math.sin(p.heading) * 9, vz: Math.cos(p.heading) * 9, vy: 1.5,
        size: 4.5, grow: 1.6,
        color: p.hull < 45 ? '#4a4458' : '#cfc4ae',
        alpha: p.hull < 45 ? 0.75 : 0.32, life: 0.8, maxLife: 0.8
      });
    }
    /* Wingtip vapour when banked hard or boosting. */
    if (Math.abs(st.plane.bank) > 0.42 || st.plane.boosting) {
      var pp = st.plane;
      [-1, 1].forEach(function (side) {
        var lx = Math.cos(pp.heading) * side * 30, lz = Math.sin(pp.heading) * side * 30;
        st.particles.push({
          world: true, x: pp.x + lx, z: pp.z + lz,
          alt: pp.alt - Math.sin(pp.bank) * side * 9,
          vx: -Math.sin(pp.heading) * 6, vz: Math.cos(pp.heading) * 6, vy: -0.5,
          size: 5, grow: 1.9, color: pp.boosting ? '#ffb35c' : '#fff6e3',
          alpha: 0.5, life: 0.85, maxLife: 0.85
        });
      });
    }
    if (st.plane.alt < 26 && DE.world.groundHeightAt(st.plane.x, st.plane.z) <= 3 &&
        Math.random() < 0.5) {
      burst(st.plane.x, st.plane.z, 2, '#dfe9ff', 3, 13, 6, 0.8);
    }
    updateLetters();
    updateRings();
    if (st.screen !== 'flying') return;
    updateCrates(dt);
    if (st.screen !== 'flying') return;
    updateBirds(dt);
    if (st.screen !== 'flying') return;
    updateTouchdown();
    DE.audio.update(st.plane.throttle, st.plane.speed, st.screen === 'flying');
  }

  function updateAmbient(dt) {
    st.clouds.forEach(function (c) {
      c.x += 3.2 * dt;
      if (c.x > 2800) c.x = -2800;
      if (st.plane && c.z > st.plane.z + 900) c.z -= 6800;
      if (st.plane && c.z < st.plane.z - 6800) c.z += 6800;
    });
    updateParticles(dt);
  }

  /* ---------- input routing per screen ---------- */

  function chooseRefit(i) {
    var refit = DE.missions.REFITS[i];
    if (!refit || st.refits[refit.id]) return;
    st.refits[refit.id] = true;
    DE.audio.click();
    message(refit.name + ' fitted.', 2);
    startSortie(st.sortieIdx);
  }

  function handleInput() {
    var input = DE.input;
    if (input.hit('KeyM')) {
      st.muted = DE.audio.toggleMute();
      message(st.muted ? 'Sound off' : 'Sound on', 1.2);
    }
    if (input.hit('KeyH')) st.help = !st.help;
    if (st.help) {
      if (input.hit('Enter')) st.help = false;
      return;
    }
    if (st.screen === 'title') {
      if (input.hit('Enter') || input.hit('Space') || input.hit('Mouse')) {
        DE.audio.ensure(); DE.audio.click();
        newCampaign();
      }
    } else if (st.screen === 'flying') {
      if (input.hit('KeyP')) st.paused = !st.paused;
      if (st.paused && input.hit('Enter')) st.paused = false;
      if (input.hit('KeyR')) startSortie(st.sortieIdx);
    } else if (st.screen === 'refit') {
      if (input.hit('Digit1')) chooseRefit(0);
      if (input.hit('Digit2')) chooseRefit(1);
      if (input.hit('Digit3')) chooseRefit(2);
      var m = input.mouse;
      st.refitHover = -1;
      for (var i = 0; i < 3; i++) {
        var x = (120 + i * 360) / DE.W, w = 320 / DE.W;
        if (m.x > x && m.x < x + w && m.y > 248 / DE.H && m.y < 548 / DE.H) {
          st.refitHover = i;
        }
      }
      if (input.hit('Mouse') && st.refitHover >= 0) chooseRefit(st.refitHover);
    } else if (st.screen === 'victory') {
      if (input.hit('Enter') || input.hit('Mouse')) newCampaign();
    } else if (st.screen === 'defeat') {
      if (input.hit('KeyR')) startSortie(st.sortieIdx);
      else if (input.hit('Enter') || input.hit('Mouse')) newCampaign();
    }
  }

  /* ---------- screenshot poses ---------- */

  function scenicPlane(x, z, alt, heading, bank, speed, throttle) {
    var p = DE.flight.newPlane(st.refits);
    p.x = x; p.z = z; p.alt = alt; p.heading = heading; p.bank = bank;
    p.speed = speed; p.throttle = throttle; p.pitch = 0.03;
    p.propAngle = 0.7;
    return p;
  }

  function applyShot(name) {
    st = freshState();
    time = 12.34;
    if (name === 'title') {
      st.screen = 'title';
      st.plane = scenicPlane(-40, -80, 205, 0.06, 0.22, 58, 0.66);
      st.rings = DE.missions.ringCourse(1);
      st.ringIdx = 0;
      st.letters = DE.missions.letterCourse(1);
      st.planeOpts = { y: 128, scale: 0.82 };
    } else if (name === 'landing') {
      st.screen = 'flying';
      st.sortieIdx = 2; st.sortie = DE.missions.SORTIES[2];
      /* Storm rings already threaded: none left to draw, so no completed
         ring halo hangs over the approach — the runway is the subject. */
      st.rings = []; st.ringIdx = 0;
      st.landingPhase = true;
      /* Close and low on final, offset left of centreline and correcting
         right, so the lit strip runs big up the centre-right of frame. */
      st.plane = scenicPlane(110, -4820, 70, 0.055, -0.16, 47, 0.34);
      st.plane.pitch = -0.06; st.plane.vy = -3.4;
      st.plane.fuel = 41; st.plane.hull = 76;
      st.letters = DE.missions.letterCourse(3); st.lettersGot = 2;
      st.letters[0].got = true; st.letters[1].got = true;
      st.score = 3120; st.sortieScore = 1480; st.combo = 0;
      st.windNow = { x: 11.5, z: -2 };
      st.objectiveText = 'Line up on the lit runway — slow, shallow, wings level';
      st.message = '⚠ GUST — hold her steady!';
      st.messageUntil = time + 99;
    } else if (name === 'victory') {
      st.screen = 'victory';
      st.sortieIdx = 2; st.sortie = DE.missions.SORTIES[2];
      /* High over the sea south of Emberwick, nose north-east toward the
         sun: dawn sky, glitter path and islands frame the panel instead
         of one island filling the background. Plane sits low and small. */
      st.plane = scenicPlane(-120, -250, 260, 0.34, 0.18, 54, 0.5);
      st.planeOpts = { y: 196, scale: 0.7 };
      st.medals = ['Gold', 'Silver', 'Gold'];
      st.sortieScores = [2740, 1830, 2510];
      st.score = 7080;
      st.landingGrade = 'Greased';
      st.landingNote = 'A greased landing. The dawn post arrives without a wrinkle.';
      confetti();
      st.particles.forEach(function (pt) { pt.y = Math.random() * 620; });
    } else if (name === 'defeat') {
      st.screen = 'defeat';
      st.sortieIdx = 1; st.sortie = DE.missions.SORTIES[1];
      st.plane = scenicPlane(-160, -1900, 60, 0.3, 0.52, 38, 0.1);
      st.plane.hull = 12; st.plane.fuel = 0;
      st.score = 2140; st.sortieScore = 640;
      st.defeatReason = 'Out of fuel after a long full-throttle climb, you ditched ' +
        'in the dawn sea short of the buoy. Ease the throttle between objectives ' +
        'and the gauge lasts the whole run.';
      burst(st.plane.x, st.plane.z, 40, '#5a5470', 26, 13, 11, 0.65);
    } else if (name === 'refit') {
      st.screen = 'refit';
      st.sortieIdx = 1;
      st.plane = scenicPlane(0, -900, 220, 0.1, 0.18, 56, 0.6);
      st.lastSortieName = 'Sortie 1 — Dawn Rings';
      st.lastSortieScore = 2380; st.lastMedal = 'Silver'; st.score = 2380;
      st.refitHover = 2;
    } else { /* flight — the cover shot */
      st.screen = 'flying';
      st.sortieIdx = 0; st.sortie = DE.missions.SORTIES[0];
      st.rings = DE.missions.ringCourse(1); st.ringIdx = 1;
      /* Halfway to ring 2 on its exact bearing, so the next ring looms
         large at frame centre with Emberwick village lower-left and the
         lighthouse (beam sweeping right) mid-right. */
      st.plane = scenicPlane(-100, -470, 216, -0.31, -0.34, 66, 0.76);
      st.plane.fuel = 72; st.plane.hull = 88;
      st.letters = DE.missions.letterCourse(1); st.lettersGot = 1;
      st.score = 0; st.sortieScore = 1185; st.combo = 3;
      st.windNow = { x: 2.5, z: 0 };
      st.objectiveText = 'Ring 2 of 8 — centre it for combo';
      st.popups.push({ text: 'CENTRED! +510', x: DE.W / 2, y: 232,
                       color: '#fff0b0', size: 42, life: 1.4, maxLife: 1.5 });
      st.popups.push({ text: 'COMBO ×3', x: DE.W / 2, y: 274,
                       color: '#ffb35c', size: 30, life: 1.4, maxLife: 1.5 });
      /* A V of birds crossing upper-left of the ring, placed in plane
         space (forward/lateral metres) so the formation reads on screen. */
      for (var i = 0; i < 7; i++) {
        var lat = -225 + (i - 3) * 48;
        var fwd = 650 - Math.abs(i - 3) * 46;
        st.birds.push({
          x: st.plane.x + Math.sin(-0.31) * fwd + Math.cos(-0.31) * lat,
          z: st.plane.z - Math.cos(-0.31) * fwd + Math.sin(-0.31) * lat,
          alt: 294 - Math.abs(i - 3) * 3, phase: i * 1.3, vx: -8
        });
      }
      burst(-84, -420, 208, '#cfc4ae', 10, 6, 5, 0.35);
    }
    say('Dawnpost Emberline — ' + name + ' pose');
  }

  /* ---------- boot and loop ---------- */

  st = freshState();
  st.screen = 'title';
  st.plane = scenicPlane(-40, -80, 205, 0.06, 0.22, 58, 0.66);
  st.rings = DE.missions.ringCourse(1);
  st.planeOpts = { y: 128, scale: 0.82 };
  if (shot) applyShot(shot);

  DE.input.attach(canvas, function () { if (!shot) DE.audio.ensure(); });

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (!shot) {
      time += dt;
      handleInput();
      if (!st.paused && !st.help) {
        if (st.screen === 'flying') updateFlying(dt);
        else if (st.screen === 'title') {
          /* Gentle scenic drift behind the title. */
          st.plane.propAngle += dt * 30;
          st.plane.bank = 0.22 + Math.sin(time * 0.6) * 0.05;
        }
        updateAmbient(dt);
      }
      DE.input.clearPressed();
    }

    var scene = DE.render.drawScene(ctx, st, time);
    if (st.screen === 'flying' || st.screen === 'defeat') {
      if (st.screen === 'flying') DE.hud.drawHUD(ctx, st, scene, time);
    }
    if (st.screen === 'title') DE.hud.drawTitle(ctx, st, time);
    else if (st.screen === 'refit') DE.hud.drawRefit(ctx, st, time);
    else if (st.screen === 'victory') DE.hud.drawVictory(ctx, st, time);
    else if (st.screen === 'defeat') DE.hud.drawDefeat(ctx, st, time);
    if (st.paused && st.screen === 'flying') DE.hud.drawPause(ctx);
    if (st.help) DE.hud.drawHelp(ctx);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
