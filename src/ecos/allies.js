import * as THREE from 'three';
import { GROUND_Y } from './terrain.js';
import { ALLY_BY_ID, MAX_PARTY_SIZE } from './guild-data.js';

// Exército Aliado Recrutável — 6 classes distintas com silhuetas, armas e IA própria:
// Espadachim, Curandeira, Defensor, Arqueiro, Lutador e Fera Aliada (lobo runado).

function buildHumanoidAlly(def) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: def.primaryHex, roughness: 0.62, metalness: 0.12 });
  const accentMat = new THREE.MeshStandardMaterial({ color: def.accentHex, emissive: def.accentHex, emissiveIntensity: 0.28, roughness: 0.35, metalness: 0.4 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf0c7a4, roughness: 0.72 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.85, metalness: 0.15 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xc8d2dc, roughness: 0.25, metalness: 0.85 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe0ba5c, roughness: 0.3, metalness: 0.8 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4628, roughness: 0.82 });

  // Pernas articuladas
  const legs = [];
  for (const s of [-1, 1]) {
    const legPivot = new THREE.Group();
    legPivot.position.set(s * 0.16, 0.72, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.68, 0.22), darkMat);
    leg.position.y = -0.34;
    leg.castShadow = true;
    legPivot.add(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.28), woodMat);
    boot.position.set(0, -0.64, -0.03);
    legPivot.add(boot);
    g.add(legPivot);
    legs.push(legPivot);
  }

  // Tronco & ombros
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.66, 0.32), bodyMat);
  torso.position.y = 1.06;
  torso.castShadow = true;
  g.add(torso);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.59, 0.12, 0.35), def.id === 'lutador' ? accentMat : goldMat);
  belt.position.y = 0.79;
  g.add(belt);

  // Capa ou manto
  if (def.id === 'curandeira' || def.id === 'arqueiro' || def.id === 'espadachim') {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.92, 0.08), bodyMat);
    cape.position.set(0, 0.84, 0.18);
    cape.rotation.x = 0.14;
    g.add(cape);
  }

  // Ombreiras para espadachim e defensor
  if (def.id === 'espadachim' || def.id === 'defensor') {
    const pauldronMat = def.id === 'defensor' ? goldMat : steelMat;
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), pauldronMat);
      p.position.set(s * 0.36, 1.32, 0);
      p.scale.set(1.15, 0.85, 1.0);
      g.add(p);
    }
  }

  // Cabeça
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), skinMat);
  head.position.y = 1.58;
  head.castShadow = true;
  g.add(head);

  if (def.id === 'curandeira' || def.id === 'arqueiro') {
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.36, 8), bodyMat);
    hood.position.set(0, 1.72, 0.04);
    hood.rotation.x = -0.2;
    g.add(hood);
  } else if (def.id === 'defensor') {
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.28, 10), steelMat);
    helm.position.y = 1.66;
    g.add(helm);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.36), goldMat);
    crest.position.y = 1.84;
    g.add(crest);
  } else {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 8), darkMat);
    hair.position.set(0, 1.64, 0.03);
    hair.scale.set(1, 0.8, 1.05);
    g.add(hair);
  }

  // Braços articulados + equipamento específico
  const arms = [];
  for (const s of [-1, 1]) {
    const armPivot = new THREE.Group();
    armPivot.position.set(s * 0.36, 1.3, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.18), def.id === 'lutador' ? skinMat : bodyMat);
    arm.position.y = -0.26;
    arm.castShadow = true;
    armPivot.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), def.id === 'lutador' ? accentMat : skinMat);
    hand.position.y = -0.54;
    armPivot.add(hand);
    g.add(armPivot);
    arms.push(armPivot);
  }
  const leftArm = arms[0];
  const rightArm = arms[1];

  let glowOrb = null;
  if (def.id === 'espadachim') {
    const sword = new THREE.Group();
    sword.position.set(0, -0.54, -0.14);
    sword.rotation.x = -Math.PI * 0.42;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.14), accentMat);
    blade.position.y = 0.62;
    sword.add(blade);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.12), goldMat);
    guard.position.y = 0.06;
    sword.add(guard);
    rightArm.add(sword);
  } else if (def.id === 'curandeira') {
    const staff = new THREE.Group();
    staff.position.set(0, -0.5, -0.12);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.85, 6), woodMat);
    pole.position.y = 0.42;
    staff.add(pole);
    glowOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 0), accentMat);
    glowOrb.position.y = 1.42;
    staff.add(glowOrb);
    rightArm.add(staff);
  } else if (def.id === 'defensor') {
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.05, 0.14), steelMat);
    shield.position.set(-0.18, -0.22, -0.22);
    shield.castShadow = true;
    leftArm.add(shield);
    const sTrim = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.1, 0.08), goldMat);
    sTrim.position.set(-0.18, -0.22, -0.18);
    leftArm.add(sTrim);
    const mace = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.05, 0.82, 8), goldMat);
    mace.position.set(0, -0.55, -0.15);
    mace.rotation.x = -Math.PI * 0.4;
    rightArm.add(mace);
  } else if (def.id === 'arqueiro') {
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 6, 16, Math.PI), woodMat);
    bow.position.set(0, -0.35, -0.26);
    bow.rotation.y = Math.PI / 2;
    bow.rotation.z = -Math.PI / 2;
    leftArm.add(bow);
    const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.56, 7), woodMat);
    quiver.position.set(0.18, 1.16, 0.2);
    quiver.rotation.z = -0.25;
    g.add(quiver);
  }

  return { group: g, legs, leftArm, rightArm, glowOrb, isBeast: false };
}

function buildBeastAlly(def) {
  const g = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: 0xe6f2ff, roughness: 0.72 });
  const armorMat = new THREE.MeshStandardMaterial({ color: def.primaryHex, roughness: 0.45, metalness: 0.4 });
  const runeMat = new THREE.MeshStandardMaterial({ color: def.accentHex, emissive: def.accentHex, emissiveIntensity: 1.4, roughness: 0.25 });

  // Corpo de lobo guardião
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 1.25), furMat);
  body.position.set(0, 0.68, 0);
  body.castShadow = true;
  g.add(body);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.62), armorMat);
  saddle.position.set(0, 0.9, 0.05);
  g.add(saddle);

  const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), runeMat);
  rune.position.set(0, 1.02, 0.05);
  g.add(rune);

  // Cabeça e focinho (olhando para -Z)
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.4, 0.48), furMat);
  head.position.set(0, 0.96, -0.68);
  head.castShadow = true;
  g.add(head);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.3), armorMat);
  snout.position.set(0, 0.88, -0.98);
  g.add(snout);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 4), armorMat);
    ear.position.set(s * 0.16, 1.24, -0.6);
    g.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), runeMat);
    eye.position.set(s * 0.16, 1.0, -0.9);
    g.add(eye);
  }

  // Cauda felpuda
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.58), armorMat);
  tail.position.set(0, 0.86, 0.78);
  tail.rotation.x = 0.5;
  g.add(tail);

  // 4 patas articuladas
  const legs = [];
  for (const [lx, lz] of [[-0.22, -0.44], [0.22, -0.44], [-0.22, 0.44], [0.22, 0.44]]) {
    const lp = new THREE.Group();
    lp.position.set(lx, 0.52, lz);
    const lm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.52, 0.16), furMat);
    lm.position.y = -0.26;
    lm.castShadow = true;
    lp.add(lm);
    g.add(lp);
    legs.push(lp);
  }

  return { group: g, legs, tail, glowOrb: rune, isBeast: true };
}

export function createAllyManager(scene, effects, audio) {
  const root = new THREE.Group();
  root.name = 'AlliesRoot';
  scene.add(root);

  const allies = [];
  const bolts = [];
  const boltGeo = new THREE.BoxGeometry(0.08, 0.08, 0.65);
  let valleyDmgMult = 1;
  let seq = 0;

  function setValleyBonus(valley) {
    valleyDmgMult = valley?.dmgMult ?? 1;
  }

  function recruit(classId, spawnPos = { x: 0, z: 0 }) {
    if (allies.length >= MAX_PARTY_SIZE) return null;
    const def = ALLY_BY_ID[classId];
    if (!def) return null;
    seq += 1;
    const model = def.id === 'fera' ? buildBeastAlly(def) : buildHumanoidAlly(def);
    const angle = (allies.length / MAX_PARTY_SIZE) * Math.PI * 2;
    const ax = spawnPos.x + Math.cos(angle) * 2.2;
    const az = spawnPos.z + Math.sin(angle) * 2.2;
    model.group.position.set(ax, GROUND_Y, az);
    root.add(model.group);

    // Aura circular sutil de aliado
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.58, 18),
      new THREE.MeshBasicMaterial({ color: def.accentHex, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    model.group.add(ring);

    const ally = {
      id: `${classId}-${seq}`,
      classId: def.id,
      name: def.name,
      role: def.role,
      color: def.color,
      icon: def.icon,
      def,
      model,
      x: ax,
      z: az,
      vx: 0,
      vz: 0,
      facing: 0,
      hp: def.hp,
      maxHp: def.hp,
      alive: true,
      reviveT: 0,
      atkCd: 0.4,
      healCd: 2.2,
      swingT: 0,
      stepPhase: Math.random() * Math.PI * 2,
      hitFlash: 0
    };
    allies.push(ally);
    effects?.burst?.(ax, GROUND_Y + 1.0, az, def.accentHex, 14);
    audio?.play?.('echo');
    return ally;
  }

  function spawnBolt(fromX, fromZ, target, dmg, color) {
    const mat = new THREE.MeshBasicMaterial({ color });
    const mesh = new THREE.Mesh(boltGeo, mat);
    mesh.position.set(fromX, GROUND_Y + 1.35, fromZ);
    root.add(mesh);
    bolts.push({ mesh, mat, x: fromX, y: GROUND_Y + 1.35, z: fromZ, target, dmg, speed: 24, life: 1.6, color });
  }

  function healAll() {
    for (const a of allies) {
      a.alive = true;
      a.hp = a.maxHp;
      a.reviveT = 0;
      a.model.group.visible = true;
    }
  }

  function reset() {
    for (const a of allies) root.remove(a.model.group);
    allies.length = 0;
    for (const b of bolts) root.remove(b.mesh);
    bolts.length = 0;
  }

  function update(dt, playerCtrl, enemies) {
    const px = playerCtrl.x;
    const pz = playerCtrl.z;
    const pFacing = playerCtrl.facing;
    const now = performance.now() * 0.001;

    // Atualiza flechas dos arqueiros aliados
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.life -= dt;
      if (b.life <= 0 || !b.target?.alive) {
        root.remove(b.mesh);
        b.mat.dispose();
        bolts.splice(i, 1);
        continue;
      }
      const dx = b.target.x - b.x;
      const dz = b.target.z - b.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= b.speed * dt + 0.55) {
        enemies.hit(b.target, b.dmg, b.x, b.z, 2.2, { color: b.color });
        root.remove(b.mesh);
        b.mat.dispose();
        bolts.splice(i, 1);
        continue;
      }
      b.x += (dx / dist) * b.speed * dt;
      b.z += (dz / dist) * b.speed * dt;
      b.mesh.position.set(b.x, b.y, b.z);
      b.mesh.rotation.y = Math.atan2(-dx, -dz);
    }

    const total = allies.length;
    for (let i = 0; i < total; i++) {
      const a = allies[i];
      if (!a.alive) {
        a.reviveT -= dt;
        a.model.group.visible = false;
        if (a.reviveT <= 0) {
          a.alive = true;
          a.hp = Math.round(a.maxHp * 0.5);
          a.x = px + (i - total / 2) * 1.4;
          a.z = pz + 2.4;
          a.model.group.visible = true;
          effects?.burst?.(a.x, GROUND_Y + 1, a.z, a.def.accentHex, 10);
        }
        continue;
      }

      a.atkCd = Math.max(0, a.atkCd - dt);
      a.healCd = Math.max(0, a.healCd - dt);
      a.swingT = Math.max(0, a.swingT - dt);

      // Encontra inimigo vivo mais próximo do jogador (prioriza ameaça)
      const target = enemies.nearestAlive(px, pz, 18);

      // Curandeira: cura jogador e aliados feridos!
      if (a.classId === 'curandeira' && a.healCd <= 0) {
        const playerHurt = playerCtrl.vitals.hp < playerCtrl.vitals.maxHp * 0.92 && !playerCtrl.dead;
        const hurtAlly = allies.find((o) => o.alive && o.hp < o.maxHp * 0.85);
        if (playerHurt || hurtAlly) {
          a.healCd = a.def.healCooldown || 4.5;
          a.swingT = 0.4;
          if (playerHurt) playerCtrl.heal(a.def.heal);
          for (const o of allies) {
            if (o.alive && o.hp < o.maxHp) o.hp = Math.min(o.maxHp, o.hp + a.def.heal);
          }
          effects?.pulse?.({ x: px, z: pz, y: GROUND_Y + 0.14, r0: 0.4, r1: 3.6, dur: 0.55, color: 0x6dff98, opacity: 0.65 });
          effects?.spark?.(a.x, GROUND_Y + 1.5, a.z, 0x8effb0, 10, 3.2);
          audio?.play?.('heal');
        }
      }

      // Posição de formação atrás do jogador
      const spread = (i - (total - 1) / 2);
      const backDist = 2.8 + (i >= 3 ? 1.5 : 0);
      const formAngle = pFacing + Math.PI;
      const rightX = Math.cos(pFacing);
      const rightZ = -Math.sin(pFacing);
      const formX = px - Math.sin(formAngle) * backDist + rightX * spread * 1.45;
      const formZ = pz - Math.cos(formAngle) * backDist + rightZ * spread * 1.45;

      let goalX = formX;
      let goalZ = formZ;
      let engage = false;
      if (target && a.classId !== 'curandeira') {
        const dTarget = Math.hypot(target.x - a.x, target.z - a.z);
        engage = true;
        if (a.classId === 'arqueiro') {
          if (dTarget < 6.5) {
            goalX = a.x - (target.x - a.x) * 0.6;
            goalZ = a.z - (target.z - a.z) * 0.6;
          } else if (dTarget > a.def.range - 1.5) {
            goalX = target.x;
            goalZ = target.z;
          } else {
            goalX = a.x;
            goalZ = a.z;
          }
        } else {
          goalX = target.x;
          goalZ = target.z;
        }
      } else if (!target) {
        // Regeneração leve fora de combate
        a.hp = Math.min(a.maxHp, a.hp + 6 * dt);
      }

      const toX = goalX - a.x;
      const toZ = goalZ - a.z;
      const distGoal = Math.hypot(toX, toZ);
      const stopDist = engage ? Math.max(1.2, a.def.range * 0.72) : 0.45;

      if (distGoal > stopDist) {
        const spd = distGoal > 9 ? a.def.speed * 1.35 : a.def.speed;
        const nx = toX / distGoal;
        const nz = toZ / distGoal;
        a.vx += (nx * spd - a.vx) * Math.min(1, dt * 10);
        a.vz += (nz * spd - a.vz) * Math.min(1, dt * 10);
      } else {
        a.vx *= Math.exp(-dt * 12);
        a.vz *= Math.exp(-dt * 12);
      }

      // Separação leve entre aliados
      for (let j = 0; j < total; j++) {
        if (j === i || !allies[j].alive) continue;
        const ox = a.x - allies[j].x;
        const oz = a.z - allies[j].z;
        const od = Math.hypot(ox, oz);
        if (od > 0.01 && od < 1.25) {
          const push = (1.25 - od) * 3.5;
          a.vx += (ox / od) * push * dt * 6;
          a.vz += (oz / od) * push * dt * 6;
        }
      }

      a.x += a.vx * dt;
      a.z += a.vz * dt;

      // Teleporte suave caso o jogador vá muito longe (> 28m)
      if (Math.hypot(a.x - px, a.z - pz) > 28) {
        a.x = formX;
        a.z = formZ;
        a.vx = a.vz = 0;
      }

      // Ataque!
      if (target && a.atkCd <= 0) {
        const dT = Math.hypot(target.x - a.x, target.z - a.z);
        if (dT <= a.def.range + (target.radius || 0.6)) {
          a.atkCd = a.def.cooldown;
          a.swingT = 0.28;
          const dmg = Math.max(4, Math.round(a.def.dmg * valleyDmgMult));
          if (a.classId === 'arqueiro' || a.classId === 'curandeira') {
            spawnBolt(a.x, a.z, target, dmg, a.def.accentHex);
          } else {
            enemies.hit(target, dmg, a.x, a.z, a.classId === 'defensor' ? 5.2 : 3.2, { color: a.def.accentHex });
          }
          a.facing = Math.atan2(-(target.x - a.x), -(target.z - a.z));
        }
      }

      // Inimigos muito próximos podem causar dano leve ao aliado (tanque aguenta muito!)
      if (target) {
        const dE = Math.hypot(target.x - a.x, target.z - a.z);
        if (dE < 1.65 && target.state === 'recover' && a.hitFlash <= 0) {
          const incoming = a.classId === 'defensor' ? 4 : 7;
          a.hp = Math.max(0, a.hp - incoming);
          a.hitFlash = 0.9;
          if (a.hp <= 0) {
            a.alive = false;
            a.reviveT = 8.0;
          }
        }
      }
      a.hitFlash = Math.max(0, a.hitFlash - dt);

      const spd = Math.hypot(a.vx, a.vz);
      if (spd > 0.25 && !target) {
        const want = Math.atan2(-a.vx, -a.vz);
        let dYaw = want - a.facing;
        dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
        a.facing += dYaw * Math.min(1, dt * 10);
      } else if (target) {
        const want = Math.atan2(-(target.x - a.x), -(target.z - a.z));
        let dYaw = want - a.facing;
        dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
        a.facing += dYaw * Math.min(1, dt * 12);
      }

      // Animação procedural viva
      a.stepPhase += spd * dt * 2.2;
      const m = a.model;
      m.group.position.set(a.x, GROUND_Y + (spd > 0.3 ? Math.abs(Math.sin(a.stepPhase)) * 0.08 : 0), a.z);
      m.group.rotation.y = a.facing;

      if (m.isBeast) {
        m.legs.forEach((lp, idx) => {
          const off = idx < 2 ? 0 : Math.PI;
          const side = idx % 2 === 0 ? 0 : 0.6;
          lp.rotation.x = spd > 0.3 ? Math.sin(a.stepPhase * 1.4 + off + side) * 0.55 : 0;
        });
        if (m.tail) m.tail.rotation.y = Math.sin(now * 5 + i) * 0.28;
        if (m.glowOrb) m.glowOrb.rotation.y += dt * 3;
      } else {
        m.legs[0].rotation.x = spd > 0.3 ? Math.sin(a.stepPhase) * 0.48 : 0;
        m.legs[1].rotation.x = spd > 0.3 ? -Math.sin(a.stepPhase) * 0.48 : 0;
        if (a.swingT > 0) {
          m.rightArm.rotation.x = -1.6 + (0.28 - a.swingT) * 5.2;
          m.leftArm.rotation.x = -0.35;
        } else {
          m.leftArm.rotation.x = spd > 0.3 ? -Math.sin(a.stepPhase) * 0.35 : 0;
          m.rightArm.rotation.x = spd > 0.3 ? Math.sin(a.stepPhase) * 0.35 : 0;
        }
        if (m.glowOrb) m.glowOrb.rotation.y += dt * 2.4;
      }
    }
  }

  function getParty() {
    return allies.map((a) => ({
      id: a.id,
      classId: a.classId,
      name: a.name,
      role: a.role,
      color: a.color,
      icon: a.icon,
      hp: a.hp,
      maxHp: a.maxHp,
      alive: a.alive
    }));
  }

  function countByClass(classId) {
    return allies.filter((a) => a.classId === classId).length;
  }

  return {
    root,
    recruit,
    update,
    getParty,
    countByClass,
    healAll,
    reset,
    setValleyBonus,
    get count() { return allies.length; }
  };
}
