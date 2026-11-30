// Emberfall — constants, palette, recipes and tuning for the whole game.
// One place for every number a designer would tweak: world size, day length,
// gather yields, build costs, wolf behaviour and the score breakdown.
export const STEP = 1 / 60;
export const BEST_KEY = 'emberfall-best-score';
export const VIEW_W = 1280;
export const VIEW_H = 800;

export const WORLD = { width: 2600, height: 1800 };

// A full day lasts 100 seconds of play. phase 0 = dawn, 0.25 = noon,
// 0.5 = dusk, 0.55..0.95 = night, 0.95..1 = dawn again.
export const DAY_LENGTH = 100;
export const NIGHT_START = 0.55;
export const NIGHT_END = 0.95;

export const PLAYER = {
  radius: 16,
  speed: 175,
  maxHealth: 100,
  maxHunger: 100,
  gatherRange: 78,
  attackRange: 58,
  attackArc: 1.9,
  attackCooldown: 0.38,
  hungerDrainDay: 0.55,
  hungerDrainNight: 0.95,
  starveDamage: 3,
  regenRate: 1.6,
  regenHungerFloor: 60,
};

// What each node gives when gathered, and how long one gather takes.
export const NODES = {
  tree: { yield: 'wood', amount: 2, time: 0.9, count: 46, label: 'Pine' },
  oak: { yield: 'wood', amount: 3, time: 1.1, count: 18, label: 'Oak' },
  rock: { yield: 'stone', amount: 2, time: 1.2, count: 26, label: 'Rock' },
  bush: { yield: 'berry', amount: 3, time: 0.6, count: 22, label: 'Berry bush', regrows: 45 },
  tuft: { yield: 'fiber', amount: 2, time: 0.5, count: 30, label: 'Dry grass', regrows: 30 },
};

export const FOODS = {
  berry: { hunger: 16, health: 0, label: 'Wild berry' },
  meat: { hunger: 38, health: 4, label: 'Wolf meat' },
};

// Crafting (carried gear) and building (placed structures). Costs are
// { wood, stone, berry, fiber, meat } — only the listed ones are charged.
export const RECIPES = [
  { id: 'axe', kind: 'craft', name: 'Woodcutter Axe', cost: { wood: 3, stone: 2 }, desc: 'Gather 2x faster, hit 2.' },
  { id: 'spear', kind: 'craft', name: 'Hunter Spear', cost: { wood: 4, stone: 2 }, desc: 'Long reach, hit 3.' },
  { id: 'torch', kind: 'craft', name: 'Pine Torch', cost: { wood: 2, fiber: 1 }, desc: 'Carry light, wolves keep back.' },
  { id: 'campfire', kind: 'build', name: 'Campfire', cost: { wood: 5, stone: 3 }, desc: 'Light + heal nearby.' },
  { id: 'wall', kind: 'build', name: 'Log Wall', cost: { wood: 4 }, desc: 'Blocks wolves.' },
  { id: 'shelter', kind: 'build', name: 'Lean-to Shelter', cost: { wood: 8, fiber: 4 }, desc: 'Heal faster at night.' },
];

export const WOLF = {
  radius: 15,
  speed: 118,
  hp: 6,
  damage: 8,
  biteCooldown: 1.0,
  biteRange: 30,
  meatDrop: 2,
  // Wolves will not walk inside a campfire's glow unless starving.
  fireKeepOut: 150,
  torchKeepOut: 70,
};

// Score: days are worth the most, then staying fed and fighting back.
export const SCORE = { perDay: 100, perGather: 2, perWolf: 25, perBuild: 15, perCraft: 10 };

export const PALETTE = {
  grassDay: '#5d8a46',
  grassNight: '#1d2f22',
  grassDusk: '#4a6b3a',
  dirt: '#8a6b45',
  trunk: '#6b4a2b',
  pine: '#2e6b34',
  pineDark: '#245628',
  oakLeaf: '#4d8a35',
  rock: '#8d8d94',
  rockDark: '#6e6e75',
  berry: '#d43d5c',
  fiber: '#c9b458',
  fire: '#ff9a2e',
  fireCore: '#ffd23e',
  wolf: '#7a7f8a',
  wolfDark: '#565b66',
  cloak: '#b4552d',
  cloakDark: '#8a3f20',
  skin: '#e8b98a',
  hudBg: 'rgba(12, 18, 14, 0.72)',
  hudEdge: '#e8d9a0',
  nightTint: 'rgba(8, 14, 42, 0.62)',
  duskTint: 'rgba(64, 32, 64, 0.28)',
};
