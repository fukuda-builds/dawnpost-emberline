/* Dawnpost Emberline — keyboard and mouse input.
   W/S throttle, arrows pitch and roll (A/D roll too), Space drops cargo.
   Mouse steer is optional: hold the pointer off-centre to bank and pitch.
   P pause, R restart, H help, M mute, Enter confirms. */
(function () {
  'use strict';
  var DE = window.DE;
  var keys = {};
  var pressed = {};            // edge-triggered, cleared each frame by main
  var mouse = { x: 0.5, y: 0.5, down: false, seen: false };

  var GAME_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
                   'KeyW', 'KeyA', 'KeyS', 'KeyD'];

  function attach(canvas, onAnyKey) {
    window.addEventListener('keydown', function (e) {
      if (GAME_KEYS.indexOf(e.code) >= 0) e.preventDefault();
      if (!keys[e.code]) pressed[e.code] = true;
      keys[e.code] = true;
      if (onAnyKey) onAnyKey(e.code);
    });
    window.addEventListener('keyup', function (e) { keys[e.code] = false; });
    window.addEventListener('blur', function () { keys = {}; mouse.down = false; });

    function pos(e) {
      var r = canvas.getBoundingClientRect();
      mouse.x = (e.clientX - r.left) / r.width;
      mouse.y = (e.clientY - r.top) / r.height;
      mouse.seen = true;
    }
    canvas.addEventListener('mousemove', pos);
    canvas.addEventListener('mousedown', function (e) {
      pos(e); mouse.down = true; pressed.Mouse = true;
      if (onAnyKey) onAnyKey('Mouse');
    });
    window.addEventListener('mouseup', function () { mouse.down = false; });
  }

  function down(code) { return !!keys[code]; }
  function hit(code) { return !!pressed[code]; }
  function clearPressed() { pressed = {}; }

  /* Continuous flight controls for this frame. Mouse steer blends in only
     while the button is held, so it never fights the keyboard. */
  function flightControls() {
    var throttleDelta = (down('KeyW') ? 1 : 0) - (down('KeyS') ? 1 : 0);
    var pitchIn = (down('ArrowUp') ? 1 : 0) - (down('ArrowDown') ? 1 : 0);
    var rollIn = (down('ArrowRight') || down('KeyD') ? 1 : 0) -
                 (down('ArrowLeft') || down('KeyA') ? 1 : 0);
    if (mouse.down && mouse.seen) {
      var mx = (mouse.x - 0.5) * 2, my = (0.5 - mouse.y) * 2;
      if (Math.abs(mx) > 0.12) rollIn = DE.clamp(mx * 1.4, -1, 1);
      if (Math.abs(my) > 0.12) pitchIn = DE.clamp(my * 1.4, -1, 1);
    }
    return { throttleDelta: throttleDelta, pitchIn: pitchIn, rollIn: rollIn,
             boost: down('ShiftLeft') || down('ShiftRight') };
  }

  DE.input = {
    attach: attach, down: down, hit: hit,
    clearPressed: clearPressed, flightControls: flightControls,
    mouse: mouse
  };
})();
