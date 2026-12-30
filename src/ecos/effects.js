import * as THREE from 'three';
import { COMBO } from './logic/weapon.js';

// Efeitos visuais profissionais dos poderes e movimento:
// faíscas, partículas ascendentes, arcos duplos 3D, cúpulas de energia,
// pilares de luz, anéis rúnicos de carga, clones fantasma (afterimage),
// cones de vento, estouro de aparar (parry), poeira e rastro luminoso da lâmina.
export function createEffects(scene, { reduced = false, heightAt = () => 0 } = {}) {
  let reducedFx = reduced === true;
  const root = new THREE.Group();
  scene.add(root);
  const items = [];

  const sparkGeo = new THREE.OctahedronGeometry(.058, 0);
  const sparkMats = new Map();
  function sparkMat(color) {
    if (!sparkMats.has(color)) {
      sparkMats.set(color, new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false
      }));
    }
    return sparkMats.get(color);
  }
  const sparks = [];
  for (let i = 0; i < 88; i++) {
    const m = new THREE.Mesh(sparkGeo, sparkMat(0x9ff6ff));
    m.visible = false;
    root.add(m);
    sparks.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, max: .4, scale: 1, grav: 14, swirl: 0 });
  }

  function spark(x, y, z, color = 0x9ff6ff, count = 6, speed = 4.4) {
    if (reducedFx) count = Math.max(2, count >> 1);
    let spawns = 0;
    for (const s of sparks) {
      if (spawns >= count) break;
      if (s.life > 0) continue;
      spawns++;
      s.mesh.material = sparkMat(color);
      s.mesh.position.set(x, y + heightAt(x, z), z);
      s.mesh.visible = true;
      const a = Math.random() * Math.PI * 2;
      const up = .3 + Math.random() * 1.1;
      const sp = speed * (.5 + Math.random() * .7);
      s.vx = Math.cos(a) * sp;
      s.vz = Math.sin(a) * sp;
      s.vy = up * sp * .7;
      s.max = .28 + Math.random() * .26;
      s.life = s.max;
      s.scale = .7 + Math.random() * .95;
      s.grav = 14;
      s.swirl = 0;
      s.mesh.scale.setScalar(s.scale);
    }
  }

  // Partículas luminosas ascendentes em espiral (cura, troca de lâmina, carga).
  function risingSparks(x, y, z, color = 0x9fe08a, count = 12, radius = .85) {
    if (reducedFx) count = Math.max(3, count >> 1);
    let spawns = 0;
    for (const s of sparks) {
      if (spawns >= count) break;
      if (s.life > 0) continue;
      spawns++;
      const a = (spawns / count) * Math.PI * 2 + Math.random() * .4;
      s.mesh.material = sparkMat(color);
      s.mesh.position.set(x + Math.cos(a) * radius, y + heightAt(x, z) + Math.random() * .3, z + Math.sin(a) * radius);
      s.mesh.visible = true;
      s.vx = Math.cos(a) * .35;
      s.vz = Math.sin(a) * .35;
      s.vy = 2.0 + Math.random() * 1.6;
      s.max = .55 + Math.random() * .35;
      s.life = s.max;
      s.scale = .85 + Math.random() * .6;
      s.grav = -0.8;
      s.swirl = 3.2;
      s.mesh.scale.setScalar(s.scale);
    }
  }

  function transient(obj, dur, tick, extras = {}) {
    root.add(obj);
    items.push({ obj, dur, t: 0, tick, ...extras });
  }

  // Arco de corte duplo 3D estilizado (cor principal + núcleo branco + finalizador em cruz).
  function slash(x, z, yaw, combo, color = 0x8ff6ff) {
    const move = COMBO[combo] || COMBO[0];
    const outerGeo = new THREE.RingGeometry(.42, 1.04, 28, 1, Math.PI / 2 - move.halfAngle, move.halfAngle * 2);
    const coreGeo = new THREE.RingGeometry(.76, .98, 28, 1, Math.PI / 2 - move.halfAngle * .92, move.halfAngle * 1.84);
    const outerMat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: .88, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: .92, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const holder = new THREE.Group();
    holder.position.set(x, 1.0 + heightAt(x, z), z);
    holder.rotation.y = yaw;
    // Inclinação cinematográfica alternada por golpe do combo.
    const tiltZ = combo === 0 ? 0.24 : combo === 1 ? -0.28 : 0.0;
    const tiltX = combo === 2 ? -0.32 : 0.14;
    holder.rotation.z = tiltZ;
    holder.rotation.x = tiltX;

    const arc = new THREE.Mesh(outerGeo, outerMat);
    arc.rotation.x = -Math.PI / 2;
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.rotation.x = -Math.PI / 2;
    core.position.y = .02;
    holder.add(arc, core);

    let cross = null;
    if (combo === 2) {
      cross = new THREE.Mesh(coreGeo, coreMat);
      cross.rotation.x = -Math.PI / 2;
      cross.rotation.y = 0.52;
      cross.position.y = .08;
      holder.add(cross);
      pulse({ x, z, y: .1, r0: .45, r1: move.range * 1.25, dur: .34, color, opacity: .55 });
    }

    holder.scale.setScalar(move.range * .92);
    const dir = combo === 1 ? -1 : 1;
    transient(holder, combo === 2 ? .28 : .22, (k) => {
      outerMat.opacity = .88 * (1 - k);
      coreMat.opacity = .92 * (1 - k * k);
      holder.rotation.y = yaw + dir * .44 * k;
      holder.scale.setScalar(move.range * (.92 + .18 * k));
    }, { geos: [outerGeo, coreGeo], mats: [outerMat, coreMat] });
  }

  function pulse({ x, z, y = .06, r0 = .5, r1 = 3, dur = .5, color = 0x7ef3ff, opacity = .8 }) {
    const geo = new THREE.RingGeometry(.84, 1, 40);
    const material = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const ring = new THREE.Mesh(geo, material);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, y + heightAt(x, z), z);
    transient(ring, dur, (k) => {
      const ease = 1 - (1 - k) * (1 - k);
      ring.scale.setScalar(r0 + (r1 - r0) * ease);
      material.opacity = opacity * (1 - k);
    }, { geo, mat: material });
  }

  // Cúpula/esfera de energia expandindo em 3D (magia carregada / Explosão Solar).
  const domeGeo = new THREE.SphereGeometry(1, 20, 14, 0, Math.PI * 2, 0, Math.PI * .55);
  function shockwaveDome(x, z, r1 = 5.5, color = 0x8ff6ff, dur = .46, opacity = .42) {
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const mesh = new THREE.Mesh(domeGeo, mat);
    mesh.position.set(x, heightAt(x, z) + .04, z);
    mesh.scale.setScalar(.35);
    transient(mesh, dur, (k) => {
      const ease = 1 - (1 - k) * (1 - k);
      const sc = .35 + (r1 - .35) * ease;
      mesh.scale.set(sc, sc * (.8 + .3 * (1 - k)), sc);
      mat.opacity = opacity * (1 - k);
    }, { mat });
  }

  // Pilar vertical de luz (Explosão Solar / troca / marco).
  const pillarGeo = new THREE.CylinderGeometry(.55, 1.1, 1, 16, 1, true);
  function pillar(x, z, color = 0xffd778, radius = 1.6, height = 11, dur = .55) {
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: .52, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const mesh = new THREE.Mesh(pillarGeo, mat);
    mesh.position.set(x, heightAt(x, z) + height * .5, z);
    mesh.scale.set(radius, height, radius);
    transient(mesh, dur, (k) => {
      const fade = 1 - k;
      mesh.scale.set(radius * (1 + k * .55), height * (0.9 + k * .25), radius * (1 + k * .55));
      mat.opacity = .52 * fade * fade;
    }, { mat });
  }

  // Cone / anel de vento vertical para investida (lunge) e salto.
  const windRingGeo = new THREE.TorusGeometry(.9, .055, 6, 24);
  function windCone(x, y, z, yaw, color = 0x8ff6ff, dur = .28) {
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: .78, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const mesh = new THREE.Mesh(windRingGeo, mat);
    mesh.position.set(x, y + heightAt(x, z), z);
    mesh.rotation.y = yaw;
    transient(mesh, dur, (k) => {
      const sc = .45 + k * 1.45;
      mesh.scale.setScalar(sc);
      mat.opacity = .78 * (1 - k);
    }, { mat });
  }

  // Silhueta fantasma translúcida (afterimage) na esquiva e na corrida turbo.
  const ghostGeo = new THREE.CapsuleGeometry(.20, .74, 4, 8);
  function afterimage(x, y, z, yaw, color = 0x8ff6ff, dur = .24) {
    if (reducedFx) return;
    let activeGhosts = 0;
    for (const it of items) {
      if (!it.isGhost) continue;
      activeGhosts++;
      const dx = it.obj.position.x - x;
      const dz = it.obj.position.z - z;
      if (dx * dx + dz * dz < 0.14) return;
    }
    if (activeGhosts >= 3) return;
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: .24, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const mesh = new THREE.Mesh(ghostGeo, mat);
    mesh.position.set(x, y + heightAt(x, z) + .88, z);
    mesh.rotation.y = yaw;
    transient(mesh, dur, (k) => {
      mat.opacity = .24 * (1 - k) * (1 - k);
      mesh.scale.set(1 - k * .25, 1 + k * .04, 1 - k * .25);
    }, { mat, isGhost: true });
  }

  // Estouro estelar dourado do Aparar (Parry) com anel vertical + choque radial.
  function parryBurst(x, z, yaw, color = 0xffd778) {
    burst(x, 1.25, z, color, 20);
    pulse({ x, z, y: .12, r0: .4, r1: 3.4, dur: .42, color: 0xffffff, opacity: .88 });
    windCone(x, 1.25, z, yaw, color, .32);
    pillar(x, z, color, .85, 5.2, .34);
  }

  // Círculo rúnico e esfera crescente persistentes enquanto o jogador carrega magia.
  const chargeGroup = new THREE.Group();
  chargeGroup.visible = false;
  const chargeOuterMat = new THREE.MeshBasicMaterial({
    color: 0x8ff6ff, transparent: true, opacity: 0, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const chargeInnerMat = new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const chargeRingOuter = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.25, 32), chargeOuterMat);
  chargeRingOuter.rotation.x = -Math.PI / 2;
  const chargeRingInner = new THREE.Mesh(new THREE.RingGeometry(.58, .72, 6), chargeInnerMat);
  chargeRingInner.rotation.x = -Math.PI / 2;
  chargeRingInner.position.y = .02;
  const chargeOrbMat = new THREE.MeshBasicMaterial({
    color: 0x8ff6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
  });
  const chargeOrb = new THREE.Mesh(new THREE.OctahedronGeometry(.26, 1), chargeOrbMat);
  chargeOrb.position.set(0, 1.38, -.82);
  chargeGroup.add(chargeRingOuter, chargeRingInner, chargeOrb);
  root.add(chargeGroup);

  function updateChargeFx(active, x, y, z, yaw, ratio, colorHex) {
    if (!active || ratio <= .02) {
      chargeGroup.visible = false;
      return;
    }
    const full = ratio >= .94;
    const col = full ? 0xffd778 : colorHex;
    chargeGroup.visible = true;
    chargeGroup.position.set(x, y + .08, z);
    chargeGroup.rotation.y = yaw;
    chargeOuterMat.color.setHex(col);
    chargeOrbMat.color.setHex(col);
    const sc = .55 + ratio * 1.15;
    chargeRingOuter.scale.setScalar(sc);
    chargeRingInner.scale.setScalar(sc * (full ? 1.15 : .9));
    chargeRingOuter.rotation.z += .05 + ratio * .12;
    chargeRingInner.rotation.z -= .08 + ratio * .18;
    chargeOuterMat.opacity = .25 + ratio * .55;
    chargeInnerMat.opacity = .2 + ratio * .45;
    const orbPulse = .65 + ratio * 1.1 + (full ? Math.sin(performance.now() * .02) * .25 : 0);
    chargeOrb.scale.setScalar(orbPulse);
    chargeOrb.rotation.y += .12;
    chargeOrb.rotation.x += .08;
    chargeOrbMat.opacity = .35 + ratio * .6;
  }

  // Aura sutil persistente nos pés quando o contra-ataque (Parry/Esquiva Perfeita) está pronto.
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xffd778, transparent: true, opacity: 0, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const auraMesh = new THREE.Mesh(new THREE.RingGeometry(.52, .72, 24), auraMat);
  auraMesh.rotation.x = -Math.PI / 2;
  auraMesh.visible = false;
  root.add(auraMesh);

  function updateCounterAura(active, x, y, z, colorHex = 0xffd778) {
    if (!active) { auraMesh.visible = false; return; }
    auraMesh.visible = true;
    auraMesh.position.set(x, y + .07, z);
    auraMat.color.setHex(colorHex);
    const pulseS = 1 + Math.sin(performance.now() * .014) * .18;
    auraMesh.scale.setScalar(pulseS);
    auraMat.opacity = .42 + Math.sin(performance.now() * .014) * .22;
  }

  // Escudo translúcido frontal enquanto bloqueia (block).
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x8ff6ff, transparent: true, opacity: 0, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const shieldMesh = new THREE.Mesh(new THREE.CircleGeometry(.85, 6), shieldMat);
  shieldMesh.visible = false;
  root.add(shieldMesh);

  function updateBlockShield(active, x, y, z, yaw, colorHex = 0x8ff6ff, parryReady = false) {
    if (!active) { shieldMesh.visible = false; return; }
    shieldMesh.visible = true;
    shieldMesh.position.set(x - Math.sin(yaw) * .88, y + 1.15, z - Math.cos(yaw) * .88);
    shieldMesh.rotation.y = yaw;
    shieldMesh.rotation.z = Math.sin(performance.now() * .006) * .12;
    shieldMat.color.setHex(parryReady ? 0xffdf80 : colorHex);
    shieldMat.opacity = parryReady ? .58 : .32;
    shieldMesh.scale.setScalar(parryReady ? 1.12 : .95);
  }

  // Círculo de aviso no chão; some ao final da duração.
  function zone({ x, z, r = 2.4, dur = .9, color = 0xffa95c }) {
    const geo = new THREE.CircleGeometry(1, 36);
    const material = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: .3, depthWrite: false, side: THREE.DoubleSide
    });
    const disc = new THREE.Mesh(geo, material);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, .04 + heightAt(x, z), z);
    disc.scale.setScalar(r);
    transient(disc, dur, (k) => {
      material.opacity = .22 + Math.sin(k * Math.PI * 6) * .12 + k * .15;
      disc.scale.setScalar(r * (1 - .24 * k));
    }, { geo, mat: material });
    return {
      cancel() {
        const i = items.findIndex((it) => it.obj === disc);
        if (i >= 0) { root.remove(disc); geo.dispose(); material.dispose(); items.splice(i, 1); }
      }
    };
  }

  function burst(x, y, z, color = 0xffd79a, count = 14) {
    spark(x, y, z, color, count, 5.5);
    pulse({ x, z, y, r0: .3, r1: 2.35, dur: .42, color, opacity: .75 });
  }

  // Poeira nos passos e respingos na água rasa.
  const dustGeo = new THREE.DodecahedronGeometry(.09, 0);
  const dustMat = new THREE.MeshBasicMaterial({ color: 0xd9c9a8, transparent: true, opacity: .48, depthWrite: false });
  const splashMat = new THREE.MeshBasicMaterial({ color: 0xdbf8ff, transparent: true, opacity: .78, depthWrite: false });
  const dustPool = [];
  for (let i = 0; i < 42; i++) {
    const m = new THREE.Mesh(dustGeo, dustMat);
    m.visible = false;
    root.add(m);
    dustPool.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, max: .45, scale: 1 });
  }
  function dust(x, z, color = 'dirt', count = 3) {
    if (reducedFx) count = 1;
    const mat = color === 'water' ? splashMat : dustMat;
    let spawned = 0;
    for (const d of dustPool) {
      if (spawned >= count) break;
      if (d.life > 0) continue;
      spawned++;
      d.mesh.material = mat;
      d.mesh.position.set(x + (Math.random() - .5) * .35, heightAt(x, z) + .1, z + (Math.random() - .5) * .35);
      d.mesh.visible = true;
      const a = Math.random() * Math.PI * 2;
      const sp = color === 'water' ? 2.1 + Math.random() * 1.6 : .8 + Math.random() * 1.05;
      d.vx = Math.cos(a) * sp;
      d.vz = Math.sin(a) * sp;
      d.vy = color === 'water' ? 2.7 + Math.random() * 1.9 : .75 + Math.random() * .7;
      d.max = color === 'water' ? .42 : .48;
      d.life = d.max;
      d.scale = color === 'water' ? .6 + Math.random() * .42 : .8 + Math.random() * .72;
      d.mesh.scale.setScalar(d.scale);
    }
  }

  // Rastro luminoso contínuo com 18 segmentos suaves e núcleo branco brilhante.
  const TRAIL_SEGMENTS = 18;
  const trailPts = [];
  const trailPositions = new Float32Array(TRAIL_SEGMENTS * 2 * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
  const trailIdx = [];
  for (let i = 0; i < TRAIL_SEGMENTS - 1; i++) {
    const a = i * 2;
    trailIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  trailGeo.setIndex(trailIdx);
  const trailMat = new THREE.MeshBasicMaterial({
    color: 0x8ff6ff, transparent: true, opacity: .66, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const trailMesh = new THREE.Mesh(trailGeo, trailMat);
  trailMesh.frustumCulled = false;
  trailMesh.visible = false;
  root.add(trailMesh);
  let trailFade = 0;

  function addTrailSegment(baseVec, tipVec, colorHex = 0x8ff6ff) {
    trailMat.color.setHex(colorHex);
    trailPts.unshift({
      bx: baseVec.x, by: baseVec.y, bz: baseVec.z,
      tx: tipVec.x, ty: tipVec.y, tz: tipVec.z
    });
    if (trailPts.length > TRAIL_SEGMENTS) trailPts.length = TRAIL_SEGMENTS;
    trailFade = 0.28;
    trailMesh.visible = trailPts.length >= 2;
    syncTrailGeometry();
  }

  function clearTrail() {
    trailPts.length = 0;
    trailFade = 0;
    trailMesh.visible = false;
  }

  function syncTrailGeometry() {
    if (trailPts.length < 2) { trailMesh.visible = false; return; }
    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      const p = trailPts[Math.min(i, trailPts.length - 1)];
      const taper = 1 - (i / TRAIL_SEGMENTS) * .45;
      const mx = (p.bx + p.tx) * .5;
      const my = (p.by + p.ty) * .5;
      const mz = (p.bz + p.tz) * .5;
      const k = i * 6;
      trailPositions[k] = mx + (p.bx - mx) * taper;
      trailPositions[k + 1] = my + (p.by - my) * taper;
      trailPositions[k + 2] = mz + (p.bz - mz) * taper;
      trailPositions[k + 3] = mx + (p.tx - mx) * (1 + (1 - taper) * .25);
      trailPositions[k + 4] = my + (p.ty - my) * (1 + (1 - taper) * .25);
      trailPositions[k + 5] = mz + (p.tz - mz) * (1 + (1 - taper) * .25);
    }
    trailGeo.attributes.position.needsUpdate = true;
    trailGeo.setDrawRange(0, (Math.min(trailPts.length, TRAIL_SEGMENTS) - 1) * 6);
  }

  function update(dt) {
    for (const s of sparks) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.swirl > 0) {
        const vx = s.vx, vz = s.vz;
        const c = Math.cos(s.swirl * dt), sn = Math.sin(s.swirl * dt);
        s.vx = vx * c - vz * sn;
        s.vz = vx * sn + vz * c;
      }
      s.vy -= s.grav * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.scale.setScalar(s.scale * Math.max(.05, s.life / s.max));
      s.mesh.rotation.x += dt * 8;
      s.mesh.rotation.y += dt * 6;
      if (s.life <= 0) s.mesh.visible = false;
    }
    for (const d of dustPool) {
      if (d.life <= 0) continue;
      d.life -= dt;
      d.vy -= (d.mesh.material === splashMat ? 12 : 1.2) * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      const ratio = Math.max(.05, d.life / d.max);
      d.mesh.scale.setScalar(d.scale * (d.mesh.material === splashMat ? ratio : (1.5 - ratio * .6)));
      if (d.life <= 0) d.mesh.visible = false;
    }
    if (trailFade > 0) {
      trailFade -= dt;
      trailMat.opacity = Math.max(0, (trailFade / 0.28) * 0.66);
      if (trailFade <= 0) { trailPts.length = 0; trailMesh.visible = false; }
    }
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.t += dt;
      const k = Math.min(1, it.t / it.dur);
      it.tick(k, dt);
      if (it.t >= it.dur) {
        root.remove(it.obj);
        if (it.geo) it.geo.dispose();
        if (it.mat) it.mat.dispose();
        if (it.geos) for (const g of it.geos) g.dispose();
        if (it.mats) for (const m of it.mats) m.dispose();
        items.splice(i, 1);
      }
    }
  }

  return {
    slash, pulse, zone, spark, risingSparks, burst, dust,
    shockwaveDome, pillar, windCone, afterimage, parryBurst,
    updateChargeFx, updateCounterAura, updateBlockShield,
    addTrailSegment, clearTrail, update,
    setReduced(v) { reducedFx = v === true; }
  };
}
