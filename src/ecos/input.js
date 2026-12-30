import { createTouchControls } from '../camera/touch.js';

// Entrada de ECOS: teclado + mouse com pointer lock + controles táteis.
// Latches de ação são consumidos a cada poll(), evitando repetição involuntária.
export function createEcosInput(canvas, camera) {
  const keys = new Set();
  const latched = {
    attack: false, attackReleased: false, dodge: false, interact: false, jump: false, magicReleased: false,
    pause: false, stance: false, weaponSwap: false, potion: false, lockOn: false, blockPressed: false
  };
  let attackHeld = false;
  let magicHeld = false;
  let blockHeld = false;
  let enabled = true;
  let pointerLocked = false;
  let dragging = false;

  const touch = createTouchControls((dx, dy) => camera.look(dx, dy));

  function isTyping(e) {
    const tag = e.target?.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }

  window.addEventListener('keydown', (e) => {
    if (isTyping(e)) return;
    if (!enabled) return;
    if (e.target?.tagName === 'BUTTON' || e.target?.tagName === 'A') return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space') latched.jump = true;
    if (e.code === 'KeyC') latched.dodge = true;
    if (e.code === 'KeyE') latched.interact = true;
    if (e.code === 'KeyF') magicHeld = true;
    if (e.code === 'KeyJ') { latched.attack = true; attackHeld = true; }
    if (e.code === 'KeyQ') latched.stance = true;
    if (e.code === 'Digit2' || e.code === 'KeyG') latched.weaponSwap = true;
    if (e.code === 'KeyR' || e.code === 'Digit1') latched.potion = true;
    if (e.code === 'Tab') latched.lockOn = true;
    if (e.code === 'KeyX' || e.code === 'KeyB') { latched.blockPressed = true; blockHeld = true; }
    if (e.code === 'Escape' || e.code === 'KeyP') latched.pause = true;
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'KeyF') { if (magicHeld) latched.magicReleased = true; magicHeld = false; }
    if (e.code === 'KeyJ') { if (attackHeld) latched.attackReleased = true; attackHeld = false; }
    if (e.code === 'KeyX' || e.code === 'KeyB') blockHeld = false;
  });
  window.addEventListener('blur', () => {
    keys.clear();
    attackHeld = false;
    magicHeld = false;
    blockHeld = false;
    dragging = false;
    lastMouseX = null;
    lastMouseY = null;
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  let lastMouseX = null;
  let lastMouseY = null;
  let lastLookLocked = false;
  let pointerLockedAt = 0;
  let skipLockFrames = 0;
  let lastLockAttempt = 0;

  const clampDelta = (v, lim) => Math.max(-lim, Math.min(lim, v));

  function isUiTarget(el) {
    return Boolean(el?.closest?.('button, a, input, select, textarea, .panel, .dialog, .menu, .settings, .map-overlay, .ecos-touch'));
  }

  canvas.tabIndex = 0;

  function tryLock(fromGesture = false) {
    if (document.pointerLockElement === canvas) return;
    if (!fromGesture) return;
    const now = performance.now();
    if (now - lastLockAttempt < 900) return;
    lastLockAttempt = now;
    try {
      const result = canvas.requestPointerLock?.();
      if (result && typeof result.catch === 'function') {
        result.catch(() => {});
      }
    } catch {}
  }

  canvas.addEventListener('mousedown', (e) => {
    if (!enabled) return;
    canvas.focus?.({ preventScroll: true });
    dragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    if (document.pointerLockElement !== canvas) {
      tryLock(true);
    }
    if (e.button === 0) { latched.attack = true; attackHeld = true; }
    if (e.button === 1) { e.preventDefault(); latched.lockOn = true; }
    if (e.button === 2) latched.dodge = true;
  });
  canvas.addEventListener('mouseleave', () => {
    lastMouseX = null;
    lastMouseY = null;
  });
  document.addEventListener('mouseleave', () => {
    lastMouseX = null;
    lastMouseY = null;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) {
      dragging = false;
      if (attackHeld) {
        attackHeld = false;
        if (enabled) latched.attackReleased = true;
      }
    }
  });
  window.addEventListener('mousemove', (e) => {
    if (!enabled) {
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      return;
    }
    if (document.pointerLockElement === canvas) {
      lastLookLocked = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      // Ignora o primeiro salto falso que o Chrome às vezes dispara ao travar o ponteiro.
      if (skipLockFrames > 0) {
        skipLockFrames -= 1;
        return;
      }
      camera.look(clampDelta(e.movementX || 0, 120), clampDelta(e.movementY || 0, 120));
      return;
    }
    if (lastLookLocked) {
      lastLookLocked = false;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      return;
    }
    if (lastMouseX === null || lastMouseY === null) {
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      return;
    }
    let dx = e.clientX - lastMouseX;
    let dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    if (dx === 0 && dy === 0 && (e.movementX || e.movementY)) {
      dx = e.movementX || 0;
      dy = e.movementY || 0;
    }
    if (isUiTarget(e.target) && !dragging) return;
    if (dx === 0 && dy === 0) return;
    camera.look(clampDelta(dx, 80), clampDelta(dy, 80));
  });
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    if (locked) {
      pointerLockedAt = performance.now();
      skipLockFrames = 2;
    } else if (pointerLocked && enabled && (performance.now() - pointerLockedAt > 400)) {
      // Só pausa automaticamente se o jogador realmente estava travado (> 400ms),
      // evitando pausa instantânea quando o navegador solta o lock logo ao entrar.
      latched.pause = true;
    }
    pointerLocked = locked;
    if (!locked) {
      lastMouseX = null;
      lastMouseY = null;
    }
  });

  const touchButtons = {
    attack: document.querySelector('#ecos-btn-attack'),
    dodge: document.querySelector('#ecos-btn-dodge'),
    jump: document.querySelector('#ecos-btn-jump'),
    magic: document.querySelector('#ecos-btn-magic'),
    use: document.querySelector('#ecos-btn-use'),
    block: document.querySelector('#ecos-btn-block'),
    stance: document.querySelector('#ecos-btn-stance'),
    weaponSwap: document.querySelector('#ecos-btn-weapon'),
    potion: document.querySelector('#ecos-btn-potion')
  };
  const press = (el, down) => {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!enabled) return;
      down();
    });
  };
  press(touchButtons.attack, () => { latched.attack = true; attackHeld = true; });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    touchButtons.attack?.addEventListener(ev, () => {
      if (attackHeld) {
        attackHeld = false;
        if (enabled) latched.attackReleased = true;
      }
    });
  }
  press(touchButtons.dodge, () => { latched.dodge = true; });
  press(touchButtons.jump, () => { latched.jump = true; });
  press(touchButtons.stance, () => { latched.stance = true; });
  press(touchButtons.weaponSwap, () => { latched.weaponSwap = true; });
  press(touchButtons.potion, () => { latched.potion = true; });
  press(touchButtons.block, () => { latched.blockPressed = true; blockHeld = true; });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    touchButtons.block?.addEventListener(ev, () => { blockHeld = false; });
  }
  touchButtons.use?.addEventListener('click', () => {
    if (enabled) latched.interact = true;
  });
  press(touchButtons.magic, () => { magicHeld = true; });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    touchButtons.magic?.addEventListener(ev, () => {
      if (magicHeld) {
        magicHeld = false;
        if (enabled) latched.magicReleased = true;
      }
    });
  }

  const MAGIC_KEYS = () => keys.has('KeyF');

  return {
    poll() {
      const ax = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      const az = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const touchMag = Math.hypot(touch.x, touch.y);
      const useTouch = touchMag > .12;
      const result = {
        moveX: useTouch ? touch.x : ax,
        moveZ: useTouch ? touch.y : az,
        run: keys.has('ShiftLeft') || keys.has('ShiftRight') || touchMag > .82,
        attack: latched.attack,
        attackHeld: attackHeld || keys.has('KeyJ'),
        attackReleased: latched.attackReleased,
        dodge: latched.dodge,
        interact: latched.interact,
        jump: latched.jump,
        magicHeld: magicHeld || MAGIC_KEYS(),
        magicReleased: latched.magicReleased,
        blockHeld: blockHeld || keys.has('KeyX') || keys.has('KeyB'),
        blockPressed: latched.blockPressed,
        stance: latched.stance,
        weaponSwap: latched.weaponSwap,
        potion: latched.potion,
        lockOn: latched.lockOn,
        pause: latched.pause,
        pointerLocked
      };
      latched.attack = latched.attackReleased = latched.dodge = latched.interact = latched.jump = latched.magicReleased = latched.pause = false;
      latched.stance = latched.weaponSwap = latched.potion = latched.lockOn = latched.blockPressed = false;
      return result;
    },
    setEnabled(value) {
      enabled = value === true;
      lastMouseX = null;
      lastMouseY = null;
      dragging = false;
      if (!enabled) {
        keys.clear();
        attackHeld = false;
        magicHeld = false;
        blockHeld = false;
        latched.attack = latched.attackReleased = latched.dodge = latched.interact = latched.jump = latched.magicReleased = latched.pause = false;
        latched.stance = latched.weaponSwap = latched.potion = latched.lockOn = latched.blockPressed = false;
        if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      }
    },
    requestLock(fromGesture = false) {
      tryLock(fromGesture);
    },
    get enabled() { return enabled; },
    get pointerLocked() { return pointerLocked; },
    setSensitivity(v) { camera.setSensitivity(v); }
  };
}
