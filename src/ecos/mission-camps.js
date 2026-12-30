import * as THREE from 'three';
import { GROUND_Y } from './terrain.js';
import { MISSION_BY_ID } from './guild-data.js';

// Gerencia acampamentos de monstros / vilarejos goblin das missões da Guilda.
// Cada missão ergue estacas de madeira, tendas vermelhas, estandarte de caveira,
// fogueira com caldeirão, baú dourado e um feixe de luz visível da praça.

function makeSkullBannerTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 192;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8b1f1c';
  ctx.fillRect(0, 0, 128, 192);
  ctx.strokeStyle = '#3b1512';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 184);

  // Caveira estilizada
  ctx.fillStyle = '#efe2cc';
  ctx.beginPath();
  ctx.arc(64, 78, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(46, 94, 36, 20);
  // Olhos
  ctx.fillStyle = '#2a0e0d';
  ctx.beginPath();
  ctx.arc(52, 76, 7, 0, Math.PI * 2);
  ctx.arc(76, 76, 7, 0, Math.PI * 2);
  ctx.fill();
  // Nariz e dentes
  ctx.beginPath();
  ctx.moveTo(64, 84); ctx.lineTo(59, 92); ctx.lineTo(69, 92); ctx.closePath();
  ctx.fill();
  ctx.fillRect(54, 102, 4, 12);
  ctx.fillRect(62, 102, 4, 12);
  ctx.fillRect(70, 102, 4, 12);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMissionCamps(scene, world, enemies, effects, audio) {
  const root = new THREE.Group();
  root.name = 'MissionCampsRoot';
  scene.add(root);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5d4026, roughness: 0.92, metalness: 0.02 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.9, metalness: 0.04 });
  const dirtMat = new THREE.MeshStandardMaterial({ color: 0x7a654a, roughness: 0.96, metalness: 0.02 });
  const tentMat = new THREE.MeshStandardMaterial({ color: 0x992b24, roughness: 0.88, side: THREE.DoubleSide });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe3b954, roughness: 0.32, metalness: 0.85 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x383d44, roughness: 0.55, metalness: 0.72 });
  const flameMat = new THREE.MeshStandardMaterial({ color: 0xffa638, emissive: 0xff5a14, emissiveIntensity: 2.2, roughness: 0.25 });
  const skullTex = makeSkullBannerTexture();
  const bannerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: skullTex, roughness: 0.86, side: THREE.DoubleSide });

  let active = null; // { mission, group, beacon, flame, chestLid, aliveIds: Set, total, killed, elapsed }
  let missionSeq = 0;

  function buildCampVisual(mission) {
    const g = new THREE.Group();
    const { x, z } = mission.campPos;
    const R = mission.campRadius;
    g.position.set(x, GROUND_Y, z);

    // Chão de terra batida
    const dirt = new THREE.Mesh(new THREE.CircleGeometry(R, 28), dirtMat);
    dirt.rotation.x = -Math.PI / 2;
    dirt.position.y = 0.03;
    dirt.receiveShadow = true;
    g.add(dirt);

    // Paliçada de estacas com abertura frontal (+Z virada para a Guilda)
    const stakes = 26;
    for (let i = 0; i < stakes; i++) {
      const a = (i / stakes) * Math.PI * 2;
      // Deixa abertura de ~55° na direção da Guilda (+Z)
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      if (cosA > 0.76 && Math.abs(sinA) < 0.65) continue;
      const sx = sinA * R;
      const sz = cosA * R;
      const h = 2.1 + (i % 3) * 0.45;
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, h, 6), woodMat);
      stake.position.set(sx, h / 2, sz);
      stake.rotation.z = (Math.sin(i * 3.1) * 0.08);
      stake.castShadow = true;
      g.add(stake);
    }

    // Estandartes de caveira nos postes da entrada
    const swayBanners = [];
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.6, 7), darkWoodMat);
      post.position.set(s * 5.2, 2.3, R * 0.86);
      post.castShadow = true;
      g.add(post);
      const cross = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.12), darkWoodMat);
      cross.position.set(s * 5.2, 4.3, R * 0.86);
      g.add(cross);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.95), bannerMat);
      cloth.position.set(s * 5.2, 3.25, R * 0.86 + 0.08);
      g.add(cloth);
      swayBanners.push({ obj: cloth, phase: s });
    }

    // Tendas pontudas vermelhas nas laterais
    const tentSpots = [
      { lx: -R * 0.56, lz: -R * 0.25, rot: 0.9 },
      { lx: R * 0.56, lz: -R * 0.2, rot: -0.95 },
      ...(mission.id !== 'imps' ? [{ lx: 0, lz: -R * 0.66, rot: 0 }] : [])
    ];
    for (const ts of tentSpots) {
      const tent = new THREE.Group();
      tent.position.set(ts.lx, 0, ts.lz);
      tent.rotation.y = ts.rot;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.65, 3.4, 4), tentMat);
      cone.position.y = 1.7;
      cone.rotation.y = Math.PI / 4;
      cone.castShadow = true;
      tent.add(cone);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.1, 6), darkWoodMat);
      pole.position.y = 2.05;
      tent.add(pole);
      g.add(tent);
    }

    // Fogueira central com caldeirão de ferro
    const fireBase = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), ironMat);
      stone.position.set(Math.cos(a) * 0.95, 0.14, Math.sin(a) * 0.95);
      fireBase.add(stone);
    }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.35, 7), flameMat);
    flame.position.y = 0.72;
    fireBase.add(flame);
    const cauldron = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), ironMat);
    cauldron.scale.set(1, 0.85, 1);
    cauldron.position.y = 1.25;
    fireBase.add(cauldron);
    const tripodA = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.7, 5), darkWoodMat);
    tripodA.position.set(-0.9, 1.15, 0.5);
    tripodA.rotation.z = -0.35;
    fireBase.add(tripodA);
    const tripodB = tripodA.clone();
    tripodB.position.set(0.9, 1.15, 0.5);
    tripodB.rotation.z = 0.35;
    fireBase.add(tripodB);
    const tripodC = tripodA.clone();
    tripodC.position.set(0, 1.15, -1.0);
    tripodC.rotation.set(0.35, 0, 0);
    fireBase.add(tripodC);
    g.add(fireBase);

    const fireLight = new THREE.PointLight(0xff8c3a, 24, 18, 1.4);
    fireLight.position.set(0, 2.2, 0);
    g.add(fireLight);

    // Baú de tesouro dourado no fundo do acampamento
    const chest = new THREE.Group();
    chest.position.set(2.4, 0, -R * 0.48);
    const cBody = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.72, 0.82), darkWoodMat);
    cBody.position.y = 0.36;
    cBody.castShadow = true;
    chest.add(cBody);
    const cBand = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 0.88), goldMat);
    cBand.position.y = 0.52;
    chest.add(cBand);
    const chestLid = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.28, 0.84), goldMat);
    chestLid.position.set(0, 0.84, 0);
    chest.add(chestLid);
    g.add(chest);

    // Feixe de luz vertical discreto para orientação fácil desde a Guilda
    const beaconMat = new THREE.MeshBasicMaterial({
      color: mission.beaconColor,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.9, 34, 10, 1, true), beaconMat);
    beacon.position.set(0, 17, 0);
    g.add(beacon);

    const ringMat = new THREE.MeshBasicMaterial({
      color: mission.beaconColor,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(R - 0.3, R + 0.1, 36), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    g.add(ring);

    root.add(g);
    return { group: g, beacon, beaconMat, flame, fireLight, chestLid, swayBanners };
  }

  function clear() {
    if (!active) return;
    root.remove(active.visual.group);
    // Remove inimigos da missão antiga se ainda vivos
    for (let i = enemies.entries.length - 1; i >= 0; i--) {
      const en = enemies.entries[i];
      if (en.logic.campId === active.instanceId) {
        enemies.root.remove(en.view.group);
        enemies.entries.splice(i, 1);
      }
    }
    active = null;
  }

  function startMission(missionId) {
    const mission = MISSION_BY_ID[missionId];
    if (!mission) return null;
    clear();
    missionSeq += 1;
    const instanceId = `${mission.id}-${missionSeq}`;
    const visual = buildCampVisual(mission);
    const aliveIds = new Set();

    mission.enemies.forEach((ed, idx) => {
      const id = `${instanceId}-e${idx}`;
      enemies.spawn({
        id,
        type: ed.type,
        name: ed.name,
        x: mission.campPos.x + ed.ox,
        z: mission.campPos.z + ed.oz,
        hpScale: ed.hpScale,
        dmgScale: ed.dmgScale,
        scale: ed.scale,
        gold: ed.gold,
        isLeader: ed.isLeader,
        campId: instanceId
      });
      aliveIds.add(id);
    });

    effects?.pulse?.({
      x: mission.campPos.x,
      z: mission.campPos.z,
      y: GROUND_Y + 0.12,
      r0: 1.5,
      r1: mission.campRadius,
      dur: 0.9,
      color: mission.beaconColor,
      opacity: 0.65
    });

    active = {
      mission,
      instanceId,
      visual,
      aliveIds,
      total: mission.enemies.length,
      killed: 0,
      completed: false,
      elapsed: 0,
      emberT: 0,
      cleanupT: 0
    };
    return mission;
  }

  function onEnemyKilled(enemy) {
    if (!active || active.completed || !enemy?.id) return null;
    if (!active.aliveIds.has(enemy.id)) return null;
    active.aliveIds.delete(enemy.id);
    active.killed += 1;
    if (active.aliveIds.size === 0) {
      active.completed = true;
      active.cleanupT = 5.0;
      active.visual.beaconMat.opacity = 0.08;
      active.visual.beaconMat.color.setHex(0xffdf78);
      active.visual.chestLid.rotation.x = -0.95;
      active.visual.chestLid.position.z = -0.35;
      const { x, z } = active.mission.campPos;
      effects?.burst?.(x, GROUND_Y + 1.8, z, 0xffd778, 28);
      effects?.pulse?.({ x, z, y: GROUND_Y + 0.15, r0: 0.8, r1: active.mission.campRadius, dur: 1.1, color: 0xffd778, opacity: 0.8 });
      audio?.play?.('echo');
      return { completed: true, mission: active.mission };
    }
    return { completed: false, mission: active.mission, killed: active.killed, total: active.total };
  }

  function update(dt) {
    if (!active) return;
    active.elapsed += dt;
    const v = active.visual;
    v.flame.scale.set(
      1 + Math.sin(active.elapsed * 12) * 0.1,
      1 + Math.cos(active.elapsed * 15) * 0.16,
      1 + Math.sin(active.elapsed * 11) * 0.1
    );
    v.fireLight.intensity = 22 + Math.sin(active.elapsed * 9.5) * 3.5;
    for (const b of v.swayBanners) {
      b.obj.rotation.x = Math.sin(active.elapsed * 1.8 + b.phase) * 0.08;
    }
    if (!active.completed) {
      v.beaconMat.opacity = 0.16 + Math.sin(active.elapsed * 2.2) * 0.06;
    }
    active.emberT -= dt;
    if (active.emberT <= 0) {
      active.emberT = 0.4;
      effects?.spark?.(active.mission.campPos.x, GROUND_Y + 1.4, active.mission.campPos.z, 0xffa638, 2, 1.8);
    }
    if (active.completed) {
      active.cleanupT -= dt;
      if (active.cleanupT <= 0) {
        clear();
      }
    }
  }

  function getActiveMission() {
    if (!active) return null;
    return {
      id: active.mission.id,
      title: active.mission.title,
      subtitle: active.mission.subtitle,
      killed: active.killed,
      total: active.total,
      completed: active.completed,
      reward: active.mission.reward,
      campPos: active.mission.campPos
    };
  }

  function getWaypoint() {
    if (!active || active.completed) return null;
    return active.mission.campPos;
  }

  return {
    root,
    startMission,
    onEnemyKilled,
    clear,
    update,
    getActiveMission,
    getWaypoint
  };
}
