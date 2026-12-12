// Renderer for Emberdeep: every screen is plain DOM, so the game is legible
// at a glance and every screenshot is the game itself, not a picture of it.
// The renderer never owns numbers; it only shows what state.js and
// combat.js computed, through the hooks main.js binds.
import { cardDef, relicDef, TUNING } from './config.js';
import { nodeById } from './state.js';
import { intentText } from './combat.js';

let hooks = {};

export function bindHooks(h) {
  hooks = h;
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function showScreen(name) {
  for (const s of document.querySelectorAll('.screen')) s.classList.remove('active');
  const target = document.getElementById(`screen-${name}`);
  if (target) target.classList.add('active');
}

export function cardEl(card, opts = {}) {
  const def = cardDef(card.id);
  const effect = card.upgraded && def.up ? { ...def, ...def.up } : def;
  const node = el('div', `card rarity-${def.rarity}${card.upgraded ? ' upgraded' : ''}`);
  const cost = el('div', 'card-cost', String(effect.cost));
  node.appendChild(cost);
  node.appendChild(el('div', 'card-name', effect.name + (card.upgraded ? ' +' : '')));
  node.appendChild(el('div', 'card-type', def.type.toUpperCase()));
  node.appendChild(el('div', 'card-text', effect.text));
  if (opts.onClick) {
    node.addEventListener('click', (ev) => {
      ev.stopPropagation();
      opts.onClick();
    });
  }
  if (opts.disabled) node.classList.add('disabled');
  if (opts.selected) node.classList.add('selected');
  return node;
}

export function renderHUD(run) {
  const hud = document.getElementById('hud');
  hud.innerHTML = '';
  const hp = el('div', 'hud-item', `❤️ ${run.hp} / ${run.maxHp}`);
  hud.appendChild(hp);
  hud.appendChild(el('div', 'hud-item', `🪙 ${run.gold} gold`));
  hud.appendChild(el('div', 'hud-item', `🗺️ Floor ${run.floor}`));
  hud.appendChild(el('div', 'hud-item', `🃏 Deck ${run.deck.length}`));
  if (run.combat) {
    hud.appendChild(el('div', 'hud-item', `📥 Draw ${run.drawPile.length}`));
    hud.appendChild(el('div', 'hud-item', `📤 Discard ${run.discardPile.length}`));
  }
  const relicBox = el('div', 'hud-relics');
  for (const relic of run.relics) {
    const def = relicDef(relic.id);
    const badge = el('span', 'relic-badge', def.emoji);
    badge.title = `${def.name}: ${def.text}`;
    relicBox.appendChild(badge);
  }
  hud.appendChild(relicBox);
  const deckBtn = el('button', 'hud-btn', 'Deck (D)');
  deckBtn.addEventListener('click', () => hooks.onDeckView && hooks.onDeckView());
  hud.appendChild(deckBtn);
  const muteBtn = el('button', 'hud-btn', hooks.isMuted && hooks.isMuted() ? '🔇 Muted' : '🔊 Sound');
  muteBtn.addEventListener('click', () => hooks.onMute && hooks.onMute());
  hud.appendChild(muteBtn);
}

export function renderTitle(run) {
  showScreen('title');
  const box = document.getElementById('screen-title');
  box.innerHTML = '';
  box.appendChild(el('div', 'title-kicker', 'A ROGUELIKE DECKBUILDER'));
  const title = el('h1', 'game-title', 'EMBERDEEP');
  box.appendChild(title);
  box.appendChild(el('p', 'title-sub', 'Delve the burning dark. Build your deck, outwit the intents, and slay the Ember King.'));
  const best = run.best > 0 ? el('p', 'title-best', `Best run: reached floor ${run.best}`) : null;
  if (best) box.appendChild(best);
  const start = el('button', 'big-btn', '▶ Begin the Descent');
  start.addEventListener('click', () => hooks.onStart && hooks.onStart());
  box.appendChild(start);
  const how = el('div', 'howto');
  how.innerHTML = '<b>How to play:</b> Pick a room on the map. In combat, click a card to play it — '
    + 'single-target attacks hit the enemy you click. Watch each enemy’s intent, spend your 3 Energy well, '
    + 'and end your turn when you mean it. Win rooms to earn gold and new cards. Rest heals, shops sell, '
    + 'relics bend the rules. Reach the throne and end the run.';
  box.appendChild(how);
  box.appendChild(el('p', 'title-keys', 'Keys: 1–9 play cards · E end turn · D deck · M mute'));
  renderHUD(run);
}

const NODE_ICON = { combat: '⚔️', elite: '💀', rest: '🔥', shop: '🛒', treasure: '💰', boss: '👑' };
const NODE_LABEL = { combat: 'Combat', elite: 'Elite', rest: 'Rest', shop: 'Shop', treasure: 'Treasure', boss: 'Boss' };

export function renderMap(run) {
  showScreen('map');
  renderHUD(run);
  const box = document.getElementById('screen-map');
  box.innerHTML = '';
  box.appendChild(el('h2', 'screen-head', `The Descent — Floor ${run.floor}`));
  box.appendChild(el('p', 'screen-sub', 'Choose your next room. The road ahead is yours to pick — elites pay in relics, rest heals, shops sell.'));
  const wrap = el('div', 'map-wrap');
  wrap.innerHTML = '<svg class="map-svg" viewBox="0 0 900 460"></svg>';
  const svg = wrap.querySelector('.map-svg');
  box.appendChild(wrap);
  const pos = (node) => ({ x: 150 + node.col * 300, y: 50 + node.row * 80 });
  const edgeMarks = [];
  for (const node of run.map) {
    for (const nextId of node.next) {
      const target = nodeById(run, nextId);
      const a = pos(node);
      const b = pos(target);
      edgeMarks.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="map-edge"/>`);
    }
  }
  const nodeMarks = [];
  for (const node of run.map) {
    const p = pos(node);
    const cls = 'map-node'
      + (node.done ? ' done' : '')
      + (run.availableNodeIds.includes(node.id) ? ' available' : '');
    const here = run.currentNodeId === node.id
      ? `<text x="${p.x}" y="${p.y - 42}" class="map-here">▼ YOU</text>`
      : '';
    nodeMarks.push(
      `<g class="${cls}" data-node="${node.id}">`
      + `<circle cx="${p.x}" cy="${p.y}" r="${node.type === 'boss' ? 34 : 26}"/>`
      + `<text x="${p.x}" y="${p.y + 8}" class="map-icon">${NODE_ICON[node.type]}</text>`
      + `<text x="${p.x}" y="${p.y + 46}" class="map-label">${NODE_LABEL[node.type]}</text>`
      + here
      + '</g>',
    );
  }
  svg.innerHTML = edgeMarks.join('') + nodeMarks.join('');
  for (const g of svg.querySelectorAll('g.map-node.available')) {
    g.addEventListener('click', () => hooks.onNode && hooks.onNode(Number(g.dataset.node)));
  }
}

export function renderCombat(run) {
  const combat = run.combat;
  if (!combat) return;
  showScreen('combat');
  renderHUD(run);
  const box = document.getElementById('screen-combat');
  box.innerHTML = '';
  const stage = el('div', 'combat-stage');
  const foes = el('div', 'foes');
  combat.enemies.forEach((enemy, index) => {
    const foe = el('div', `foe${enemy.alive ? '' : ' dead'}${hooks.pendingCardIndex && hooks.pendingCardIndex() >= 0 && enemy.alive ? ' targetable' : ''}`);
    foe.appendChild(el('div', 'foe-emoji', enemy.emoji));
    foe.appendChild(el('div', 'foe-name', enemy.name + (enemy.elite ? ' ★' : '')));
    const bar = el('div', 'hp-bar');
    const fill = el('div', 'hp-fill');
    fill.style.width = `${Math.max(0, (enemy.hp / enemy.maxHp) * 100)}%`;
    bar.appendChild(fill);
    bar.appendChild(el('span', 'hp-text', `${Math.max(0, enemy.hp)} / ${enemy.maxHp}`));
    foe.appendChild(bar);
    if (enemy.block > 0) foe.appendChild(el('div', 'foe-block', `🛡️ ${enemy.block}`));
    if (enemy.alive) {
      const intent = el('div', 'foe-intent', intentText(enemy));
      intent.title = `Next: ${intentText(enemy)}`;
      foe.appendChild(intent);
    }
    const statuses = [];
    if (enemy.strength) statuses.push(`💪 ${enemy.strength}`);
    if (enemy.weak) statuses.push(`🥀 Weak ${enemy.weak}`);
    if (enemy.vuln) statuses.push(`🎯 Vuln ${enemy.vuln}`);
    if (enemy.poison) statuses.push(`☠️ Poison ${enemy.poison}`);
    if (statuses.length) foe.appendChild(el('div', 'foe-status', statuses.join('  ')));
    if (enemy.alive && hooks.pendingCardIndex && hooks.pendingCardIndex() >= 0) {
      foe.addEventListener('click', () => hooks.onTarget && hooks.onTarget(index));
    }
    foes.appendChild(foe);
  });
  stage.appendChild(foes);
  const player = el('div', 'player-panel');
  player.appendChild(el('div', 'player-emoji', '🧙'));
  const pbar = el('div', 'hp-bar player-hp');
  const pfill = el('div', 'hp-fill');
  pfill.style.width = `${Math.max(0, (run.hp / run.maxHp) * 100)}%`;
  pbar.appendChild(pfill);
  pbar.appendChild(el('span', 'hp-text', `You: ${run.hp} / ${run.maxHp}`));
  player.appendChild(pbar);
  const pstats = [];
  if (combat.block > 0) pstats.push(`🛡️ Block ${combat.block}`);
  if (combat.strength) pstats.push(`💪 Str ${combat.strength}`);
  if (combat.weak) pstats.push(`🥀 Weak ${combat.weak}`);
  if (combat.vuln) pstats.push(`🎯 Vuln ${combat.vuln}`);
  if (combat.poison) pstats.push(`☠️ Poison ${combat.poison}`);
  player.appendChild(el('div', 'player-status', pstats.join('   ') || 'No statuses — fight clean.'));
  const energy = el('div', 'energy-row');
  for (let i = 0; i < combat.maxEnergy; i += 1) {
    energy.appendChild(el('span', `energy-orb${i < combat.energy ? ' lit' : ''}`, '●'));
  }
  energy.appendChild(el('span', 'energy-text', `${combat.energy} / ${combat.maxEnergy} Energy — Turn ${combat.turn}`));
  player.appendChild(energy);
  stage.appendChild(player);
  box.appendChild(stage);
  if (hooks.pendingCardIndex && hooks.pendingCardIndex() >= 0) {
    box.appendChild(el('p', 'target-hint', '👆 Click an enemy to strike it — or click the card again to cancel.'));
  }
  const hand = el('div', 'hand');
  run.hand.forEach((card, index) => {
    const def = cardDef(card.id);
    const effect = card.upgraded && def.up ? { ...def, ...def.up } : def;
    const playable = effect.cost <= combat.energy;
    const node = cardEl(card, {
      disabled: !playable,
      selected: hooks.pendingCardIndex && hooks.pendingCardIndex() === index,
      onClick: () => hooks.onPlayCard && hooks.onPlayCard(index),
    });
    node.title = `${effect.name} — ${effect.text}`;
    hand.appendChild(node);
  });
  box.appendChild(hand);
  const controls = el('div', 'combat-controls');
  const endBtn = el('button', 'big-btn end-turn', 'End Turn (E)');
  endBtn.addEventListener('click', () => hooks.onEndTurn && hooks.onEndTurn());
  controls.appendChild(endBtn);
  box.appendChild(controls);
  const log = el('div', 'combat-log', combat.log[combat.log.length - 1] || 'Your move. Click a card, then an enemy.');
  box.appendChild(log);
}

export function floatText(container, text, kind) {
  const span = el('span', `float-text ${kind || ''}`, text);
  span.style.left = `${20 + Math.random() * 60}%`;
  container.appendChild(span);
  window.setTimeout(() => span.remove(), 950);
}

export function renderReward(run, choices, relicWon, goldEarned) {
  showScreen('reward');
  renderHUD(run);
  const box = document.getElementById('screen-reward');
  box.innerHTML = '';
  box.appendChild(el('h2', 'screen-head', '⚔️ Victory!'));
  const gold = goldEarned ?? (run.combat ? run.combat.goldEarned || 0 : 0);
  box.appendChild(el('p', 'screen-sub', `Room cleared. You earned ${gold} gold.`));
  if (relicWon) {
    const relicBox = el('div', 'relic-won', `${relicWon.emoji} Relic: ${relicWon.name} — ${relicWon.text}`);
    box.appendChild(relicBox);
  }
  box.appendChild(el('h3', 'reward-head', 'Choose a card to add to your deck:'));
  const row = el('div', 'reward-row');
  for (const card of choices) {
    row.appendChild(cardEl(card, { onClick: () => hooks.onRewardPick && hooks.onRewardPick(card) }));
  }
  box.appendChild(row);
  const skip = el('button', 'big-btn', 'Skip — keep my deck lean');
  skip.addEventListener('click', () => hooks.onRewardSkip && hooks.onRewardSkip());
  box.appendChild(skip);
}

export function renderShop(run, stock) {
  showScreen('shop');
  renderHUD(run);
  const box = document.getElementById('screen-shop');
  box.innerHTML = '';
  box.appendChild(el('h2', 'screen-head', '🛒 Tunnel Shop'));
  box.appendChild(el('p', 'screen-sub', `Spend your gold wisely — the King does not sell mercy. You hold ${run.gold} gold.`));
  const row = el('div', 'reward-row');
  for (const item of stock.cards) {
    const wrap = el('div', 'shop-item');
    wrap.appendChild(cardEl(item.card, {}));
    const buy = el('button', 'shop-btn', `Buy — ${item.price} gold`);
    buy.disabled = run.gold < item.price || item.sold;
    if (item.sold) buy.textContent = 'Sold';
    buy.addEventListener('click', () => hooks.onShopBuy && hooks.onShopBuy(item));
    wrap.appendChild(buy);
    row.appendChild(wrap);
  }
  box.appendChild(row);
  const relicRow = el('div', 'shop-relic');
  relicRow.appendChild(el('span', 'shop-relic-text', `${stock.relic.emoji} ${stock.relic.name} — ${stock.relic.text}`));
  const relicBuy = el('button', 'shop-btn', `Buy relic — ${TUNING.shopRelicPrice} gold`);
  relicBuy.disabled = run.gold < TUNING.shopRelicPrice || stock.relicSold;
  if (stock.relicSold) relicBuy.textContent = 'Sold';
  relicBuy.addEventListener('click', () => hooks.onShopRelic && hooks.onShopRelic());
  relicRow.appendChild(relicBuy);
  box.appendChild(relicRow);
  const leave = el('button', 'big-btn', 'Leave the shop');
  leave.addEventListener('click', () => hooks.onShopLeave && hooks.onShopLeave());
  box.appendChild(leave);
}

export function renderRest(run) {
  showScreen('rest');
  renderHUD(run);
  const box = document.getElementById('screen-rest');
  box.innerHTML = '';
  box.appendChild(el('h2', 'screen-head', '🔥 Campfire'));
  box.appendChild(el('p', 'screen-sub', 'A rare warm dark. Rest your wounds, or sharpen a card for the road ahead.'));
  const row = el('div', 'rest-row');
  const heal = el('button', 'big-btn', `Rest — heal ${Math.floor(run.maxHp * TUNING.restHealFrac)} HP`);
  heal.addEventListener('click', () => hooks.onRestHeal && hooks.onRestHeal());
  row.appendChild(heal);
  const upgrade = el('button', 'big-btn', 'Sharpen — upgrade a card');
  upgrade.addEventListener('click', () => hooks.onRestUpgrade && hooks.onRestUpgrade());
  row.appendChild(upgrade);
  box.appendChild(row);
}

export function renderEvent(run, event) {
  showScreen('event');
  renderHUD(run);
  const box = document.getElementById('screen-event');
  box.innerHTML = '';
  box.appendChild(el('h2', 'screen-head', `❓ ${event.title}`));
  box.appendChild(el('p', 'screen-sub', event.text));
  const row = el('div', 'event-row');
  for (const choice of event.choices) {
    const btn = el('button', 'big-btn event-btn', `${choice.label} — ${choice.sub}`);
    if (choice.goldCost && run.gold < choice.goldCost) btn.disabled = true;
    btn.addEventListener('click', () => hooks.onEventChoice && hooks.onEventChoice(choice));
    row.appendChild(btn);
  }
  box.appendChild(row);
}

export function renderEnd(run, won) {
  showScreen('end');
  renderHUD(run);
  const box = document.getElementById('screen-end');
  box.innerHTML = '';
  box.appendChild(el('div', 'end-emoji', won ? '🏆' : '💀'));
  box.appendChild(el('h2', 'screen-head', won ? 'THE EMBER KING FALLS' : 'THE DEEP CLAIMS YOU'));
  box.appendChild(el('p', 'screen-sub', won
    ? 'The throne is ash, the deck is legend. Your run is complete — the Deep remembers.'
    : 'Your deck scatters like embers. The Deep keeps what it takes — but every run teaches the next.'));
  const stats = el('div', 'end-stats');
  stats.innerHTML = `<div>Floor reached: <b>${run.floor}</b></div>`
    + `<div>Enemies slain: <b>${run.kills}</b></div>`
    + `<div>Cards played: <b>${run.cardsPlayed}</b></div>`
    + `<div>Damage dealt: <b>${run.damageDealt}</b></div>`
    + `<div>Gold held: <b>${run.gold}</b></div>`
    + `<div>Deck size: <b>${run.deck.length}</b> cards</div>`;
  box.appendChild(stats);
  const again = el('button', 'big-btn', '↻ New Run');
  again.addEventListener('click', () => hooks.onNewRun && hooks.onNewRun());
  box.appendChild(again);
}

export function renderDeckOverlay(run, mode, onPick) {
  const overlay = document.getElementById('deck-overlay');
  overlay.innerHTML = '';
  overlay.classList.add('open');
  overlay.appendChild(el('h2', 'screen-head', mode === 'upgrade' ? 'Choose a card to upgrade' : `Your Deck — ${run.deck.length} cards`));
  const grid = el('div', 'deck-grid');
  const counts = new Map();
  for (const card of run.deck) {
    const key = `${card.id}:${card.upgraded ? 'up' : ''}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  for (const [key, count] of counts) {
    const [id, up] = key.split(':');
    const card = { id, upgraded: up === 'up', uid: key };
    const wrap = el('div', 'deck-card');
    wrap.appendChild(cardEl(card, {
      onClick: mode === 'upgrade' && !card.upgraded
        ? () => onPick && onPick(card)
        : undefined,
    }));
    if (count > 1) wrap.appendChild(el('div', 'deck-count', `x${count}`));
    grid.appendChild(wrap);
  }
  overlay.appendChild(grid);
  const close = el('button', 'big-btn', 'Close');
  close.addEventListener('click', () => overlay.classList.remove('open'));
  overlay.appendChild(close);
}

export function closeDeckOverlay() {
  const overlay = document.getElementById('deck-overlay');
  if (overlay) overlay.classList.remove('open');
}
