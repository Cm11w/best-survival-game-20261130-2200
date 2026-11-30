// Emberfall — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the world. ?shot=day|night|build|title (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, DAY_LENGTH, RECIPES, STEP, VIEW_H, VIEW_W } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CRAFT, EVENT_DAY, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_WOLF_DOWN } from './world.js';
import {
  ACTION_BUILD, ACTION_CONFIRM, ACTION_EAT_BERRY, ACTION_EAT_MEAT,
  ACTION_MUTE, ACTION_PAUSE, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;
/** Build panel geometry — kept in step with render.js's drawBuildPanel. */
const PANEL = { x: VIEW_W - 330, y: 96, w: 316, rowY: 136, rowH: 62 };

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

/** Camera position for a world point, same formula the renderer uses. */
function cameraFor(x, y) {
  return {
    x: Math.min(Math.max(x - VIEW_W / 2, 0), 2600 - VIEW_W),
    y: Math.min(Math.max(y - VIEW_H / 2, 0), 1800 - VIEW_H),
  };
}

function runShot(name) {
  const scene = stageShot(name, world);
  const ui = {
    best: readBest(),
    buildOpen: scene.buildOpen ?? false,
    selectedRecipe: scene.selectedRecipe ?? null,
    canAfford: (cost) => world.canAfford(cost),
    mouse: () => ({ x: VIEW_W / 2 + 120, y: VIEW_H / 2 + 40 }),
  };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, ui, world.state.time);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let buildOpen = false;
  let selectedRecipe = null;
  let wasNight = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    buildOpen = false;
    selectedRecipe = null;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Gather by day, survive the night.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    audio.over();
    announce(`Game over. Score ${world.state.score}. Best ${best}.`);
  }

  /** A click while the build panel is open: pick a recipe, or place a build. */
  function handlePanelClick(click) {
    if (!buildOpen) return false;
    const inPanel = click.x >= PANEL.x && click.x <= PANEL.x + PANEL.w
      && click.y >= PANEL.y && click.y <= PANEL.y + 46 + RECIPES.length * PANEL.rowH;
    if (!inPanel) {
      // Clicked the ground: place the selected build, if any.
      if (selectedRecipe !== null) {
        const recipe = RECIPES[selectedRecipe];
        if (recipe && recipe.kind === 'build') {
          const cam = cameraFor(world.state.player.x, world.state.player.y);
          const ok = world.buildAt(recipe.id, click.x + cam.x, click.y + cam.y);
          if (ok) audio.build();
          return true;
        }
      }
      return false;
    }
    const row = Math.floor((click.y - PANEL.rowY) / PANEL.rowH);
    if (row < 0 || row >= RECIPES.length) return true;
    const recipe = RECIPES[row];
    if (recipe.kind === 'craft') {
      if (world.craft(recipe.id)) audio.craft();
    } else {
      selectedRecipe = row;
    }
    return true;
  }

  function handlePanelKey(key) {
    if (!buildOpen || key < 1 || key > RECIPES.length) return;
    const recipe = RECIPES[key - 1];
    if (recipe.kind === 'craft') {
      if (world.craft(recipe.id)) audio.craft();
    } else {
      selectedRecipe = key - 1;
    }
  }

  function handleActions(actions, click, panelKey) {
    if (panelKey) handlePanelKey(panelKey);
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_BUILD && screen === SCREEN_PLAY) {
      buildOpen = !buildOpen;
      if (!buildOpen) selectedRecipe = null;
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.unlock();
      startGame();
      return;
    }
    if (click && screen === SCREEN_TITLE) {
      audio.unlock();
      startGame();
      return;
    }
    if (click && screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (click && screen === SCREEN_PLAY && buildOpen) handlePanelClick(click);
  }

  // `eat` arrives with this frame's actions and is spent on its first step.
  function step(eat) {
    if (screen === SCREEN_TITLE) {
      // The clearing idles behind the title: time drifts, nothing hunts.
      world.state.time += STEP;
      world.state.phase = (world.state.time % DAY_LENGTH) / DAY_LENGTH;
      return;
    }
    const move = input.move();
    const cmd = {
      mx: move.x,
      my: move.y,
      gatherHeld: input.gatherHeld(),
      attack: input.takeAttack(),
      eat,
      craftId: null,
      buildId: null,
    };
    const nightNow = world.state.phase > 0.55 && world.state.phase < 0.95;
    const events = world.step(STEP, cmd);
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_CRAFT) audio.craft();
    if (events & EVENT_HIT) audio.hurt();
    if (events & EVENT_WOLF_DOWN) audio.hit();
    if (events & EVENT_DAY) audio.dawn();
    if (events & EVENT_OVER) endGame();
    if (nightNow && !wasNight) {
      audio.night();
      audio.growl();
      announce('Night falls. The wolves are coming.');
    }
    wasNight = nightNow;
    // Chop sounds while the gather ring fills.
    const p = world.state.player;
    if (p.gatherNode && Math.random() < 0.06) audio.chop();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const click = input.takeClick();
    const panelKey = input.takePanelKey();
    handleActions(actions, click, panelKey);
    const eat = (actions & ACTION_EAT_BERRY) ? 'berry' : (actions & ACTION_EAT_MEAT) ? 'meat' : null;
    let eatSpent = false;
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(eatSpent ? null : eat);
        eatSpent = true;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const ui = {
      best,
      buildOpen,
      selectedRecipe,
      canAfford: (cost) => world.canAfford(cost),
      mouse: () => input.mouse(),
    };
    renderer.draw(world.state, screen, ui, world.state.time);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberfall. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
