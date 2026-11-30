// Emberfall — keyboard and mouse. The loop reads a fresh command every step:
// a movement vector, whether the player is gathering, swinging, eating, or
// asking for the build panel, plus one-shot actions consumed by main.js.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_BUILD = 4;
export const ACTION_EAT_BERRY = 8;
export const ACTION_EAT_MEAT = 16;
export const ACTION_MUTE = 32;

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let mouse = { x: 0, y: 0, down: false, clicked: false };
  let gatherHeld = false;
  let attackQueued = false;
  let panelKey = 0; // 1..6 pressed while the build panel is open

  function onKeyDown(event) {
    if (event.repeat) return;
    const dir = KEYMAP[event.code];
    if (dir) {
      held.add(dir);
      event.preventDefault();
      return;
    }
    if (event.code === 'Space') { attackQueued = true; event.preventDefault(); return; }
    if (event.code === 'KeyE') { gatherHeld = true; return; }
    if (event.code === 'Enter') { actions |= ACTION_CONFIRM; return; }
    if (event.code === 'KeyP' || event.code === 'Escape') { actions |= ACTION_PAUSE; return; }
    if (event.code === 'KeyB' || event.code === 'Tab') { actions |= ACTION_BUILD; event.preventDefault(); return; }
    if (event.code === 'KeyQ') { actions |= ACTION_EAT_BERRY; return; }
    if (event.code === 'KeyF') { actions |= ACTION_EAT_MEAT; return; }
    if (event.code === 'KeyM') { actions |= ACTION_MUTE; return; }
    if (/^Digit[1-6]$/.test(event.code)) panelKey = Number(event.code.slice(5));
  }

  function onKeyUp(event) {
    const dir = KEYMAP[event.code];
    if (dir) held.delete(dir);
    if (event.code === 'KeyE') gatherHeld = false;
  }

  function canvasPos(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function onMouseDown(event) {
    const pos = canvasPos(event);
    mouse = { ...pos, down: true, clicked: true };
    if (event.button === 0) attackQueued = true;
  }

  function onMouseUp(event) {
    mouse.down = false;
  }

  function onMouseMove(event) {
    const pos = canvasPos(event);
    mouse.x = pos.x;
    mouse.y = pos.y;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** Movement vector for this step, from WASD/arrows. */
    move() {
      let x = 0;
      let y = 0;
      if (held.has('left')) x -= 1;
      if (held.has('right')) x += 1;
      if (held.has('up')) y -= 1;
      if (held.has('down')) y += 1;
      return { x, y };
    },
    gatherHeld() {
      return gatherHeld || mouse.down;
    },
    takeAttack() {
      const a = attackQueued;
      attackQueued = false;
      return a;
    },
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
    takePanelKey() {
      const k = panelKey;
      panelKey = 0;
      return k;
    },
    /** The last click (canvas pixels), consumed once. */
    takeClick() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      return { x: mouse.x, y: mouse.y };
    },
    mouse() {
      return { x: mouse.x, y: mouse.y };
    },
  };
}
