// Emberdeep tuning and content: every card, enemy, relic and event the game
// can deal. Numbers are the balance: a starter deck clears the first rooms,
// rares and relics are what carry a run to the Ember King.
export const TUNING = {
  startHp: 66,
  startGold: 60,
  baseEnergy: 3,
  handSize: 5,
  drawPerTurn: 5,
  rewardGoldMin: 9,
  rewardGoldMax: 16,
  eliteGoldMin: 26,
  eliteGoldMax: 36,
  restHealFrac: 0.25,
  shopCardPrices: { common: 46, uncommon: 68, rare: 92 },
  shopRelicPrice: 120,
  mapRows: 4,
  mapCols: 3,
};

// A card effect is data: damage, block, draw, heal, energy and the status it
// applies. `up` holds the upgraded numbers. Cost 0 cards exist on purpose:
// tempo matters more than raw power in the early rooms.
export const CARDS = [
  { id: 'strike', name: 'Strike', cost: 1, type: 'attack', rarity: 'starter', text: 'Deal 6 damage.', dmg: 6, up: { dmg: 9 } },
  { id: 'guard', name: 'Guard', cost: 1, type: 'skill', rarity: 'starter', text: 'Gain 5 Block.', block: 5, up: { block: 8 } },
  { id: 'heavy-blow', name: 'Heavy Blow', cost: 2, type: 'attack', rarity: 'starter', text: 'Deal 11 damage.', dmg: 11, up: { dmg: 15 } },
  { id: 'quick-jab', name: 'Quick Jab', cost: 0, type: 'attack', rarity: 'starter', text: 'Deal 3 damage. Draw 1 card.', dmg: 3, draw: 1, up: { dmg: 5, draw: 1 } },
  { id: 'cleave', name: 'Cleave', cost: 1, type: 'attack', rarity: 'common', text: 'Deal 7 damage to ALL enemies.', dmg: 7, aoe: true, up: { dmg: 10, aoe: true } },
  { id: 'iron-wall', name: 'Iron Wall', cost: 2, type: 'skill', rarity: 'common', text: 'Gain 12 Block.', block: 12, up: { block: 16 } },
  { id: 'ember-bolt', name: 'Ember Bolt', cost: 1, type: 'attack', rarity: 'common', text: 'Deal 8 damage. Apply 3 Poison.', dmg: 8, poison: 3, up: { dmg: 11, poison: 4 } },
  { id: 'frost-shard', name: 'Frost Shard', cost: 1, type: 'attack', rarity: 'common', text: 'Deal 5 damage. Apply 1 Weak.', dmg: 5, weak: 1, up: { dmg: 8, weak: 2 } },
  { id: 'rally', name: 'Rally', cost: 0, type: 'skill', rarity: 'common', text: 'Draw 2 cards.', draw: 2, up: { draw: 3 } },
  { id: 'stone-skin', name: 'Stone Skin', cost: 1, type: 'skill', rarity: 'common', text: 'Gain 8 Block.', block: 8, up: { block: 11 } },
  { id: 'leech-fang', name: 'Leech Fang', cost: 1, type: 'attack', rarity: 'uncommon', text: 'Deal 5 damage. Heal 5 HP.', dmg: 5, heal: 5, up: { dmg: 8, heal: 8 } },
  { id: 'venom-dagger', name: 'Venom Dagger', cost: 1, type: 'attack', rarity: 'uncommon', text: 'Deal 4 damage. Apply 5 Poison.', dmg: 4, poison: 5, up: { dmg: 6, poison: 7 } },
  { id: 'riposte', name: 'Riposte', cost: 1, type: 'attack', rarity: 'uncommon', text: 'Deal 6 damage. Gain 6 Block.', dmg: 6, block: 6, up: { dmg: 9, block: 9 } },
  { id: 'wild-swing', name: 'Wild Swing', cost: 2, type: 'attack', rarity: 'uncommon', text: 'Deal 13 damage.', dmg: 13, up: { dmg: 18 } },
  { id: 'second-wind', name: 'Second Wind', cost: 1, type: 'skill', rarity: 'uncommon', text: 'Heal 6 HP. Draw 1 card.', heal: 6, draw: 1, up: { heal: 10, draw: 2 } },
  { id: 'chain-lightning', name: 'Chain Lightning', cost: 2, type: 'attack', rarity: 'uncommon', text: 'Deal 6 damage to ALL enemies. Apply 1 Weak to all.', dmg: 6, aoe: true, weak: 1, up: { dmg: 9, aoe: true, weak: 1 } },
  { id: 'blood-pact', name: 'Blood Pact', cost: 0, type: 'skill', rarity: 'rare', text: 'Lose 4 HP. Gain 3 Energy.', hpCost: 4, energy: 3, up: { hpCost: 2, energy: 3 } },
  { id: 'dragons-breath', name: "Dragon's Breath", cost: 3, type: 'attack', rarity: 'rare', text: 'Deal 18 damage. Apply 6 Poison.', dmg: 18, poison: 6, up: { dmg: 24, poison: 8 } },
  { id: 'aegis-form', name: 'Aegis Form', cost: 2, type: 'skill', rarity: 'rare', text: 'Gain 16 Block. Gain 2 Strength.', block: 16, strength: 2, up: { block: 21, strength: 3 } },
  { id: 'meteor', name: 'Meteor', cost: 3, type: 'attack', rarity: 'rare', text: 'Deal 16 damage to ALL enemies.', dmg: 16, aoe: true, up: { dmg: 21, aoe: true } },
];

export function cardDef(id) {
  return CARDS.find((c) => c.id === id);
}

export function rewardPool(rng) {
  const pool = CARDS.filter((c) => c.rarity !== 'starter');
  const weighted = [];
  for (const card of pool) {
    const copies = card.rarity === 'common' ? 5 : card.rarity === 'uncommon' ? 3 : 1;
    for (let i = 0; i < copies; i += 1) weighted.push(card);
  }
  return rng.shuffle(weighted).slice(0, 3);
}

// Enemies: hp is a range rolled at spawn, intents cycle by turn so the player
// can plan around what comes next. `hits` splits an attack into several.
export const ENEMIES = {
  'cinder-rat': {
    name: 'Cinder Rat', emoji: '🐀', hp: [16, 22], gold: [9, 14],
    intents: [
      { kind: 'attack', dmg: 5 },
      { kind: 'attack', dmg: 7 },
      { kind: 'block', block: 6 },
    ],
  },
  'ash-slime': {
    name: 'Ash Slime', emoji: '🦠', hp: [20, 26], gold: [9, 14],
    intents: [
      { kind: 'attack', dmg: 6 },
      { kind: 'debuff', weak: 1 },
      { kind: 'attack', dmg: 8 },
    ],
  },
  'gloom-bat': {
    name: 'Gloom Bat', emoji: '🦇', hp: [14, 20], gold: [9, 14],
    intents: [
      { kind: 'attack', dmg: 4, hits: 2 },
      { kind: 'attack', dmg: 6 },
      { kind: 'block', block: 8 },
    ],
  },
  'cinder-brute': {
    name: 'Cinder Brute', emoji: '🦍', hp: [44, 52], gold: [26, 36], elite: true,
    intents: [
      { kind: 'attack', dmg: 10 },
      { kind: 'buff', strength: 2 },
      { kind: 'attack', dmg: 15 },
      { kind: 'block', block: 10 },
    ],
  },
  'hollow-wraith': {
    name: 'Hollow Wraith', emoji: '👻', hp: [40, 48], gold: [26, 36], elite: true,
    intents: [
      { kind: 'attack', dmg: 8, vuln: 1 },
      { kind: 'attack', dmg: 13 },
      { kind: 'block', block: 10 },
      { kind: 'debuff', weak: 1 },
    ],
  },
  'ember-king': {
    name: 'The Ember King', emoji: '👑', hp: [95, 95], gold: [0, 0], boss: true,
    intents: [
      { kind: 'attack', dmg: 13 },
      { kind: 'attack', dmg: 9, weak: 1 },
      { kind: 'buff', strength: 3 },
      { kind: 'attack', dmg: 18 },
      { kind: 'block', block: 12 },
    ],
  },
};

export const ENCOUNTERS = {
  early: ['cinder-rat', 'ash-slime', 'gloom-bat'],
  mid: ['cinder-rat', 'ash-slime', 'gloom-bat', 'cinder-rat'],
  elite: ['cinder-brute', 'hollow-wraith'],
  boss: ['ember-king'],
};

// Relics: passive powers that bend a run. Each hook is named for where the
// engine calls it, so the dossier outline reads like a design doc.
export const RELICS = [
  { id: 'ember-heart', name: 'Ember Heart', emoji: '❤️‍🔥', text: 'Heal 8 HP after each combat.' },
  { id: 'whetstone', name: 'Whetstone', emoji: '🪨', text: 'Your attacks deal +2 damage.' },
  { id: 'aegis-charm', name: 'Aegis Charm', emoji: '🛡️', text: 'Start each combat with 8 Block.' },
  { id: 'swift-boots', name: 'Swift Boots', emoji: '🥾', text: 'Draw 1 extra card each turn.' },
  { id: 'blood-vial', name: 'Blood Vial', emoji: '🧪', text: 'Raise your Max HP by 12.' },
  { id: 'coin-purse', name: 'Coin Purse', emoji: '👛', text: 'Gain 30 Gold now, and 5 Gold after each combat.' },
];

export function relicDef(id) {
  return RELICS.find((r) => r.id === id);
}

export const EVENTS = [
  {
    id: 'shrine',
    title: 'Smouldering Shrine',
    text: 'A shrine of cold ash hums with old heat. An offering bowl waits, and behind it a cracked idol glints gold.',
    choices: [
      { label: 'Offer 6 HP', sub: 'Gain 45 Gold', hp: -6, gold: 45 },
      { label: 'Pray quietly', sub: 'Heal 10 HP', heal: 10 },
      { label: 'Walk away', sub: 'Nothing happens' },
    ],
  },
  {
    id: 'merchant',
    title: 'Wandering Merchant',
    text: 'A hooded merchant blocks the tunnel, cart rattling with vials. "Tired blood, fresh blood — I buy both," she says.',
    choices: [
      { label: 'Sell blood (lose 8 HP)', sub: 'Gain 55 Gold', hp: -8, gold: 55 },
      { label: 'Buy a tonic (25 Gold)', sub: 'Heal 14 HP', goldCost: 25, heal: 14 },
      { label: 'Walk away', sub: 'Nothing happens' },
    ],
  },
];
