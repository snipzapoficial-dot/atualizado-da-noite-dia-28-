// IA pura dos inimigos de Véspera. Sentinela pesada e criatura de cristal ágil.
// Sem THREE: posição 2D, inércia, desvios, patrulha, flanco, bote e eventos.
export const ENEMY_TYPES = Object.freeze({
  sentinel: Object.freeze({ name: 'Sentinela de Pedra', hp: 70, speed: 1.6, range: 2.1, windup: .85, dmg: 14, cooldown: 2.1, radius: .78, aggro: 10, mass: 1.8, lunge: 4.4 }),
  crystal: Object.freeze({ name: 'Criatura de Cristal', hp: 45, speed: 3.2, range: 1.8, windup: .45, dmg: 9, cooldown: 1.3, radius: .55, aggro: 11, mass: 0.9, lunge: 6.2 })
});

function hashId(id) {
  const s = String(id ?? 0);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export function createEnemy({ id, type = 'sentinel', x = 0, z = 0, homeX = x, homeZ = z }) {
  const def = ENEMY_TYPES[type] || ENEMY_TYPES.sentinel;
  const seed = hashId(id);
  return {
    id, type, x, z, homeX, homeZ,
    hp: def.hp, maxHp: def.hp, radius: def.radius, mass: def.mass,
    alive: true, aggro: false, state: 'idle', t: 0, cooldown: 0,
    flash: 0, knockX: 0, knockZ: 0,
    // Estado cinemático e tático de movimento.
    vx: 0, vz: 0,
    lungeX: 0, lungeZ: 0,
    jumpY: 0, jumpVel: 0,
    yaw: seed * Math.PI * 2,
    strafeDir: seed > 0.5 ? 1 : -1,
    strafeTimer: 1.8 + seed * 2.4,
    patrolAngle: seed * Math.PI * 2,
    patrolWait: 1.2 + seed * 1.4,
    patrolPause: 0,
    patrolSpeed: 0.35 + seed * 0.2,
    dodgeCooldown: 0,
    dodgeTimer: 0,
    dodgeX: 0, dodgeZ: 0,
    enraged: false,
    stepDist: 0,
    alertFlash: 0,
    turnBias: 0,
    turnBiasTimer: 0
  };
}

function moveEnemy(e, dx, dz, blocked) {
  if (!blocked) { e.x += dx; e.z += dz; return true; }
  let moved = false;
  if (!blocked(e.x + dx, e.z, e.radius)) { e.x += dx; moved = true; }
  if (!blocked(e.x, e.z + dz, e.radius)) { e.z += dz; moved = true; }
  return moved;
}

function steerAroundObstacles(e, dirX, dirZ, step, blocked) {
  if (!blocked) {
    e.x += dirX * step;
    e.z += dirZ * step;
    return true;
  }
  const tx = e.x + dirX * step;
  const tz = e.z + dirZ * step;
  if (!blocked(tx, tz, e.radius)) {
    e.x = tx;
    e.z = tz;
    return true;
  }
  // Desvio inteligente em ±35° e ±70° para contornar árvores, pedras e paredes.
  const baseAngle = Math.atan2(dirZ, dirX);
  const prefer = e.turnBias || e.strafeDir || 1;
  const offsets = [0.62 * prefer, -0.62 * prefer, 1.22 * prefer, -1.22 * prefer];
  for (const off of offsets) {
    const a = baseAngle + off;
    const ox = Math.cos(a), oz = Math.sin(a);
    const nx = e.x + ox * step;
    const nz = e.z + oz * step;
    if (!blocked(nx, nz, e.radius)) {
      e.x = nx;
      e.z = nz;
      e.turnBias = off >= 0 ? 1 : -1;
      e.turnBiasTimer = 0.85;
      return true;
    }
  }
  return moveEnemy(e, dirX * step, dirZ * step, blocked);
}

function smoothVel(e, targetVx, targetVz, rate, dt) {
  const k = 1 - Math.exp(-rate * dt);
  e.vx += (targetVx - e.vx) * k;
  e.vz += (targetVz - e.vz) * k;
}

function alertNearby(e, allEnemies, radius = 9) {
  if (!allEnemies || !allEnemies.length) return;
  const rSq = radius * radius;
  for (const other of allEnemies) {
    if (!other || other === e || !other.alive || other.aggro) continue;
    const dx = other.x - e.x, dz = other.z - e.z;
    if (dx * dx + dz * dz <= rSq) {
      other.aggro = true;
      other.state = 'seek';
      other.alertFlash = 0.6;
    }
  }
}

// Retorna eventos de golpe/movimento; a arena aplica dano, poeira e i-frames.
export function stepEnemy(e, dt, ctx) {
  const events = [];
  if (!e.alive) return events;
  const def = ENEMY_TYPES[e.type] || ENEMY_TYPES.sentinel;
  const player = ctx.player;
  const blocked = ctx.isBlocked || null;
  e.flash = Math.max(0, e.flash - dt);
  e.alertFlash = Math.max(0, e.alertFlash - dt);
  e.dodgeCooldown = Math.max(0, e.dodgeCooldown - dt);
  e.turnBiasTimer = Math.max(0, e.turnBiasTimer - dt);
  if (e.turnBiasTimer <= 0) e.turnBias = 0;

  // Frenesi de vida baixa abaixo de 35%.
  e.enraged = e.hp > 0 && e.hp <= e.maxHp * 0.35;
  const speedMult = e.enraged ? 1.22 : 1;

  // Salto parabólico (bote / esquiva da Criatura de Cristal).
  if (e.jumpY > 0 || e.jumpVel !== 0) {
    e.jumpY += e.jumpVel * dt;
    e.jumpVel -= 20 * dt;
    if (e.jumpY <= 0) {
      e.jumpY = 0;
      e.jumpVel = 0;
    }
  }

  // Knockback integrado com decaimento exponencial.
  if (e.knockX || e.knockZ) {
    moveEnemy(e, e.knockX * dt, e.knockZ * dt, blocked);
    const decay = Math.exp(-8 * dt);
    e.knockX *= decay;
    e.knockZ *= decay;
    if (Math.hypot(e.knockX, e.knockZ) < .04) { e.knockX = 0; e.knockZ = 0; }
  }

  // Investida/bote residual.
  if (e.lungeX || e.lungeZ) {
    moveEnemy(e, e.lungeX * dt, e.lungeZ * dt, blocked);
    const decay = Math.exp(-7 * dt);
    e.lungeX *= decay;
    e.lungeZ *= decay;
    if (Math.hypot(e.lungeX, e.lungeZ) < .05) { e.lungeX = 0; e.lungeZ = 0; }
  }

  // Esquiva lateral rápida.
  if (e.dodgeTimer > 0) {
    e.dodgeTimer = Math.max(0, e.dodgeTimer - dt);
    steerAroundObstacles(e, e.dodgeX, e.dodgeZ, (def.speed * 1.65) * dt, blocked);
  }

  e.cooldown = Math.max(0, e.cooldown - dt);
  const dx = player.x - e.x, dz = player.z - e.z;
  const dist = Math.hypot(dx, dz);
  const homeDx = e.homeX - e.x, homeDz = e.homeZ - e.z;
  const homeDist = Math.hypot(homeDx, homeDz);

  // Acorda por proximidade ou alerta de grupo.
  if (!e.aggro) {
    if (player.alive && dist <= def.aggro) {
      e.aggro = true;
      e.state = 'seek';
      e.alertFlash = 0.6;
      alertNearby(e, ctx.allEnemies, 9);
      return events;
    }
    // Patrulha orgânica após breve pausa inicial (mantém inimigos recém-criados parados no início).
    if (e.patrolWait > 0) {
      e.patrolWait -= dt;
      smoothVel(e, 0, 0, 8, dt);
      return events;
    }
    if (e.patrolPause > 0) {
      e.patrolPause -= dt;
      smoothVel(e, 0, 0, 7, dt);
      return events;
    }
    e.patrolAngle += e.patrolSpeed * 0.45 * dt * e.strafeDir;
    const pRadius = e.type === 'crystal' ? 3.4 : 2.3;
    const px = e.homeX + Math.cos(e.patrolAngle) * pRadius;
    const pz = e.homeZ + Math.sin(e.patrolAngle) * pRadius;
    const pdx = px - e.x, pdz = pz - e.z;
    const pDist = Math.hypot(pdx, pdz);
    if (pDist > 0.25) {
      const inv = 1 / pDist;
      const spd = def.speed * 0.38;
      smoothVel(e, pdx * inv * spd, pdz * inv * spd, 5, dt);
      steerAroundObstacles(e, pdx * inv, pdz * inv, Math.hypot(e.vx, e.vz) * dt, blocked);
      e.yaw = Math.atan2(-pdx, -pdz);
      e.stepDist += Math.hypot(e.vx, e.vz) * dt;
    } else {
      e.patrolPause = 1.1 + hashId(e.id + e.patrolAngle) * 1.4;
      smoothVel(e, 0, 0, 6, dt);
    }
    return events;
  }

  if (!player.alive) {
    smoothVel(e, 0, 0, 6, dt);
    return events;
  }

  // Retorno suave ao posto se o jogador se afastar muito (> 26m da origem).
  if (homeDist > 26 && dist > def.aggro * 1.8) {
    e.aggro = false;
    e.state = 'idle';
    e.patrolWait = 0.4;
    smoothVel(e, 0, 0, 6, dt);
    return events;
  }

  // Retorna suavemente para perto do posto enquanto está em return.
  if (e.state === 'stunned') {
    e.t += dt;
    // Leve cambaleio lateral enquanto atordoado.
    smoothVel(e, Math.sin(e.t * 28) * 0.35, Math.cos(e.t * 24) * 0.25, 10, dt);
    if (e.t >= .32) {
      e.state = 'seek';
      e.t = 0;
      // Criatura de Cristal tenta esquiva lateral ágil após sair do stun.
      if (e.type === 'crystal' && e.dodgeCooldown <= 0 && dist > 1e-4 && dist < 6) {
        const inv = 1 / dist;
        e.dodgeX = -dz * inv * e.strafeDir;
        e.dodgeZ = dx * inv * e.strafeDir;
        e.dodgeTimer = 0.24;
        e.dodgeCooldown = 2.6;
        e.jumpVel = Math.max(e.jumpVel, 3.6);
        e.strafeDir *= -1;
        e.fxEvent = 'dash';
      }
    }
    return events;
  }

  if (e.state === 'recover') {
    e.t += dt;
    // Recuo tático curto pós-golpe para dar ritmo de combate.
    if (dist > 1e-4 && dist < def.range + 1.8) {
      const inv = 1 / dist;
      const backSpd = def.speed * (e.type === 'crystal' ? 0.55 : 0.26);
      moveEnemy(e, -dx * inv * backSpd * dt, -dz * inv * backSpd * dt, blocked);
      smoothVel(e, -dx * inv * backSpd, -dz * inv * backSpd, 7, dt);
    } else {
      smoothVel(e, 0, 0, 8, dt);
    }
    if (e.t >= .5) {
      e.state = 'seek';
      e.t = 0;
    }
    return events;
  }

  if (e.state === 'windup') {
    e.t += dt;
    smoothVel(e, 0, 0, 12, dt);
    if (e.t >= def.windup) {
      // Bote/investida ao disparar o ataque.
      if (dist > 1e-4) {
        const inv = 1 / dist;
        e.lungeX = dx * inv * def.lunge;
        e.lungeZ = dz * inv * def.lunge;
        if (e.type === 'crystal') e.jumpVel = Math.max(e.jumpVel, 4.4);
        e.fxEvent = 'lunge';
      }
      if (dist <= def.range + .75) events.push({ type: 'hitPlayer', dmg: def.dmg });
      e.state = 'recover';
      e.t = 0;
      e.cooldown = e.enraged ? def.cooldown * 0.8 : def.cooldown;
    }
    return events;
  }

  // seek (com flanqueamento suave, predição leve e círculo durante cooldown).
  if (e.state === 'idle') e.state = 'seek';

  e.strafeTimer -= dt;
  if (e.strafeTimer <= 0) {
    e.strafeDir *= -1;
    e.strafeTimer = 1.6 + hashId(e.id + e.cooldown) * 2.2;
  }

  // Predição leve da posição do jogador se o contexto fornecer velocidade dele.
  const leadX = (ctx.playerVx || 0) * Math.min(0.28, dist / 18);
  const leadZ = (ctx.playerVz || 0) * Math.min(0.28, dist / 18);
  const tx = player.x + leadX - e.x;
  const tz = player.z + leadZ - e.z;
  const tDist = Math.hypot(tx, tz);

  if (dist > def.range) {
    const inv = tDist > 1e-5 ? 1 / tDist : (dist > 1e-5 ? 1 / dist : 0);
    const fx = tDist > 1e-5 ? tx * inv : dx * inv;
    const fz = tDist > 1e-5 ? tz * inv : dz * inv;
    // Vetor lateral para aproximação em curva/flanco.
    const sx = -fz * e.strafeDir;
    const sz = fx * e.strafeDir;
    const flankWeight = dist > def.range + 1.2 && dist < 8.5
      ? (e.type === 'crystal' ? 0.36 : 0.16)
      : 0;
    let mx = fx + sx * flankWeight;
    let mz = fz + sz * flankWeight;
    const mLen = Math.hypot(mx, mz) || 1;
    mx /= mLen; mz /= mLen;

    const targetSpd = def.speed * speedMult;
    smoothVel(e, mx * targetSpd, mz * targetSpd, e.type === 'crystal' ? 9 : 6.5, dt);
    const step = Math.hypot(e.vx, e.vz) * dt;
    const dirLen = Math.hypot(e.vx, e.vz) || 1;
    steerAroundObstacles(e, e.vx / dirLen, e.vz / dirLen, step, blocked);
    e.stepDist += step;
    if (dist > 0.2) e.yaw = Math.atan2(-dx, -dz);
  } else if (e.cooldown <= 0) {
    e.state = 'windup';
    e.t = 0;
    smoothVel(e, 0, 0, 12, dt);
  } else {
    // Circula o jogador enquanto aguarda o fim do cooldown.
    const inv = dist > 1e-5 ? 1 / dist : 0;
    const sx = -dz * inv * e.strafeDir;
    const sz = dx * inv * e.strafeDir;
    const circleSpd = def.speed * (e.type === 'crystal' ? 0.65 : 0.34) * speedMult;
    smoothVel(e, sx * circleSpd, sz * circleSpd, 7, dt);
    steerAroundObstacles(e, sx, sz, Math.hypot(e.vx, e.vz) * dt, blocked);
    e.stepDist += Math.hypot(e.vx, e.vz) * dt;
    if (dist > 0.2) e.yaw = Math.atan2(-dx, -dz);
  }
  return events;
}

export function hurtEnemy(e, dmg, fromX, fromZ, impulse = 4) {
  if (!e.alive) return { hit: false, killed: false };
  e.hp = Math.max(0, e.hp - Math.max(0, dmg));
  e.flash = .14;
  let dx = e.x - fromX, dz = e.z - fromZ;
  const len = Math.hypot(dx, dz);
  if (len < 1e-5) { dx = 0; dz = 1; }
  else { dx /= len; dz /= len; }
  const invMass = 1 / Math.max(0.75, e.mass || 1);
  e.knockX += dx * impulse * (0.65 + invMass * 0.35);
  e.knockZ += dz * impulse * (0.65 + invMass * 0.35);
  e.lungeX = 0;
  e.lungeZ = 0;
  // Mesmo adormecido, levar um golpe desperta e atordoa.
  e.aggro = true;
  e.state = 'stunned';
  e.t = 0;
  e.cooldown = Math.max(e.cooldown, .4);
  if (e.hp === 0) { e.alive = false; return { hit: true, killed: true }; }
  return { hit: true, killed: false };
}

export function separateEnemies(enemies, blocked = null) {
  for (let i = 0; i < enemies.length; i++) {
    const a = enemies[i];
    if (!a.alive) continue;
    for (let j = i + 1; j < enemies.length; j++) {
      const b = enemies[j];
      if (!b.alive) continue;
      const dx = b.x - a.x, dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      const min = a.radius + b.radius + .18;
      if (dist >= min || dist < 1e-5) continue;
      const overlap = min - dist;
      const nx = dx / dist, nz = dz / dist;
      const ma = a.mass || 1, mb = b.mass || 1;
      const sum = ma + mb;
      // Mais pesado cede menos espaço; mais leve desliza mais rápido.
      const pushA = overlap * (mb / sum);
      const pushB = overlap * (ma / sum);
      moveEnemy(a, -nx * pushA, -nz * pushA, blocked);
      moveEnemy(b, nx * pushB, nz * pushB, blocked);
    }
  }
}
