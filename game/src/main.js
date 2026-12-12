// Emberdeep boot and screen router: title → map → rooms → boss → end.
// main.js owns the flow between screens; the engine owns the numbers and
// render.js owns the pixels, so each file has exactly one job.
import { TUNING, EVENTS, rewardPool, cardDef, relicDef, RELICS } from './config.js';
import {
  createRun, nodeById, rollEncounter, spawnEnemy, addRelic, hasRelic,
} from './state.js';
import { startCombat, playCard, endPlayerTurn } from './combat.js';
import * as render from './render.js';
import { sfx, ensureAudio, toggleMute, isMuted } from './audio.js';
import { applyShot } from './shots.js';

let run = createRun((Math.random() * 0xffffffff) >>> 0);
let pendingCard = null;
let shopStock = null;
let rewardChoices = null;
let rewardRelic = null;
let currentEvent = null;

function saveBest() {
  try {
    const best = Number(window.localStorage.getItem('emberdeep-best') || 0);
    if (run.floor > best) window.localStorage.setItem('emberdeep-best', String(run.floor));
    run.best = Math.max(best, run.floor);
  } catch {
    run.best = 0;
  }
}

function loadBest() {
  try {
    run.best = Number(window.localStorage.getItem('emberdeep-best') || 0);
  } catch {
    run.best = 0;
  }
}

function newRun(seed) {
  run = createRun(seed ?? ((Math.random() * 0xffffffff) >>> 0));
  pendingCard = null;
  shopStock = null;
  rewardChoices = null;
  rewardRelic = null;
  currentEvent = null;
  loadBest();
  render.renderTitle(run);
}

function enterNode(nodeId) {
  const node = nodeById(run, nodeId);
  if (!node || !run.availableNodeIds.includes(nodeId)) return;
  ensureAudio();
  sfx.click();
  node.done = true;
  run.currentNodeId = nodeId;
  run.availableNodeIds = node.next.slice();
  run.floor += 1;
  saveBest();
  if (node.type === 'combat') {
    const kind = node.row >= 2 ? 'mid' : 'early';
    startCombat(run, rollEncounter(run, kind));
    render.renderCombat(run);
  } else if (node.type === 'elite') {
    startCombat(run, rollEncounter(run, 'elite'));
    render.renderCombat(run);
  } else if (node.type === 'boss') {
    startCombat(run, [spawnEnemy(run, 'ember-king')]);
    render.renderCombat(run);
  } else if (node.type === 'rest') {
    render.renderRest(run);
  } else if (node.type === 'shop') {
    openShop();
  } else if (node.type === 'treasure') {
    const pool = RELICS.filter((r) => !hasRelic(run, r.id));
    const relic = addRelic(run, run.rng.pick(pool.length ? pool : RELICS).id);
    run.gold += 40;
    sfx.relic();
    rewardChoices = rewardPool(run.rng);
    rewardRelic = relic;
    render.renderReward(run, rewardChoices, rewardRelic, 40);
  }
}

function afterCombat() {
  const combat = run.combat;
  if (!combat || !combat.over) return;
  if (!combat.won) {
    saveBest();
    sfx.lose();
    render.renderEnd(run, false);
    return;
  }
  const node = nodeById(run, run.currentNodeId);
  if (node && node.type === 'boss') {
    saveBest();
    sfx.win();
    render.renderEnd(run, true);
    return;
  }
  sfx.win();
  rewardRelic = null;
  if (node && node.type === 'elite') {
    const pool = RELICS.filter((r) => !hasRelic(run, r.id));
    rewardRelic = addRelic(run, run.rng.pick(pool.length ? pool : RELICS).id);
    if (rewardRelic) sfx.relic();
  }
  rewardChoices = rewardPool(run.rng);
  render.renderReward(run, rewardChoices, rewardRelic);
}

function openShop() {
  const cards = rewardPool(run.rng).map((card) => ({
    card: { ...card, uid: Math.random().toString(36).slice(2, 9) },
    price: TUNING.shopCardPrices[card.rarity] || 46,
    sold: false,
  }));
  const relicPool = RELICS.filter((r) => !hasRelic(run, r.id));
  shopStock = {
    cards,
    relic: run.rng.pick(relicPool.length ? relicPool : RELICS),
    relicSold: false,
  };
  render.renderShop(run, shopStock);
}

function openEvent() {
  currentEvent = run.rng.pick(EVENTS);
  render.renderEvent(run, currentEvent);
}

render.bindHooks({
  isMuted,
  pendingCardIndex: () => (pendingCard == null ? -1 : pendingCard),
  onStart() {
    ensureAudio();
    sfx.play();
    render.renderMap(run);
  },
  onNode(nodeId) {
    enterNode(nodeId);
  },
  onPlayCard(handIndex) {
    if (!run.combat || run.combat.over) return;
    const card = run.hand[handIndex];
    if (!card) return;
    const def = cardDef(card.id);
    const effect = card.upgraded && def.up ? { ...def, ...def.up } : def;
    if (effect.cost > run.combat.energy) return;
    if (effect.dmg && !effect.aoe) {
      if (pendingCard === handIndex) {
        pendingCard = null;
        render.renderCombat(run);
        return;
      }
      pendingCard = handIndex;
      render.renderCombat(run);
      return;
    }
    resolveCard(handIndex, 0);
  },
  onTarget(enemyIndex) {
    if (pendingCard == null) return;
    resolveCard(pendingCard, enemyIndex);
  },
  onEndTurn() {
    if (!run.combat || run.combat.over) return;
    pendingCard = null;
    sfx.click();
    endPlayerTurn(run);
    if (run.combat.over) afterCombat();
    else render.renderCombat(run);
  },
  onRewardPick(card) {
    run.deck.push({ ...card, uid: Math.random().toString(36).slice(2, 9) });
    sfx.coin();
    advanceFromReward();
  },
  onRewardSkip() {
    sfx.click();
    advanceFromReward();
  },
  onShopBuy(item) {
    if (run.gold < item.price || item.sold) return;
    run.gold -= item.price;
    item.sold = true;
    run.deck.push(item.card);
    sfx.coin();
    render.renderShop(run, shopStock);
  },
  onShopRelic() {
    if (run.gold < TUNING.shopRelicPrice || shopStock.relicSold) return;
    run.gold -= TUNING.shopRelicPrice;
    shopStock.relicSold = true;
    addRelic(run, shopStock.relic.id);
    sfx.relic();
    render.renderShop(run, shopStock);
  },
  onShopLeave() {
    sfx.click();
    render.renderMap(run);
  },
  onRestHeal() {
    const heal = Math.floor(run.maxHp * TUNING.restHealFrac);
    run.hp = Math.min(run.maxHp, run.hp + heal);
    sfx.heal();
    render.renderMap(run);
  },
  onRestUpgrade() {
    render.renderDeckOverlay(run, 'upgrade', (card) => {
      const found = run.deck.find((c) => c.id === card.id && !c.upgraded);
      if (found) found.upgraded = true;
      sfx.relic();
      render.closeDeckOverlay();
      render.renderMap(run);
    });
  },
  onEventChoice(choice) {
    if (choice.goldCost && run.gold < choice.goldCost) return;
    if (choice.goldCost) run.gold -= choice.goldCost;
    if (choice.gold) run.gold += choice.gold;
    if (choice.hp) run.hp = Math.max(1, run.hp + choice.hp);
    if (choice.heal) {
      run.hp = Math.min(run.maxHp, run.hp + choice.heal);
      sfx.heal();
    } else {
      sfx.coin();
    }
    render.renderMap(run);
  },
  onDeckView() {
    render.renderDeckOverlay(run, 'view');
  },
  onMute() {
    toggleMute();
    render.renderHUD(run);
    if (run.status === 'combat') render.renderCombat(run);
  },
  onNewRun() {
    newRun();
  },
});

function resolveCard(handIndex, targetIndex) {
  const before = run.combat.enemies.filter((e) => e.alive).map((e) => e.hp);
  const result = playCard(run, handIndex, targetIndex);
  pendingCard = null;
  if (!result.ok) {
    render.renderCombat(run);
    return;
  }
  const stage = document.querySelector('.combat-stage');
  if (stage && result.results) {
    for (const hit of result.results) {
      if (hit.dealt > 0) {
        render.floatText(stage, `-${hit.dealt}`, 'dmg');
        sfx.hit();
      }
    }
  }
  if (result.effect.block) sfx.block();
  if (result.effect.heal) sfx.heal();
  if (result.effect.draw) sfx.play();
  if (result.won || (run.combat && run.combat.over)) afterCombat();
  else render.renderCombat(run);
}

function advanceFromReward() {
  const node = nodeById(run, run.currentNodeId);
  if (node && node.type === 'treasure' && run.rng.next() < 0.5) {
    openEvent();
    return;
  }
  render.renderMap(run);
}

document.addEventListener('keydown', (ev) => {
  if (ev.key >= '1' && ev.key <= '9' && run.combat && !run.combat.over) {
    const index = Number(ev.key) - 1;
    const cardEl = document.querySelectorAll('.hand .card')[index];
    if (run.hand[index] && cardEl) cardEl.click();
  }
  if (ev.key === 'e' || ev.key === 'E') {
    if (run.combat && !run.combat.over) {
      pendingCard = null;
      endPlayerTurn(run);
      if (run.combat.over) afterCombat();
      else render.renderCombat(run);
    }
  }
  if (ev.key === 'd' || ev.key === 'D') render.renderDeckOverlay(run, 'view');
  if (ev.key === 'm' || ev.key === 'M') {
    toggleMute();
    render.renderHUD(run);
  }
  if (ev.key === 'Escape') render.closeDeckOverlay();
});

loadBest();
render.renderTitle(run);
applyShot({
  showCombat(r) {
    run = r;
    render.renderCombat(r);
  },
  showMap(r) {
    run = r;
    render.renderMap(r);
  },
  showReward(r, choices, relic) {
    run = r;
    render.renderReward(r, choices, relic);
  },
  showEnd(r, won) {
    run = r;
    render.renderEnd(r, won);
  },
  showShopDemo(r) {
    run = r;
    openShop();
  },
  floatText(container, text, kind) {
    render.floatText(container, text, kind);
  },
});
