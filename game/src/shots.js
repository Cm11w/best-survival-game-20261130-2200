// Emberfall — the staged screenshot scenes behind ?shot=day|night|build|title.
// Each one builds a real state with the game's own verbs (gather, craft,
// build, spawn wolves) and returns the screen to paint, so every screenshot
// is a frame the game itself can reach — the same seed always gives the
// same frame.
import { DAY_LENGTH } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function movePlayerNear(state, x, y) {
  state.player.x = x;
  state.player.y = y;
}

function give(state, inv) {
  Object.assign(state.inv, inv);
}

function placeBuilt(world, id, x, y) {
  // Pay with a full purse, then build for real so costs and placement run.
  const state = world.state;
  state.inv.wood = 99;
  state.inv.stone = 99;
  state.inv.fiber = 99;
  world.buildAt(id, x, y);
}

function spawnWolfNear(world, x, y) {
  const state = world.state;
  state.wolves.push({ x, y, hp: 6, biteTimer: 0, growl: 0, flash: 0 });
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  const s = world.state;
  const cx = 1300;
  const cy = 900;

  if (name === 'title') {
    s.time = 4;
    s.phase = 0.02;
    movePlayerNear(s, cx, cy);
    return { screen: SCREEN_TITLE };
  }

  if (name === 'night') {
    // Deep night: a lit campfire, a shelter and a wall behind the player,
    // three wolves closing in, torch in hand, food in the pack.
    s.time = DAY_LENGTH * 0.7;
    s.phase = 0.7;
    movePlayerNear(s, cx, cy);
    s.player.health = 78;
    s.player.hunger = 64;
    give(s, { wood: 14, stone: 9, berry: 5, fiber: 6, meat: 2 });
    world.craft('axe');
    world.craft('spear');
    world.craft('torch');
    placeBuilt(world, 'campfire', cx - 90, cy + 40);
    placeBuilt(world, 'shelter', cx + 170, cy - 60);
    placeBuilt(world, 'wall', cx - 190, cy - 30);
    placeBuilt(world, 'wall', cx - 190, cy + 40);
    spawnWolfNear(world, cx + 230, cy - 100);
    spawnWolfNear(world, cx + 250, cy + 90);
    spawnWolfNear(world, cx + 140, cy + 200);
    s.player.face = Math.atan2(-100, 230);
    // A believable pack after a day of gathering, not the staging purse.
    give(s, { wood: 6, stone: 4, berry: 5, fiber: 3, meat: 2 });
    // Staging verbs leave "built!" floaters behind; the shot is cleaner without them.
    s.floaters = [];
    return { screen: SCREEN_PLAY };
  }

  if (name === 'build') {
    // Midday with a full pack and the build panel open, a campfire already
    // burning and a wall going up — the ghost preview at the cursor.
    s.time = DAY_LENGTH * 0.35;
    s.phase = 0.35;
    movePlayerNear(s, cx, cy);
    give(s, { wood: 18, stone: 12, berry: 8, fiber: 10, meat: 0 });
    world.craft('axe');
    placeBuilt(world, 'campfire', cx - 120, cy + 60);
    placeBuilt(world, 'wall', cx - 200, cy - 40);
    placeBuilt(world, 'wall', cx - 200, cy + 30);
    s.player.face = -Math.PI / 2;
    give(s, { wood: 12, stone: 8, berry: 8, fiber: 6, meat: 0 });
    s.floaters = [];
    return { screen: SCREEN_PLAY, buildOpen: true, selectedRecipe: 3 };
  }

  // 'day' (and any unknown name): bright noon, mid-gather — the player at a
  // pine near the middle of the clearing, ring half full, an axe in hand.
  s.time = DAY_LENGTH * 0.25;
  s.phase = 0.25;
  movePlayerNear(s, cx, cy);
  give(s, { wood: 9, stone: 6, berry: 4, fiber: 5, meat: 0 });
  world.craft('axe');
  let tree = null;
  let treeD = Infinity;
  for (const n of s.nodes) {
    if (n.kind !== 'tree') continue;
    const d = Math.hypot(n.x - cx, n.y - cy);
    if (d < treeD) { treeD = d; tree = n; }
  }
  if (tree) {
    movePlayerNear(s, tree.x, tree.y + 62);
    s.player.gatherNode = tree;
    s.player.gatherProgress = 0.55;
    s.player.face = -Math.PI / 2;
  }
  s.floaters = [];
  return { screen: SCREEN_PLAY };
}
