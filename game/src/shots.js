// Screenshot presets for Emberdeep: `?shot=combat` (and friends) drops the
// game straight into a dense, readable scene, so the maker's screenshots are
// real renders of the game's own code at its best, never staged pictures.
import { createRun, addRelic, spawnEnemy } from './state.js';
import { startCombat, playCard } from './combat.js';

function demoRun() {
  const run = createRun(20261212);
  run.hp = 58;
  run.gold = 132;
  run.floor = 4;
  addRelic(run, 'whetstone');
  addRelic(run, 'ember-heart');
  addRelic(run, 'swift-boots');
  const extra = ['cleave', 'ember-bolt', 'leech-fang', 'iron-wall', 'riposte', 'rally'];
  for (const id of extra) {
    run.deck.push({ uid: `demo-${id}`, id, upgraded: id === 'cleave' });
  }
  return run;
}

function demoCombat(api) {
  const run = demoRun();
  const foes = [spawnEnemy(run, 'cinder-brute'), spawnEnemy(run, 'ash-slime')];
  foes[0].hp = 31;
  foes[1].hp = 12;
  foes[0].block = 6;
  startCombat(run, foes);
  run.hand = [
    { uid: 's1', id: 'cleave', upgraded: true },
    { uid: 's2', id: 'ember-bolt', upgraded: false },
    { uid: 's3', id: 'leech-fang', upgraded: false },
    { uid: 's4', id: 'iron-wall', upgraded: false },
    { uid: 's5', id: 'quick-jab', upgraded: false },
    { uid: 's6', id: 'rally', upgraded: false },
  ];
  run.combat.energy = 3;
  api.showCombat(run);
  const result = playCard(run, 0, 0);
  if (result.ok) {
    api.showCombat(run);
    const stage = document.querySelector('.combat-stage');
    if (stage) {
      for (const hit of result.results || []) {
        if (hit.dealt > 0) api.floatText(stage, `-${hit.dealt}`, 'dmg');
      }
    }
  }
  return run;
}

export function applyShot(api) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot || shot === 'title') return;
  if (shot === 'combat') {
    demoCombat(api);
    return;
  }
  if (shot === 'map') {
    const run = demoRun();
    run.currentNodeId = 1;
    run.availableNodeIds = [3, 4, 5];
    run.map[0].done = true;
    run.map[1].done = true;
    api.showMap(run);
    return;
  }
  if (shot === 'reward') {
    const run = demoRun();
    run.combat = { goldEarned: 14 };
    const choices = ['dragons-breath', 'aegis-form', 'venom-dagger'].map((id) => ({
      uid: `rw-${id}`,
      id,
      upgraded: false,
    }));
    api.showReward(run, choices, { emoji: '🛡️', name: 'Aegis Charm', text: 'Start each combat with 8 Block.' });
    return;
  }
  if (shot === 'victory') {
    const run = demoRun();
    run.floor = 6;
    run.kills = 11;
    run.cardsPlayed = 47;
    run.damageDealt = 312;
    run.gold = 148;
    api.showEnd(run, true);
    return;
  }
  if (shot === 'shop') {
    const run = demoRun();
    api.showShopDemo(run);
    return;
  }
}
