import { moveAndCollide } from '../physics/collide.js';
import {
  createVitals, stepVitals, canDodge, startDodge, damagePlayer, healPlayer,
  addCharge, releaseMagic, canCastMagic
} from './logic/player.js';
import {
  createWeaponState, requestAttack, stepWeapon, swingPose, isSwingActive, canHit, markHit,
  currentSwing, moveScale, inArc
} from './logic/weapon.js';
import { createBowProjectiles } from './bow.js';

const WALK_SPEED = 4.8;
const RUN_SPEED = 8.4;
const TURBO_RUN_SPEED = 11.4;
const DODGE_SPEED = 11.2;
const JUMP_SPEED = 7;
const DOUBLE_JUMP_SPEED = 6.6;
const MAX_AIR_JUMPS = 1;
const GRAVITY = 22;
const FALL_GRAVITY = 1.35;
const LAND_STICK = .06;
const MAGIC_RADIUS = 4.4;
const MAGIC_DAMAGE = 42;
const FLOAT_DEPTH = 1.17;
const WADE_SPEED = 3.2;
const SWIM_SPEED = 3.9;
const SWIM_COLLISION = { swim: true };

// Jogadora: movimento com câmera, esquiva perfeita, aparar, troca de lâmina,
// arco e flecha, estamina, poções, magia em dois níveis e rastro luminoso da espada.
export function createPlayerController({ world, camera, player, effects, audio, scene = null }) {
  const bowProjectiles = scene ? createBowProjectiles(scene, effects) : null;
  const avatar = player.avatar;
  const animate = player.animate;
  let x = 0, z = 9, facing = 0;
  let y = 0, vy = 0, grounded = true;
  let groundY = 0, landT = 0;
  let waterY = null, swimming = false, rippleTime = 0, dustTime = 0;
  function waterAt(px, pz) {
    return world.area === 'ground' ? world.ground?.waterAt?.(px, pz) ?? null : null;
  }

  function groundAt(px, pz) {
    if (world.area === 'ground' && world.ground && typeof world.ground.heightAt === 'function') {
      return world.ground.heightAt(px, pz);
    }
    return 0;
  }
  let vx = 0, vz = 0;
  let vitals = createVitals();
  let weapon = createWeaponState();
  let dodgeX = 0, dodgeZ = 0;
  let chargeFx = 0;
  let stance = 'aurora'; // 'aurora' | 'ambar'
  let weaponType = 'sword'; // 'sword' | 'bow'
  let bowDrawing = false;
  let bowDrawTime = 0;
  let bowCd = 0;
  let bowAimHoldT = 0;
  let bowCharge = 0;
  let bowFullFx = false;
  let bowPitch = 0;
  let stamina = 100;
  let maxStamina = 100;
  let staminaEnabled = true;
  let ninjaSprint = false;
  let ninjaGhostTimer = 0;
  let ninjaBurstCd = 0;
  let wallBlocked = false;
  let wallBlockedTime = 0;
  let prevMoving = false;
  let lastGhostX = 0, lastGhostZ = 0, hasLastGhost = false;
  let potions = 2;
  let blockT = 0;
  let parryWindow = 0;
  let counterT = 0;
  let slowMoT = 0;
  let energyRegenBonus = 1;
  let maxHpBonus = 0;
  let maxEnergyBonus = 0;
  let speedMultBonus = 1;
  let dmgMultBonus = 1;
  let difficulty = 'standard';
  let hitstopT = 0;
  let comboHits = 0;
  let comboTimer = 0;
  let lungePending = false;
  let lungeBoostT = 0;
  let lungeX = 0, lungeZ = 0;
  let reducedFx = false;
  let coyoteT = 0;
  let jumpBufferT = 0;
  let airJumpsLeft = MAX_AIR_JUMPS;
  let ghostTimer = 0;
  let skidCooldown = 0;
  let squash = 0;
  let peakFallVy = 0;
  let prevFacing = 0;
  let turnRate = 0;
  const COMBO_DECAY = 3.2;
  const proxy = { x, z, alive: true };

  function forward() { return { x: -Math.sin(facing), z: -Math.cos(facing) }; }
  function stanceColor() { return stance === 'ambar' ? 0xffc36b : 0x8ff6ff; }
  function registerComboHit(events, isCrit = false) {
    comboHits += 1;
    comboTimer = COMBO_DECAY;
    const hitstop = reducedFx ? 0 : (isCrit ? 0.055 : 0.032);
    hitstopT = Math.max(hitstopT, hitstop);
    if (comboHits > 0 && comboHits % 5 === 0) {
      vitals.energy = Math.min(vitals.maxEnergy, vitals.energy + 8);
      audio.play?.('comboMilestone');
      effects.pulse?.({ x, z, y: .12, r0: .4, r1: 2.3, dur: .42, color: 0xffd778, opacity: .62 });
      events.push({ type: 'comboMilestone', count: comboHits });
    }
  }

  function takeDamage(amount, sx = x, sz = z, enemyId = null) {
    // Esquiva perfeita durante os i-frames da esquiva!
    if (vitals.dodgeI > 0 && !vitals.dead) {
      vitals.dodgeI = 0.05;
      vitals.energy = Math.min(vitals.maxEnergy, vitals.energy + 15);
      counterT = 3.2;
      slowMoT = 0.36;
      audio.play?.('perfectDodge');
      effects.burst?.(x, 1.15, z, 0x7ef3ff, 16);
      effects.afterimage?.(x, y - groundY, z, facing, 0x8ff6ff, .42);
      effects.windCone?.(x, 1.1, z, facing, 0x8ff6ff, .36);
      camera.pulseZoom?.(0.65);
      return { applied: false, died: false, perfectDodge: true };
    }
    // Bloqueio / Aparar (Parry)!
    if (parryWindow > 0 && !vitals.dead) {
      parryWindow = 0;
      vitals.invuln = 0.4;
      vitals.energy = Math.min(vitals.maxEnergy, vitals.energy + 22);
      counterT = 3.2;
      slowMoT = 0.22;
      hitstopT = reducedFx ? 0 : 0.07;
      audio.play?.('parry');
      if (effects.parryBurst) effects.parryBurst(x, z, facing, 0xffd778);
      else effects.burst?.(x, 1.25, z, 0xffd778, 18);
      camera.addShake?.(0.28);
      return { applied: false, died: false, parried: true, enemyId };
    }
    if (blockT > 0 && !vitals.dead) {
      const reduced = Math.max(1, Math.round(amount * 0.35));
      audio.play?.('block');
      effects.spark?.(x, 1.2, z, 0xffd79a, 6, 3.8);
      return damagePlayer(vitals, reduced);
    }

    const result = damagePlayer(vitals, amount);
    if (!result.applied) return result;
    comboHits = 0;
    comboTimer = 0;
    if (result.died) player.oneShot?.('death');
    else player.oneShot?.('hurt', 1.3);
    audio.play?.('hurt');
    camera.addShake?.(.5);
    effects.spark?.(x, 1.2, z, 0xff8a66, 8, 4);
    const push = Math.hypot(x - sx, z - sz);
    if (push > 1e-4) {
      vx += (x - sx) / push * 2.2;
      vz += (z - sz) / push * 2.2;
    }
    return result;
  }

  function magicBlast(targets, chargeRatio = 1, events = null) {
    const full = chargeRatio >= 0.94;
    const radius = full ? MAGIC_RADIUS * 1.32 : MAGIC_RADIUS * 0.92;
    const dmg = Math.round((full ? 64 : 34) * (stance === 'ambar' ? 1.2 : 1) * dmgMultBonus);
    const color = stance === 'ambar' ? 0xffc36b : 0x9ff6ff;
    effects.pulse?.({ x, z, y: .1, r0: .6, r1: radius * 1.18, dur: full ? .62 : .42, color, opacity: .9 });
    effects.shockwaveDome?.(x, z, radius * 1.02, full ? 0xffdf8c : color, full ? .56 : .4, full ? .44 : .32);
    if (full) {
      effects.pulse?.({ x, z, y: .22, r0: .3, r1: radius, dur: .48, color: 0xffe2b0, opacity: .7 });
      effects.pillar?.(x, z, stance === 'ambar' ? 0xffc36b : 0x8ff6ff, 1.45, 11.5, .58);
      effects.risingSparks?.(x, .2, z, 0xffdf8c, 14, 1.8);
      if (stance === 'ambar') healPlayer(vitals, 12);
    }
    effects.spark?.(x, 1.3, z, color, full ? 26 : 16, full ? 8.8 : 6.4);
    audio.play?.('magic');
    camera.addShake?.(full ? .48 : .26);
    if (targets.enemies) {
      const list = full
        ? targets.enemies.queryRadius(x, z, radius)
        : targets.enemies.queryArc({ x, z }, facing, radius, 1.15);
      for (const enemy of list) {
        const res = targets.enemies.hit(enemy, dmg, x, z, full ? 9 : 6, { crit: full, color, label: full ? 'SOLAR' : 'ONDA' });
        if (res?.hit && events) registerComboHit(events, full);
      }
    }
    if (targets.boss && targets.boss.active) {
      const core = world.bossCore;
      if (Math.hypot(core.x - x, core.z - z) <= radius + 1.4) {
        const res = targets.boss.hit(dmg, x, z);
        if (res?.applied && events) {
          events.push({ type: 'bossHit', dmg, crit: full, magic: true });
          registerComboHit(events, full);
        }
      }
    }
    return { type: 'magicBurst', x, z, radius, tier: full ? 2 : 1 };
  }

  function update(dt, controls, targets = {}) {
    const events = [];
    if (hitstopT > 0) {
      hitstopT = Math.max(0, hitstopT - dt);
      if (hitstopT > 0) return events;
    }
    const prevSlow = slowMoT;
    if (slowMoT > 0) slowMoT = Math.max(0, slowMoT - dt);
    const stepDt = prevSlow > 0 ? dt * 0.3 : dt;
    const regenBoost = difficulty === 'exploration' ? 1.6 : 1;
    stepVitals(vitals, stepDt);
    if (regenBoost * energyRegenBonus > 1 && !vitals.dead) {
      vitals.energy = Math.min(vitals.maxEnergy, vitals.energy + VITALS_EXTRA_REGEN * (regenBoost * energyRegenBonus - 1) * stepDt);
    }
    if (parryWindow > 0) parryWindow = Math.max(0, parryWindow - dt);
    if (counterT > 0) counterT = Math.max(0, counterT - dt);
    if (landT > 0) landT = Math.max(0, landT - dt);
    if (lungeBoostT > 0) lungeBoostT = Math.max(0, lungeBoostT - stepDt);
    if (bowCd > 0) bowCd = Math.max(0, bowCd - stepDt);
    if (bowAimHoldT > 0) bowAimHoldT = Math.max(0, bowAimHoldT - stepDt);
    if (ninjaBurstCd > 0) ninjaBurstCd = Math.max(0, ninjaBurstCd - stepDt);
    if (comboTimer > 0) {
      comboTimer = Math.max(0, comboTimer - dt);
      if (comboTimer === 0) comboHits = 0;
    }

    const prevPhase = weapon.phase;
    const onWater = waterY !== null && y <= waterY + .08;
    const landAction = !swimming;

    // Troca de arma: Espada <-> Arco e flecha (2 ou G).
    if (controls.weaponSwap && !vitals.dead) {
      weaponType = weaponType === 'sword' ? 'bow' : 'sword';
      weapon = createWeaponState();
      bowDrawing = false;
      bowDrawTime = 0;
      bowCharge = 0;
      bowFullFx = false;
      bowAimHoldT = 0;
      lungePending = false;
      camera.setViewMode?.(weaponType === 'bow' ? 'bow' : 'default');
      player.setBowDraw?.(0, false);
      player.setWeaponType?.(weaponType);
      audio.play?.('stance');
      effects.spark?.(x, 1.35, z, stanceColor(), 8, 3.4);
      events.push({ type: 'weapon', weaponType });
    }

    // Troca manual da forma da lâmina / flechas (Q).
    if (controls.stance && !vitals.dead) {
      stance = stance === 'aurora' ? 'ambar' : 'aurora';
      player.setBladeForm?.(stance);
      audio.play?.('stance');
      effects.spark?.(x, 1.35, z, stanceColor(), 10, 3.8);
      effects.risingSparks?.(x, .2, z, stanceColor(), 10, .72);
      effects.pulse?.({ x, z, y: .12, r0: .35, r1: 1.8, dur: .3, color: stanceColor(), opacity: .65 });
      events.push({ type: 'stance', stance });
    }

    // Poção de cura / Luz (R ou 1).
    if (controls.potion && !vitals.dead) {
      if (potions <= 0) events.push({ type: 'noPotion' });
      else if (vitals.hp >= vitals.maxHp && vitals.energy >= vitals.maxEnergy) events.push({ type: 'fullVitals' });
      else {
        const hpGain = 45;
        const energyGain = 35;
        potions -= 1;
        healPlayer(vitals, hpGain);
        vitals.energy = Math.min(vitals.maxEnergy, vitals.energy + energyGain);
        audio.play?.('potion');
        effects.burst?.(x, 1.25, z, 0x9fe08a, 14);
        effects.risingSparks?.(x, .15, z, 0x9fe08a, 16, .95);
        effects.pillar?.(x, z, 0x9fe08a, .7, 4.6, .42);
        events.push({ type: 'potionUsed', remaining: potions, hpGain, energyGain });
      }
    }

    // Bloqueio / Aparar (X ou B).
    if (landAction && controls.blockPressed && !vitals.dead && vitals.dodgeT <= 0) {
      parryWindow = 0.28;
    }
    blockT = landAction && controls.blockHeld && !vitals.dead && vitals.dodgeT <= 0 ? 1 : 0;

    // Cadência da arma varia conforme a forma ativa.
    stepWeapon(weapon, stepDt * (stance === 'aurora' ? 1.15 : 0.92));

    const mag = Math.hypot(controls.moveX, controls.moveZ);
    const ax = mag > 1 ? controls.moveX / mag : controls.moveX;
    const az = mag > 1 ? controls.moveZ / mag : controls.moveZ;
    const fwd = camera.forward();
    const right = camera.right();
    let dirX = fwd.x * az + right.x * ax;
    let dirZ = fwd.z * az + right.z * ax;
    const dirLen = Math.hypot(dirX, dirZ);
    if (dirLen > 1) { dirX /= dirLen; dirZ /= dirLen; }

    // Esquiva.
    if (landAction && controls.dodge && canDodge(vitals) && !vitals.dead) {
      startDodge(vitals);
      lungePending = false;
      if (dirLen > .12) { dodgeX = dirX / Math.max(1, dirLen); dodgeZ = dirZ / Math.max(1, dirLen); }
      else { const f = forward(); dodgeX = f.x; dodgeZ = f.z; }
      audio.play?.('dodge');
      player.oneShot?.('dodge', 1.5);
      effects.pulse?.({ x, z, y: .06, r0: .3, r1: 1.6, dur: .3, color: stanceColor(), opacity: .6 });
      effects.dust?.(x, z, onWater ? 'water' : 'dirt', 4);
    }

    // Coyote time & jump buffer para saltos mais responsivos.
    if (grounded && landAction) coyoteT = 0.11;
    else coyoteT = Math.max(0, coyoteT - stepDt);
    if (controls.jump) jumpBufferT = 0.12;
    else jumpBufferT = Math.max(0, jumpBufferT - stepDt);
    if (skidCooldown > 0) skidCooldown = Math.max(0, skidCooldown - stepDt);
    squash *= Math.exp(-stepDt * 14);

    // Pulo com anel de ar e leve alongamento (+ pulo duplo no ar).
    if (landAction && jumpBufferT > 0 && coyoteT > 0 && !vitals.dead) {
      vy = JUMP_SPEED;
      grounded = false;
      coyoteT = 0;
      jumpBufferT = 0;
      airJumpsLeft = MAX_AIR_JUMPS;
      squash = 0.18;
      peakFallVy = 0;
      audio.play?.('jump');
      player.oneShot?.('jump', 3.0);
      effects.dust?.(x, z, onWater ? 'water' : 'dirt', 4);
      effects.pulse?.({ x, z, y: .08, r0: .25, r1: 1.35, dur: .28, color: onWater ? 0xdff8ff : 0xfff0d6, opacity: .55 });
    } else if (!grounded && !swimming && controls.jump && airJumpsLeft > 0 && !vitals.dead) {
      airJumpsLeft -= 1;
      jumpBufferT = 0;
      vy = DOUBLE_JUMP_SPEED;
      squash = 0.22;
      peakFallVy = 0;
      if (dirLen > .12) {
        const boost = Math.max(Math.hypot(vx, vz), WALK_SPEED * 1.15);
        vx = (dirX / Math.max(1, dirLen)) * boost;
        vz = (dirZ / Math.max(1, dirLen)) * boost;
      }
      audio.play?.('jump');
      player.oneShot?.('doubleJump', 2.4);
      effects.pulse?.({ x, z, y: Math.max(.08, y - groundY + .08), r0: .22, r1: 1.85, dur: .32, color: stanceColor(), opacity: .78 });
      effects.spark?.(x, y - groundY + .15, z, stanceColor(), 8, 3.6);
    }
    if (!grounded && !swimming) {
      vy -= GRAVITY * (vy < 0 ? FALL_GRAVITY : 1) * stepDt;
      if (vy < peakFallVy) peakFallVy = vy;
      y += vy * stepDt;
    }

    // Ataque: Espada (combo + investida) ou Arco e Flecha (segura para mirar, solta para atirar).
    if (weaponType === 'bow') {
      const canUseBow = landAction && !vitals.dead && !blockT && vitals.dodgeT <= 0;
      const isAmbar = stance === 'ambar';
      const fullDrawDur = isAmbar ? 0.55 : 0.36;
      const wantsDraw = controls.attackHeld || controls.attack;
      if (canUseBow && wantsDraw && bowCd <= 0 && !controls.attackReleased) {
        if (!bowDrawing) {
          bowDrawing = true;
          bowDrawTime = 0;
          bowFullFx = false;
        }
        bowDrawTime += stepDt;
        bowAimHoldT = 0.55;
        bowCharge = Math.min(1, bowDrawTime / fullDrawDur);
        player.setBowDraw?.(bowCharge, true);
        if (bowCharge >= 1 && !bowFullFx) {
          bowFullFx = true;
          effects.spark?.(x + fwd.x * 0.55, y + 1.45, z + fwd.z * 0.55, stanceColor(), 6, 2.2);
        }
      } else if (bowDrawing || (canUseBow && bowCd <= 0 && controls.attack && controls.attackReleased)) {
        const shouldFire = canUseBow && (controls.attackReleased || !controls.attackHeld);
        const drawRatio = bowDrawing ? Math.min(1, bowDrawTime / fullDrawDur) : 0;
        bowDrawing = false;
        bowDrawTime = 0;
        bowCharge = 0;
        bowFullFx = false;
        player.setBowDraw?.(0, false);
        if (shouldFire) {
          const power = Math.max(0.32, drawRatio);
          const lockedNow = camera.lockTarget;
          const aimRay = !lockedNow ? camera.getAimRay?.() : null;
          const fAim = lockedNow
            ? (() => {
                const dx = lockedNow.x - x;
                const dz = lockedNow.z - z;
                const l = Math.hypot(dx, dz) || 1;
                return { x: dx / l, z: dz / l };
              })()
            : fwd;
          facing = Math.atan2(-fAim.x, -fAim.z);
          // Origem visual: ponta do arco à esquerda do corpo.
          const startX = x + fAim.x * 0.72 - right.x * 0.16;
          const startY = y + 1.46;
          const startZ = z + fAim.z * 0.72 - right.z * 0.16;
          let ox = startX, oy = startY, oz = startZ;
          let dirX = fAim.x, dirY = 0, dirZ = fAim.z;
          if (lockedNow) {
            const targetY = groundAt(lockedNow.x, lockedNow.z) + 1.25;
            dirX = lockedNow.x - startX;
            dirY = targetY - startY;
            dirZ = lockedNow.z - startZ;
          } else if (aimRay) {
            // Trajetória física 100% alinhada ao raio exato da mira central (zero desvio lateral!).
            const distToPlayer = (x - aimRay.ox) * aimRay.dx + (y + 1.46 - aimRay.oy) * aimRay.dy + (z - aimRay.oz) * aimRay.dz;
            const spawnDist = Math.max(0.5, distToPlayer + 0.72);
            ox = aimRay.ox + aimRay.dx * spawnDist;
            oy = aimRay.oy + aimRay.dy * spawnDist;
            oz = aimRay.oz + aimRay.dz * spawnDist;
            dirX = aimRay.dx;
            dirY = aimRay.dy;
            dirZ = aimRay.dz;
          } else {
            const ap = Math.max(-0.55, Math.min(0.45, camera.pitch ?? 0));
            const cp = Math.cos(ap);
            dirX = fAim.x * cp;
            dirY = Math.sin(ap);
            dirZ = fAim.z * cp;
          }
          const isCounter = counterT > 0;
          const baseDmg = isAmbar ? 36 : 24;
          const dmg = Math.round(baseDmg * (0.55 + power * 0.65) * (isCounter ? 1.5 : 1) * dmgMultBonus);
          if (isCounter) counterT = 0;
          const heavy = isCounter || (isAmbar && power >= 0.7) || power >= 0.96;
          const color = isCounter ? 0xffdf78 : stanceColor();
          bowProjectiles?.fire({
            x: ox, y: oy, z: oz,
            startX, startY, startZ,
            dirX, dirY, dirZ,
            dmg,
            knock: (isAmbar ? 6.6 : 3.6) * (0.65 + power * 0.55),
            color,
            speed: (isAmbar ? 48 : 42) * (0.76 + power * 0.36),
            gravity: isAmbar ? 0.9 : 1.4,
            heavy
          });
          audio.play?.('bowShot');
          effects.spark?.(startX, startY, startZ, color, heavy ? 9 : 5, heavy ? 4.4 : 2.8);
          camera.addShake?.(0.05 + power * (isAmbar ? 0.11 : 0.06));
          bowCd = isAmbar ? 0.32 : 0.2;
          bowAimHoldT = 0.45;
        }
      }
      camera.setViewMode?.(bowDrawing ? 'bowAim' : 'bow');
    } else {
      bowDrawing = false;
      bowDrawTime = 0;
      bowCharge = 0;
      bowFullFx = false;
      camera.setViewMode?.('default');
      if (landAction && controls.attack && !vitals.dead && !blockT) {
        if (vitals.dodgeT > 0 && vitals.dodgeT < 0.11) {
          lungePending = true;
        } else if (vitals.dodgeT <= 0) {
          const res = requestAttack(weapon);
          if (res.started) audio.play?.('swing');
        }
      }
      if (landAction && lungePending && vitals.dodgeT <= 0 && !vitals.dead && !blockT) {
        lungePending = false;
        weapon.combo = 2;
        const res = requestAttack(weapon);
        if (res.started) {
          lungeX = dodgeX;
          lungeZ = dodgeZ;
          lungeBoostT = 0.16;
          audio.play?.('lunge');
          effects.pulse?.({ x, z, y: .12, r0: .35, r1: 2.2, dur: .3, color: stanceColor(), opacity: .78 });
          effects.windCone?.(x, 1.15, z, Math.atan2(-lungeX, -lungeZ), stanceColor(), .3);
          effects.afterimage?.(x, y - groundY, z, facing, stanceColor(), .28);
        }
      }
    }

    // Magia carregada em níveis (50% Onda / 100% Explosão Solar).
    const charging = landAction && controls.magicHeld && canCastMagic(vitals) && !vitals.dead && vitals.dodgeT <= 0 && !blockT;
    if (charging) {
      addCharge(vitals, stepDt);
      chargeFx -= stepDt;
      if (chargeFx <= 0 && vitals.charge > .2) {
        chargeFx = .085;
        const f = forward();
        const readyFull = vitals.charge >= 1.05;
        effects.spark?.(x + f.x * .8, 1.35, z + f.z * .8, readyFull ? 0xffd778 : stanceColor(), readyFull ? 2 : 1, readyFull ? 2.1 : 1.4);
      }
    }
    if (landAction && controls.magicReleased && !vitals.dead) {
      const ratio = Math.min(1, vitals.charge / 1.15);
      if (releaseMagic(vitals)) {
        player.oneShot?.('cast', 1.2);
        events.push(magicBlast(targets, ratio, events));
      } else if (canCastMagic(vitals)) events.push({ type: 'magicWeak' });
    }
    if (!controls.magicHeld && !controls.magicReleased && vitals.charge > 0 && !canCastMagic(vitals)) {
      vitals.charge = 0;
    }

    // Corrida em 2 modos pela barra de estamina:
    // - Cheia (100% -> 50%): explosão inicial + corrida ninja com as mãos para trás!
    // - Abaixo de 50% (até 0%): corrida normal padrão (sem ficar lento).
    // Evita disparar/repetir corrida turbo ou fantasmas quando o jogador está travado numa parede.
    const wantsRun = controls.run && dirLen > 0.12 && !swimming && !onWater && !charging && !bowDrawing && !blockT && !vitals.dead;
    const prevRunX = x, prevRunZ = z;
    let movedDist = 0;
    let hitWallThisFrame = false;
    let pendingNinjaBurst = false;
    if (staminaEnabled) {
      if (wantsRun && !wallBlocked) {
        if (!ninjaSprint && stamina >= maxStamina * 0.95 && ninjaBurstCd <= 0 && wallBlockedTime <= 0.02) {
          ninjaSprint = true;
          ninjaGhostTimer = 0.08;
          ninjaBurstCd = 0.65;
          pendingNinjaBurst = true;
        }
        if (ninjaSprint) {
          stamina = Math.max(0, stamina - 20 * stepDt);
          if (stamina <= maxStamina * 0.5) {
            ninjaSprint = false;
            effects.pulse?.({ x, z, y: Math.max(.08, y - groundY + .08), r0: .22, r1: 1.4, dur: .24, color: 0xffffff, opacity: .35 });
          }
        } else {
          stamina = Math.max(0, stamina - 14 * stepDt);
        }
      } else {
        ninjaSprint = false;
        stamina = Math.min(maxStamina, stamina + 28 * stepDt);
      }
    } else {
      ninjaSprint = false;
      stamina = maxStamina;
    }
    const sprinting = wantsRun && !wallBlocked;

    const spawnGhostIfMoved = (col, dur, minDist = 0.42) => {
      if (hasLastGhost && Math.hypot(x - lastGhostX, z - lastGhostZ) < minDist) return;
      hasLastGhost = true;
      lastGhostX = x;
      lastGhostZ = z;
      effects.afterimage?.(x, y - groundY, z, facing, col, dur);
    };

    // Sub-passo de colisão (máx 0.20m) para impedir atravessar pedras, troncos ou corrimões em alta velocidade.
    const moveStep = (sx, sz, dx, dz) => {
      const dist = Math.hypot(dx, dz);
      if (dist <= 0.2) return moveAndCollide(sx, sz, dx, dz, world, undefined, SWIM_COLLISION);
      const n = Math.min(8, Math.ceil(dist / 0.2));
      const mx = dx / n, mz = dz / n;
      let cx = sx, cz = sz, hitX = false, hitZ = false;
      for (let i = 0; i < n; i++) {
        const r = moveAndCollide(cx, cz, mx, mz, world, undefined, SWIM_COLLISION);
        cx = r.x; cz = r.z;
        if (r.hitX) hitX = true;
        if (r.hitZ) hitZ = true;
      }
      return { x: cx, z: cz, hitX, hitZ };
    };

    // Deslocamento.
    const dodging = vitals.dodgeT > 0;
    if (dodging) {
      const step = DODGE_SPEED * stepDt;
      const res = moveStep(x, z, dodgeX * step, dodgeZ * step);
      x = res.x; z = res.z;
      movedDist = Math.hypot(x - prevRunX, z - prevRunZ);
      hitWallThisFrame = res.hitX || res.hitZ;
      if (hitWallThisFrame) {
        vx = (x - prevRunX) / Math.max(1e-4, stepDt);
        vz = (z - prevRunZ) / Math.max(1e-4, stepDt);
      } else {
        vx = dodgeX * DODGE_SPEED;
        vz = dodgeZ * DODGE_SPEED;
      }
      facing = Math.atan2(-dodgeX, -dodgeZ);
      ghostTimer -= stepDt;
      if (ghostTimer <= 0 && movedDist > step * 0.25) {
        ghostTimer = 0.085;
        spawnGhostIfMoved(stanceColor(), .22, 0.42);
      }
    } else if (lungeBoostT > 0 && !vitals.dead) {
      const lungeSpeed = 9.4;
      const res = moveStep(x, z, lungeX * lungeSpeed * stepDt, lungeZ * lungeSpeed * stepDt);
      x = res.x; z = res.z;
      movedDist = Math.hypot(x - prevRunX, z - prevRunZ);
      hitWallThisFrame = res.hitX || res.hitZ;
      if (hitWallThisFrame) {
        vx = (x - prevRunX) / Math.max(1e-4, stepDt);
        vz = (z - prevRunZ) / Math.max(1e-4, stepDt);
      } else {
        vx = lungeX * lungeSpeed;
        vz = lungeZ * lungeSpeed;
      }
      facing = Math.atan2(-lungeX, -lungeZ);
    } else if (!vitals.dead) {
      const baseSpeed = swimming
        ? SWIM_SPEED
        : onWater
          ? WADE_SPEED
          : ninjaSprint
            ? TURBO_RUN_SPEED
            : sprinting
              ? RUN_SPEED
              : WALK_SPEED;
      const speed = baseSpeed
        * speedMultBonus
        * moveScale(weapon)
        * (charging ? .45 : 1)
        * (blockT ? .38 : 1)
        * (bowDrawing ? .68 : 1)
        * (landT > 0 ? .82 : 1);
      const targetVx = dirX * speed;
      const targetVz = dirZ * speed;
      const rate = dirLen > .12 ? 14 : 22;
      const k = 1 - Math.exp(-stepDt * rate);
      vx += (targetVx - vx) * k;
      vz += (targetVz - vz) * k;
      const res = moveStep(x, z, vx * stepDt, vz * stepDt);
      x = res.x; z = res.z;
      const movedX = (x - prevRunX) / Math.max(1e-4, stepDt);
      const movedZ = (z - prevRunZ) / Math.max(1e-4, stepDt);
      movedDist = Math.hypot(x - prevRunX, z - prevRunZ);
      hitWallThisFrame = res.hitX || res.hitZ;
      if (res.hitX) vx = Math.abs(movedX) < 0.35 ? 0 : movedX;
      if (res.hitZ) vz = Math.abs(movedZ) < 0.35 ? 0 : movedZ;
    } else {
      vx = vz = 0;
    }

    const actualSpeed = movedDist / Math.max(1e-4, stepDt);
    if (hitWallThisFrame && dirLen > 0.12 && actualSpeed < 0.85) {
      wallBlockedTime += stepDt;
      wallBlocked = wallBlockedTime >= 0.06;
    } else if (!hitWallThisFrame || actualSpeed >= 1.4 || dirLen <= 0.12) {
      wallBlockedTime = 0;
      wallBlocked = false;
    }

    if (wallBlocked && ninjaSprint) {
      ninjaSprint = false;
      pendingNinjaBurst = false;
    }

    if (pendingNinjaBurst && ninjaSprint && actualSpeed >= 1.8) {
      audio.play?.('lunge');
      effects.pulse?.({ x, z, y: Math.max(.12, y - groundY + .12), r0: .3, r1: 2.8, dur: .36, color: stanceColor(), opacity: .88 });
      effects.windCone?.(x, y - groundY + 1.15, z, facing, stanceColor(), .42);
      effects.burst?.(x, y - groundY + 1.0, z, stanceColor(), 14);
      spawnGhostIfMoved(stanceColor(), .28, 0.2);
      camera.pulseZoom?.(0.75);
      camera.addShake?.(0.22);
    } else if (pendingNinjaBurst && actualSpeed < 1.8) {
      ninjaSprint = false;
    }

    if (ninjaSprint && !dodging && grounded && actualSpeed >= 2.5) {
      ninjaGhostTimer -= stepDt;
      if (ninjaGhostTimer <= 0) {
        ninjaGhostTimer = 0.16;
        spawnGhostIfMoved(stanceColor(), .22, 0.55);
      }
    }

    groundY = groundAt(x, z);
    waterY = waterAt(x, z);
    const wasSwimming = swimming;
    const floatY = waterY === null ? groundY : waterY - FLOAT_DEPTH;
    swimming = floatY > groundY && (grounded || wasSwimming || y <= floatY);
    if (swimming) {
      y = floatY;
      vy = 0;
      grounded = false;
      if (!wasSwimming) {
        const speed = Math.hypot(vx, vz);
        const limit = Math.min(1, SWIM_SPEED / Math.max(.001, speed));
        vx *= limit;
        vz *= limit;
        vitals.dodgeT = 0;
        vitals.charge = 0;
        lungePending = false;
        lungeBoostT = 0;
        weapon = createWeaponState();
        rippleTime = 0;
        effects.dust?.(x, z, 'water', 6);
        effects.pulse?.({ x, z, y: .06, r0: .3, r1: 2.1, dur: .55, color: 0xe6fbff, opacity: .68 });
        events.push({ type: 'swimStart' });
      }
    } else if (grounded || wasSwimming || y <= groundY) {
      if (!grounded && !wasSwimming && waterY === null) {
        const impact = Math.min(1, Math.abs(peakFallVy) / 14);
        landT = LAND_STICK * (0.65 + impact * 0.65);
        squash = -(0.12 + impact * 0.14);
        vx *= .88; vz *= .88;
        if (dirLen <= .12 || impact > .75) player.oneShot?.('land', 3.2);
        effects.dust?.(x, z, 'dirt', impact > .5 ? 6 : 4);
        if (impact > .35) {
          effects.pulse?.({ x, z, y: .06, r0: .25, r1: 1.2 + impact * 1.4, dur: .3, color: 0xe6d8c0, opacity: .45 });
        }
        peakFallVy = 0;
      }
      y = groundY;
      vy = 0;
      grounded = true;
      airJumpsLeft = MAX_AIR_JUMPS;
    }

    if (waterY !== null && y <= waterY + .08 && Math.hypot(vx, vz) > .35 && !vitals.dead) {
      rippleTime -= stepDt;
      if (rippleTime <= 0) {
        effects.pulse?.({ x, z, y: .055, r0: .35, r1: swimming ? 1.85 : 1.05,
          dur: .6, color: 0xdff9ff, opacity: .58 });
        if (!swimming) effects.dust?.(x, z, 'water', 2);
        rippleTime = .28;
      }
    } else if (grounded && actualSpeed > WALK_SPEED * 1.05 && !vitals.dead) {
      dustTime -= stepDt;
      if (dustTime <= 0) {
        effects.dust?.(x, z, 'dirt', 2);
        dustTime = .15;
      }
    } else if (grounded && dirLen < .12 && actualSpeed > WALK_SPEED * 1.15 && skidCooldown <= 0 && !vitals.dead) {
      // Poeira de frenagem ao parar bruscamente da corrida.
      effects.dust?.(x, z, 'dirt', 4);
      skidCooldown = .35;
    }

    const speedNow = Math.hypot(vx, vz);
    const holdingMove = !vitals.dead && dirLen > 0.12;
    const physicallyMoving = !vitals.dead && !wallBlocked && actualSpeed > 0.22 && speedNow > (prevMoving ? 0.25 : 0.55);
    const moving = physicallyMoving || holdingMove;
    prevMoving = physicallyMoving;
    const intendedSpeed = (swimming
      ? SWIM_SPEED
      : onWater
        ? WADE_SPEED
        : (controls.run && !charging && !bowDrawing && !blockT)
          ? RUN_SPEED
          : WALK_SPEED)
      * speedMultBonus
      * moveScale(weapon)
      * (charging ? .45 : 1)
      * (blockT ? .38 : 1)
      * (bowDrawing ? .68 : 1)
      * Math.min(1, dirLen);
    // Estilo clássico de PS2: ao empurrar contra pedra/parede, mantém a animação de andar/correr no lugar.
    const animSpeed = physicallyMoving ? speedNow : (holdingMove ? intendedSpeed : 0);
    const locked = camera.lockTarget;
    const bowAiming = weaponType === 'bow' && !swimming && !vitals.dead && (bowDrawing || bowAimHoldT > 0);
    if (weapon.phase === 'idle' && !bowAiming && moving && !dodging) {
      const heading = locked
        ? Math.atan2(x - locked.x, z - locked.z)
        : (physicallyMoving ? Math.atan2(-vx, -vz) : Math.atan2(-dirX, -dirZ));
      facing = turnToward(facing, heading, stepDt * 16);
    } else if (weapon.phase !== 'idle' || blockT || bowAiming) {
      const targetYaw = locked ? Math.atan2(x - locked.x, z - locked.z) : Math.atan2(-fwd.x, -fwd.z);
      facing = turnToward(facing, targetYaw, stepDt * (bowDrawing ? 28 : 22));
    }
    if (bowAiming) {
      if (locked) {
        const ty = groundAt(locked.x, locked.z) + 1.25;
        bowPitch = Math.max(-0.55, Math.min(0.55, Math.atan2(ty - (y + 1.46), Math.max(0.5, Math.hypot(locked.x - x, locked.z - z)))));
      } else {
        bowPitch = Math.max(-0.55, Math.min(0.55, camera.pitch ?? 0));
      }
    }

    // Rastro contínuo da lâmina + arco de golpe (somente espada).
    if (weaponType === 'sword' && (weapon.phase === 'active' || weapon.phase === 'windup')) {
      const seg = player.getBladeSegment?.();
      if (seg) effects.addTrailSegment?.(seg.base, seg.tip, stanceColor());
    }
    if (weaponType === 'sword' && weapon.phase === 'active' && prevPhase !== 'active') {
      effects.slash?.(x, z, facing, weapon.combo, stanceColor());
    }
    if (weaponType === 'sword' && isSwingActive(weapon) && canHit(weapon)) {
      const move = currentSwing(weapon);
      const isCounter = counterT > 0;
      const dmgMult = (stance === 'ambar' ? 1.35 : 1) * (isCounter ? 1.6 : 1);
      const range = move.range + (stance === 'aurora' ? 0.3 : 0);
      const dmg = Math.round(move.dmg * dmgMult * dmgMultBonus);
      const knock = move.knock * (stance === 'ambar' ? 1.35 : 1);
      const crit = isCounter || weapon.combo === 2;
      let landed = false;
      if (targets.enemies) {
        const hits = targets.enemies.queryArc({ x, z }, facing, range, move.halfAngle);
        for (const enemy of hits) {
          const res = targets.enemies.hit(enemy, dmg, x, z, knock, {
            crit, color: crit ? 0xffd778 : stanceColor(),
            label: isCounter ? 'CONTRA' : weapon.combo === 2 ? 'CRÍTICO' : undefined
          });
          if (res.hit) {
            landed = true;
            camera.addShake?.(crit ? .28 : .18);
            registerComboHit(events, crit);
          }
        }
      }
      if (targets.boss && targets.boss.active) {
        const core = world.bossCore;
        if (inArc(core, { x, z }, facing, range + 1.7, move.halfAngle)) {
          const res = targets.boss.hit(dmg, x, z);
          if (res.applied) {
            landed = true;
            camera.addShake?.(crit ? .3 : .22);
            events.push({ type: 'bossHit', dmg, crit });
            registerComboHit(events, crit);
          }
        }
      }
      if (landed) {
        markHit(weapon);
        if (isCounter) counterT = 0;
      }
    }

    // Atualiza flechas em voo e fincadas no chão.
    bowProjectiles?.update(stepDt, {
      world,
      targets,
      audio,
      onHit: ({ crit, boss, dmg }) => {
        registerComboHit(events, crit);
        if (boss) events.push({ type: 'bossHit', dmg, crit });
      }
    });

    // Inimigos e chefe.
    proxy.x = x; proxy.z = z;
    proxy.alive = !vitals.dead;
    if (targets.enemies) {
      const enemyEvents = targets.enemies.update(stepDt, proxy);
      for (const ev of enemyEvents) {
        if (ev.type === 'hitPlayer') {
          const res = takeDamage(ev.dmg, ev.x, ev.z, ev.id);
          if (res?.perfectDodge) events.push({ type: 'perfectDodge' });
          if (res?.parried) {
            targets.enemies.stunById?.(ev.id, 1.35);
            events.push({ type: 'parry' });
          }
        }
      }
    }
    if (targets.boss) {
      const bossEvents = targets.boss.update(stepDt, proxy);
      for (const ev of bossEvents) {
        if (ev.type === 'hitPlayer') {
          const res = takeDamage(ev.dmg, world.bossCore.x, world.bossCore.z);
          if (res?.perfectDodge) events.push({ type: 'perfectDodge' });
          if (res?.parried) events.push({ type: 'parry' });
        }
      }
    }

    // Atualiza círculo rúnico de carga, aura de contra-ataque e escudo frontal.
    const chargeRatio = charging ? Math.min(1, vitals.charge / 1.15) : 0;
    effects.updateChargeFx?.(charging && vitals.charge > 0.05, x, y, z, facing, chargeRatio, stanceColor());
    effects.updateCounterAura?.(counterT > 0 && !vitals.dead, x, y, z, 0xffd778);
    effects.updateBlockShield?.(blockT > 0 && !vitals.dead, x, y, z, facing, stanceColor(), parryWindow > 0);

    // Taxa de curva para inclinação dinâmica (banking).
    let dYaw = facing - prevFacing;
    dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
    prevFacing = facing;
    const rawTurn = stepDt > 1e-4 ? dYaw / stepDt : 0;
    turnRate += (Math.max(-6, Math.min(6, rawTurn)) - turnRate) * Math.min(1, stepDt * 12);

    avatar.position.set(x, y, z);
    avatar.rotation.y = facing;
    const swing = currentSwing(weapon);
    animate(stepDt, moving, Math.min(animSpeed / RUN_SPEED, 1), blockT ? 0.25 : 0, swingPose(weapon), {
      speed: animSpeed,
      airborne: !grounded && !swimming,
      swimming,
      swimSurfaceY: waterY,
      dodging: vitals.dodgeT > 0,
      swingDur: swing ? swing.windup + swing.active + swing.recovery : 0,
      turnLean: physicallyMoving && !swimming ? turnRate * 0.032 : 0,
      sprintLean: ninjaSprint ? 0.44 : sprinting ? 0.14 : (wallBlocked && holdingMove && controls.run ? 0.08 : (lungeBoostT > 0 ? 0.22 : 0)),
      ninjaSprint,
      bowAiming,
      bowPitch,
      squash,
      charging
    });

    return events;
  }

  function turnToward(current, target, speed) {
    let delta = target - current;
    delta = Math.atan2(Math.sin(delta), Math.cos(delta));
    return current + delta * Math.min(1, speed);
  }

  return {
    update,
    takeDamage,
    heal(amount) { const ok = healPlayer(vitals, amount); if (ok) audio.play?.('heal'); return ok; },
    addPotions(n = 1) { potions = Math.min(9, potions + n); },
    applyBonuses({ hpBonus = 0, energyBonus = 0, regenBonus = 1, speedMult = 1, dmgMult = 1 } = {}) {
      maxHpBonus = hpBonus;
      maxEnergyBonus = energyBonus;
      energyRegenBonus = regenBonus;
      speedMultBonus = speedMult;
      dmgMultBonus = dmgMult;
      vitals.maxHp = 100 + maxHpBonus;
      vitals.maxEnergy = 100 + maxEnergyBonus;
    },
    setDifficulty(level) { difficulty = level; },
    setStaminaEnabled(v) { staminaEnabled = v !== false; },
    setReducedFx(v) { reducedFx = v === true; },
    reset(nx = 0, nz = 9, nfacing = 0) {
      x = nx; z = nz; facing = nfacing;
      groundY = groundAt(nx, nz);
      waterY = waterAt(nx, nz);
      swimming = waterY !== null && waterY - FLOAT_DEPTH > groundY;
      y = swimming ? waterY - FLOAT_DEPTH : groundY;
      vy = 0;
      grounded = !swimming;
      rippleTime = 0; dustTime = 0;
      vx = vz = 0; landT = 0;
      slowMoT = 0; counterT = 0; parryWindow = 0; blockT = 0;
      hitstopT = 0; comboHits = 0; comboTimer = 0; lungePending = false; lungeBoostT = 0;
      coyoteT = 0; jumpBufferT = 0; airJumpsLeft = MAX_AIR_JUMPS; ghostTimer = 0; skidCooldown = 0;
      squash = 0; peakFallVy = 0; prevFacing = nfacing; turnRate = 0;
      stamina = maxStamina;
      ninjaSprint = false;
      ninjaGhostTimer = 0;
      ninjaBurstCd = 0;
      wallBlocked = false;
      wallBlockedTime = 0;
      prevMoving = false;
      hasLastGhost = false;
      bowDrawing = false;
      bowDrawTime = 0;
      bowCd = 0;
      bowAimHoldT = 0;
      bowCharge = 0;
      bowFullFx = false;
      bowPitch = 0;
      camera.setViewMode?.(weaponType === 'bow' ? 'bow' : 'default');
      bowProjectiles?.reset();
      player.setBowDraw?.(0, false);
      player.setWeaponType?.(weaponType);
      vitals = createVitals();
      vitals.maxHp = 100 + maxHpBonus;
      vitals.hp = vitals.maxHp;
      vitals.maxEnergy = 100 + maxEnergyBonus;
      vitals.energy = vitals.maxEnergy;
      weapon = createWeaponState();
      effects.clearTrail?.();
      effects.updateChargeFx?.(false);
      effects.updateCounterAura?.(false);
      effects.updateBlockShield?.(false);
      player.resetPose?.();
      avatar.position.set(x, y, z);
      avatar.rotation.y = facing;
      proxy.x = x; proxy.z = z; proxy.alive = true;
    },
    teleport(nx, nz) {
      x = nx; z = nz;
      groundY = groundAt(nx, nz);
      waterY = waterAt(nx, nz);
      swimming = waterY !== null && waterY - FLOAT_DEPTH > groundY;
      y = swimming ? waterY - FLOAT_DEPTH : groundY;
      vy = 0; vx = vz = 0;
      grounded = !swimming;
      wallBlocked = false;
      wallBlockedTime = 0;
      prevMoving = false;
      hasLastGhost = false;
      ninjaSprint = false;
      avatar.position.set(x, y, z);
      proxy.x = x; proxy.z = z;
    },
    get x() { return x; },
    get z() { return z; },
    get groundY() { return groundY; },
    get pos() { return { x, z, gy: swimming ? waterY - .36 : groundY }; },
    get swimming() { return swimming; },
    get facing() { return facing; },
    get vitals() { return vitals; },
    get stamina() { return stamina; },
    get maxStamina() { return maxStamina; },
    get potions() { return potions; },
    get stance() { return stance; },
    get weaponType() { return weaponType; },
    get bowAiming() { return weaponType === 'bow' && (bowDrawing || bowAimHoldT > 0); },
    get bowCharge() { return bowDrawing ? bowCharge : 0; },
    get blocking() { return blockT > 0; },
    get counterReady() { return counterT > 0; },
    get comboHits() { return comboHits; },
    get comboFraction() { return comboHits > 0 ? Math.max(0, Math.min(1, comboTimer / COMBO_DECAY)) : 0; },
    get weapon() { return weapon; },
    get dead() { return vitals.dead; },
    get running() { return !swimming && Math.hypot(vx, vz) > WALK_SPEED * 1.05; }
  };
}

const VITALS_EXTRA_REGEN = 9;
