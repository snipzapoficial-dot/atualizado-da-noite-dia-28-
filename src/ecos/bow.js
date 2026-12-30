import * as THREE from 'three';

// Arco recurvo de Aurora / Âmbar, aljava dorsal e sistema de projéteis (flechas).

const _dir = new THREE.Vector3();
const _target = new THREE.Vector3();

function buildArrowGeometry() {
  const shaft = new THREE.CylinderGeometry(0.013, 0.013, 0.88, 6);
  shaft.rotateX(Math.PI * 0.5);
  const tip = new THREE.ConeGeometry(0.036, 0.14, 5);
  tip.rotateX(-Math.PI * 0.5);
  const fletch = new THREE.BoxGeometry(0.095, 0.01, 0.15);
  return { shaft, tip, fletch };
}

export function createBowModel() {
  const group = new THREE.Group();
  group.name = 'Arco de Aurora';

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.78, metalness: 0.06 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x2a1f18, roughness: 0.9 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xd4a45a, metalness: 0.78, roughness: 0.28 });
  const stringMat = new THREE.MeshBasicMaterial({ color: 0xdff8ff, transparent: true, opacity: 0.9 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xdff6ff, emissive: 0x3fc4e8, emissiveIntensity: 1.25, roughness: 0.2, metalness: 0.3
  });

  // Curva elegante do arco recurvo (empunhadura em (0,0,0), pontas recuadas para +Z).
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.58, 0.21),
    new THREE.Vector3(0, -0.44, 0.14),
    new THREE.Vector3(0, -0.22, 0.02),
    new THREE.Vector3(0, 0, -0.02),
    new THREE.Vector3(0, 0.22, 0.02),
    new THREE.Vector3(0, 0.44, 0.14),
    new THREE.Vector3(0, 0.58, 0.21)
  ]);
  const limbs = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.024, 8, false), woodMat);
  limbs.castShadow = true;
  group.add(limbs);

  // Empunhadura central de couro e anéis dourados
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.22, 8), gripMat);
  grip.position.set(0, 0, -0.02);
  group.add(grip);

  for (const sy of [-1, 1]) {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.029, 0.055, 8), metalMat);
    collar.position.set(0, sy * 0.14, -0.005);
    const tipCap = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.09, 6), metalMat);
    tipCap.position.set(0, sy * 0.6, 0.22);
    tipCap.rotation.x = sy * 0.6;
    const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), glowMat);
    rune.position.set(0, sy * 0.43, 0.12);
    group.add(collar, tipCap, rune);
  }

  // Corda 3D visível (dois cilindros finos: ponta sup -> meio puxável -> ponta inf)
  const strGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 1, 5);
  const strTop = new THREE.Mesh(strGeo, stringMat);
  const strBot = new THREE.Mesh(strGeo, stringMat);
  group.add(strTop, strBot);

  const _pTop = new THREE.Vector3(0, 0.58, 0.21);
  const _pBot = new THREE.Vector3(0, -0.58, 0.21);
  const _pMid = new THREE.Vector3(0, 0, 0.21);
  const _up = new THREE.Vector3(0, 1, 0);
  const _seg = new THREE.Vector3();

  function placeStrSegment(mesh, a, b) {
    _seg.subVectors(b, a);
    const len = _seg.length();
    mesh.position.copy(a).addScaledVector(_seg, 0.5);
    mesh.scale.set(1, Math.max(0.01, len), 1);
    if (len > 1e-5) mesh.quaternion.setFromUnitVectors(_up, _seg.normalize());
  }
  placeStrSegment(strTop, _pTop, _pMid);
  placeStrSegment(strBot, _pBot, _pMid);

  // Flecha encaixada na corda (visível ao mirar/puxar)
  const arrowParts = buildArrowGeometry();
  const nocked = new THREE.Group();
  const nShaft = new THREE.Mesh(arrowParts.shaft, woodMat);
  const nTip = new THREE.Mesh(arrowParts.tip, glowMat);
  nTip.position.z = -0.47;
  const nFletchA = new THREE.Mesh(arrowParts.fletch, glowMat);
  nFletchA.position.z = 0.36;
  const nFletchB = new THREE.Mesh(arrowParts.fletch, glowMat);
  nFletchB.position.z = 0.36;
  nFletchB.rotation.z = Math.PI * 0.5;
  nocked.add(nShaft, nTip, nFletchA, nFletchB);
  nocked.visible = false;
  group.add(nocked);

  let baseIntensity = 1.25;
  let curPullZ = 0.21;
  function setDraw(amount = 0, showArrow = false) {
    const d = Math.max(0, Math.min(1, amount));
    curPullZ = 0.21 + d * 0.34;
    _pMid.set(0, 0, curPullZ);
    placeStrSegment(strTop, _pTop, _pMid);
    placeStrSegment(strBot, _pBot, _pMid);
    nocked.visible = showArrow;
    nocked.position.set(0, 0, curPullZ - 0.42);
    glowMat.emissiveIntensity = baseIntensity + d * 1.4;
  }

  function setForm(form) {
    const ambar = form === 'ambar';
    baseIntensity = ambar ? 1.4 : 1.25;
    glowMat.color.setHex(ambar ? 0xffe4b2 : 0xdff6ff);
    glowMat.emissive.setHex(ambar ? 0xff9b38 : 0x3fc4e8);
    glowMat.emissiveIntensity = baseIntensity;
    stringMat.color.setHex(ambar ? 0xffe3a8 : 0xdff8ff);
  }

  function getStringMidWorld(out = new THREE.Vector3()) {
    group.updateWorldMatrix(true, false);
    return out.set(0, 0, curPullZ).applyMatrix4(group.matrixWorld);
  }

  return { group, setDraw, setForm, getStringMidWorld };
}

export function createQuiverModel() {
  const group = new THREE.Group();
  group.name = 'Aljava';
  const leather = new THREE.MeshStandardMaterial({ color: 0x452d1d, roughness: 0.88 });
  const rim = new THREE.MeshStandardMaterial({ color: 0xc99648, metalness: 0.7, roughness: 0.34 });
  const feather = new THREE.MeshStandardMaterial({ color: 0x9ef5ff, emissive: 0x2692ad, emissiveIntensity: 0.35, roughness: 0.6 });
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0x805a39, roughness: 0.86 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.48, 8), leather);
  body.castShadow = true;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.092, 0.045, 8), rim);
  collar.position.y = 0.22;
  group.add(body, collar);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.22, 5), shaftMat);
    sh.position.set(Math.cos(a) * 0.036, 0.3, Math.sin(a) * 0.036);
    const fe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.075, 0.01), feather);
    fe.position.set(Math.cos(a) * 0.036, 0.38, Math.sin(a) * 0.036);
    fe.rotation.y = a;
    group.add(sh, fe);
  }
  group.position.set(-0.14, 1.48, 0.23);
  group.rotation.set(0.18, 0.2, 0.46);
  return group;
}

export function createBowProjectiles(scene, effects) {
  const parts = buildArrowGeometry();
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0x6e4b2e, roughness: 0.82 });
  const fletchMat = new THREE.MeshBasicMaterial({ color: 0xf0f6ff });
  const arrows = [];

  function fire({ x, y, z, dirX, dirY, dirZ, startX = x, startY = y, startZ = z, dmg = 20, knock = 3.2, color = 0x8ff6ff, speed = 38, heavy = false, gravity = 1.4 }) {
    const tipMat = new THREE.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: heavy ? 1.85 : 1.35, roughness: 0.2
    });
    const grp = new THREE.Group();
    const sMesh = new THREE.Mesh(parts.shaft, shaftMat);
    const tMesh = new THREE.Mesh(parts.tip, tipMat);
    tMesh.position.z = -0.47;
    const fA = new THREE.Mesh(parts.fletch, fletchMat);
    fA.position.z = 0.36;
    const fB = new THREE.Mesh(parts.fletch, fletchMat);
    fB.position.z = 0.36;
    fB.rotation.z = Math.PI * 0.5;
    grp.add(sMesh, tMesh, fA, fB);
    grp.scale.setScalar(heavy ? 1.25 : 1.02);
    grp.position.set(startX, startY, startZ);

    _dir.set(dirX, dirY, dirZ).normalize();
    _target.set(startX - _dir.x, startY - _dir.y, startZ - _dir.z);
    grp.lookAt(_target);
    scene.add(grp);

    arrows.push({
      mesh: grp,
      tipMat,
      // Posição física na linha exata da mira; offX/Y/Z faz o visual sair do arco e convergir rápido no ponteiro.
      px: x, py: y, pz: z,
      offX: startX - x, offY: startY - y, offZ: startZ - z,
      vx: _dir.x * speed,
      vy: _dir.y * speed,
      vz: _dir.z * speed,
      gravity,
      dmg,
      knock,
      color,
      heavy,
      life: 3.2,
      stuck: false,
      stuckT: 0,
      trailT: 0
    });
  }

  function removeAt(i) {
    const a = arrows[i];
    scene.remove(a.mesh);
    a.tipMat.dispose();
    arrows.splice(i, 1);
  }

  function update(dt, { world, targets, audio, onHit }) {
    const groundAt = (px, pz) => world?.ground?.heightAt?.(px, pz) ?? 0;

    for (let i = arrows.length - 1; i >= 0; i--) {
      const a = arrows[i];
      if (a.stuck) {
        a.stuckT += dt;
        if (a.stuckT > 2.2) removeAt(i);
        continue;
      }

      a.life -= dt;
      if (a.life <= 0) { removeAt(i); continue; }

      a.vy -= a.gravity * dt;
      const fromX = a.px;
      const fromZ = a.pz;
      a.px += a.vx * dt;
      a.py += a.vy * dt;
      a.pz += a.vz * dt;
      const damp = Math.exp(-dt * 24);
      a.offX *= damp;
      a.offY *= damp;
      a.offZ *= damp;

      const nx = a.px;
      const ny = a.py;
      const nz = a.pz;
      const vxVis = nx + a.offX;
      const vyVis = ny + a.offY;
      const vzVis = nz + a.offZ;
      a.mesh.position.set(vxVis, vyVis, vzVis);
      _target.set(vxVis - a.vx, vyVis - a.vy, vzVis - a.vz);
      a.mesh.lookAt(_target);

      a.trailT -= dt;
      if (a.trailT <= 0) {
        a.trailT = 0.032;
        effects?.spark?.(vxVis, vyVis, vzVis, a.color, 1, 0.9);
      }

      // Colisão com inimigos
      let hit = false;
      if (targets?.enemies?.entries) {
        for (const en of targets.enemies.entries) {
          const e = en?.logic;
          if (!e || !e.alive) continue;
          const ey = groundAt(e.x, e.z) + 1.05;
          const dist = Math.hypot(nx - e.x, ny - ey, nz - e.z);
          if (dist < 1.15) {
            targets.enemies.hit(e, a.dmg, fromX, fromZ, a.knock, { color: a.color, crit: a.heavy });
            effects?.burst?.(nx, ny, nz, a.color, a.heavy ? 12 : 7);
            audio?.play?.('bowHit');
            onHit?.({ crit: a.heavy });
            hit = true;
            break;
          }
        }
      }

      // Colisão com chefe
      if (!hit && targets?.boss?.active && world?.bossCore) {
        const core = world.bossCore;
        const by = groundAt(core.x, core.z) + 1.9;
        if (Math.hypot(nx - core.x, ny - by, nz - core.z) < 2.2) {
          targets.boss.hit(a.dmg, fromX, fromZ);
          effects?.burst?.(nx, ny, nz, a.color, 14);
          audio?.play?.('bowHit');
          onHit?.({ crit: a.heavy, boss: true, dmg: a.dmg });
          hit = true;
        }
      }

      if (hit) {
        removeAt(i);
        continue;
      }

      // Finca no chão
      const gy = groundAt(nx, nz);
      if (ny <= gy + 0.05) {
        a.mesh.position.y = gy + 0.05;
        a.stuck = true;
        effects?.dust?.(nx, nz, 'dirt', 2);
      }
    }
  }

  function reset() {
    while (arrows.length) removeAt(arrows.length - 1);
  }

  return { fire, update, reset };
}
