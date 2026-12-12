// Run state for Emberdeep: the deck, the map, the gold, the relics and the
// room the player stands in. Everything a new run needs is built here from
// one seed, so the same seed always deals the same descent.
import { TUNING, ENEMIES, ENCOUNTERS, RELICS } from './config.js';
import { makeRng } from './rng.js';

export function makeCardInstance(id, upgraded = false) {
  return { uid: Math.random().toString(36).slice(2, 9), id, upgraded };
}

export function starterDeck() {
  const ids = [
    'strike', 'strike', 'strike', 'strike',
    'guard', 'guard', 'guard', 'guard',
    'heavy-blow', 'quick-jab',
  ];
  return ids.map((id) => makeCardInstance(id));
}

const MAP_LAYOUT = [
  ['combat', 'combat', 'combat'],
  ['combat', 'rest', 'combat'],
  ['elite', 'shop', 'treasure'],
  ['combat', 'rest', 'combat'],
];

export function buildMap(rng) {
  const nodes = [];
  let id = 0;
  for (let row = 0; row < MAP_LAYOUT.length; row += 1) {
    for (let col = 0; col < TUNING.mapCols; col += 1) {
      nodes.push({
        id: id,
        row,
        col,
        type: MAP_LAYOUT[row][col],
        next: [],
        done: false,
      });
      id += 1;
    }
  }
  for (const node of nodes) {
    if (node.row + 1 >= MAP_LAYOUT.length) continue;
    const targets = nodes.filter((n) => n.row === node.row + 1);
    for (const t of targets) {
      if (Math.abs(t.col - node.col) <= 1) node.next.push(t.id);
    }
    if (node.next.length === 0) node.next.push(targets[1].id);
  }
  nodes.push({
    id,
    row: MAP_LAYOUT.length,
    col: 1,
    type: 'boss',
    next: [],
    done: false,
  });
  for (const node of nodes) {
    if (node.row === MAP_LAYOUT.length - 1) node.next.push(id);
  }
  return nodes;
}

export function createRun(seed) {
  const rng = makeRng(seed);
  const deck = starterDeck();
  return {
    seed,
    rng,
    hp: TUNING.startHp,
    maxHp: TUNING.startHp,
    gold: TUNING.startGold,
    floor: 1,
    deck,
    drawPile: [],
    hand: [],
    discardPile: [],
    exhaustPile: [],
    relics: [],
    map: buildMap(rng),
    currentNodeId: null,
    availableNodeIds: [0, 1, 2],
    kills: 0,
    cardsPlayed: 0,
    damageDealt: 0,
    status: 'title',
    best: 0,
  };
}

export function hasRelic(run, id) {
  return run.relics.some((r) => r.id === id);
}

export function addRelic(run, relicId) {
  const def = RELICS.find((r) => r.id === relicId);
  if (!def) return null;
  run.relics.push({ id: def.id });
  if (def.id === 'blood-vial') {
    run.maxHp += 12;
    run.hp = Math.min(run.maxHp, run.hp + 12);
  }
  if (def.id === 'coin-purse') run.gold += 30;
  return def;
}

export function nodeById(run, id) {
  return run.map.find((n) => n.id === id);
}

export function rollEncounter(run, kind) {
  const table = ENCOUNTERS[kind] || ENCOUNTERS.early;
  const pick = run.rng.pick(table);
  const second = kind === 'mid' && run.rng.next() < 0.45
    ? run.rng.pick(ENCOUNTERS.early)
    : null;
  const ids = second ? [pick, second] : [pick];
  return ids.map((enemyId) => spawnEnemy(run, enemyId));
}

export function spawnEnemy(run, enemyId) {
  const def = ENEMIES[enemyId];
  const hp = run.rng.int(def.hp[0], def.hp[1]);
  return {
    id: enemyId,
    name: def.name,
    emoji: def.emoji,
    hp,
    maxHp: hp,
    block: 0,
    strength: 0,
    weak: 0,
    vuln: 0,
    poison: 0,
    turn: 0,
    elite: Boolean(def.elite),
    boss: Boolean(def.boss),
    alive: true,
  };
}

export function shuffleIntoDraw(run) {
  run.drawPile = run.rng.shuffle(run.discardPile);
  run.discardPile = [];
}

export function drawCards(run, count) {
  for (let i = 0; i < count; i += 1) {
    if (run.drawPile.length === 0) {
      if (run.discardPile.length === 0) return;
      shuffleIntoDraw(run);
    }
    run.hand.push(run.drawPile.pop());
  }
}
