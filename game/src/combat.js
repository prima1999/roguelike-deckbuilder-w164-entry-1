// Combat engine for Emberdeep: energy, hands, intents, block, poison, weak,
// vulnerable and strength. The engine owns the numbers; render.js only shows
// them, so a screenshot and a played turn can never disagree.
import { TUNING, ENEMIES, cardDef } from './config.js';
import { hasRelic, drawCards } from './state.js';

export function startCombat(run, enemies) {
  run.combat = {
    enemies,
    energy: TUNING.baseEnergy,
    maxEnergy: TUNING.baseEnergy,
    block: 0,
    strength: 0,
    weak: 0,
    vuln: 0,
    poison: 0,
    turn: 1,
    log: [],
    over: false,
    won: false,
  };
  run.drawPile = run.rng.shuffle(run.deck);
  run.discardPile = [];
  run.exhaustPile = [];
  run.hand = [];
  if (hasRelic(run, 'aegis-charm')) run.combat.block = 8;
  beginPlayerTurn(run);
  return run.combat;
}

export function currentIntent(enemy) {
  const def = ENEMIES[enemy.id];
  return def.intents[enemy.turn % def.intents.length];
}

export function intentText(enemy) {
  const intent = currentIntent(enemy);
  const dmg = intent.dmg ? intent.dmg + enemy.strength : 0;
  if (intent.kind === 'attack') {
    const hits = intent.hits ? ` x${intent.hits}` : '';
    const extra = intent.weak ? ' + Weak' : intent.vuln ? ' + Vulnerable' : '';
    return `⚔️ ${dmg}${hits}${extra}`;
  }
  if (intent.kind === 'block') return `🛡️ +${intent.block} Block`;
  if (intent.kind === 'buff') return `💪 +${intent.strength} Strength`;
  if (intent.kind === 'debuff') return `🥀 Apply Weak`;
  return intent.kind;
}

function applyDamage(target, raw, attacker) {
  let amount = raw;
  if (attacker && attacker.weak > 0) amount = Math.floor(amount * 0.75);
  if (attacker) amount += attacker.strength || 0;
  if (target.vuln > 0) amount = Math.floor(amount * 1.5);
  amount = Math.max(0, amount);
  const absorbed = Math.min(target.block, amount);
  target.block -= absorbed;
  const dealt = amount - absorbed;
  target.hp -= dealt;
  return { amount, absorbed, dealt };
}

export function playCard(run, handIndex, targetIndex = 0) {
  const combat = run.combat;
  if (!combat || combat.over) return { ok: false, reason: 'no combat' };
  const card = run.hand[handIndex];
  if (!card) return { ok: false, reason: 'no card' };
  const def = cardDef(card.id);
  const effect = card.upgraded && def.up ? { ...def, ...def.up } : def;
  if (effect.cost > combat.energy) return { ok: false, reason: 'not enough energy' };
  if (effect.hpCost && run.hp <= effect.hpCost) {
    return { ok: false, reason: 'too weak to pay the price' };
  }
  combat.energy -= effect.cost;
  if (effect.hpCost) run.hp -= effect.hpCost;
  if (effect.energy) combat.energy += effect.energy;
  if (effect.strength) combat.strength += effect.strength;
  if (effect.block) combat.block += effect.block;
  if (effect.heal) run.hp = Math.min(run.maxHp, run.hp + effect.heal);
  if (effect.draw) drawCards(run, effect.draw);

  const alive = combat.enemies.filter((e) => e.alive);
  const targets = effect.aoe
    ? alive
    : [alive[Math.min(targetIndex, alive.length - 1)]].filter(Boolean);
  const results = [];
  if (effect.dmg) {
    const bonus = hasRelic(run, 'whetstone') ? 2 : 0;
    for (const enemy of targets) {
      const hit = applyDamage(enemy, effect.dmg + bonus, {
        weak: combat.weak,
        strength: combat.strength,
      });
      run.damageDealt += hit.dealt;
      results.push({ enemy, ...hit });
      if (effect.poison) enemy.poison += effect.poison;
      if (effect.weak) enemy.weak += effect.weak;
      if (effect.vuln) enemy.vuln += effect.vuln;
      if (enemy.hp <= 0) {
        enemy.alive = false;
        enemy.hp = 0;
        run.kills += 1;
      }
    }
  }
  run.cardsPlayed += 1;
  run.hand.splice(handIndex, 1);
  run.discardPile.push(card);
  const won = combat.enemies.every((e) => !e.alive);
  if (won) endCombat(run, true);
  return { ok: true, card, effect, results, won };
}

function tickPoison(enemy, run) {
  if (enemy.poison <= 0) return 0;
  const amount = enemy.poison;
  enemy.hp -= amount;
  enemy.poison -= 1;
  if (enemy.hp <= 0) {
    enemy.alive = false;
    enemy.hp = 0;
    run.kills += 1;
  }
  return amount;
}

export function endPlayerTurn(run) {
  const combat = run.combat;
  if (!combat || combat.over) return;
  run.discardPile.push(...run.hand);
  run.hand = [];
  for (const enemy of combat.enemies) {
    if (!enemy.alive) continue;
    enemy.block = 0;
    enemy.weak = Math.max(0, enemy.weak - 1);
    enemy.vuln = Math.max(0, enemy.vuln - 1);
    tickPoison(enemy, run);
  }
  if (combat.enemies.every((e) => !e.alive)) {
    endCombat(run, true);
    return;
  }
  for (const enemy of combat.enemies) {
    if (!enemy.alive) continue;
    const intent = currentIntent(enemy);
    enemyAct(run, enemy, intent);
    enemy.turn += 1;
    if (run.hp <= 0) {
      run.hp = 0;
      endCombat(run, false);
      return;
    }
  }
  beginPlayerTurn(run);
}

function enemyAct(run, enemy, intent) {
  const combat = run.combat;
  if (intent.kind === 'attack') {
    const hits = intent.hits || 1;
    for (let i = 0; i < hits; i += 1) {
      const hit = applyDamage(
        { hp: run.hp, block: combat.block, vuln: combat.vuln },
        intent.dmg,
        { weak: enemy.weak, strength: enemy.strength },
      );
      combat.block = Math.max(0, combat.block - hit.amount);
      run.hp -= hit.dealt;
      combat.lastHit = { enemy: enemy.name, dealt: hit.dealt };
      if (run.hp <= 0) break;
    }
    if (intent.weak) combat.weak += intent.weak;
    if (intent.vuln) combat.vuln += intent.vuln;
  } else if (intent.kind === 'block') {
    enemy.block += intent.block;
  } else if (intent.kind === 'buff') {
    enemy.strength += intent.strength;
  } else if (intent.kind === 'debuff') {
    combat.weak += intent.weak || 1;
  }
}

function beginPlayerTurn(run) {
  const combat = run.combat;
  combat.block = 0;
  combat.energy = combat.maxEnergy;
  if (combat.poison > 0) {
    run.hp -= combat.poison;
    combat.poison -= 1;
  }
  combat.weak = Math.max(0, combat.weak - 1);
  combat.vuln = Math.max(0, combat.vuln - 1);
  if (run.hp <= 0) {
    run.hp = 0;
    endCombat(run, false);
    return;
  }
  const draw = TUNING.drawPerTurn + (hasRelic(run, 'swift-boots') ? 1 : 0);
  drawCards(run, draw);
  combat.turn += 1;
}

export function endCombat(run, won) {
  const combat = run.combat;
  combat.over = true;
  combat.won = won;
  run.hand = [];
  if (won) {
    const gold = combat.enemies.some((e) => e.elite)
      ? run.rng.int(TUNING.eliteGoldMin, TUNING.eliteGoldMax)
      : run.rng.int(TUNING.rewardGoldMin, TUNING.rewardGoldMax);
    run.gold += gold + (hasRelic(run, 'coin-purse') ? 5 : 0);
    combat.goldEarned = gold;
    if (hasRelic(run, 'ember-heart')) {
      run.hp = Math.min(run.maxHp, run.hp + 8);
    }
  }
}
