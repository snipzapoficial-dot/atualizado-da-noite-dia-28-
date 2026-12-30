import * as THREE from 'three';
import { cameraClearDistance } from '../physics/collide.js';

// Câmera em terceira pessoa: mouse/arraste gira, paredes encurtam a distância.
export function createEcosCamera(camera, world) {
  let yaw = 0;
  let pitch = -.16;
  let sensitivity = .0024;
  let reduced = false;
  let shake = 0;
  let shakeSeed = Math.random() * 10;
  let camT = 1;
  let lockTarget = null;
  let zoomBoost = 0;

  const lookDir = new THREE.Vector3();
  const desired = new THREE.Vector3();
  const anchor = new THREE.Vector3();
  const eye = new THREE.Vector3();
  const target = new THREE.Vector3();
  const shoulder = .42;
  const dist = 3.4;
  const baseFov = camera.fov || 55;
  let viewMode = 'default'; // 'default' | 'bow' | 'bowAim'
  let curDistSmooth = dist;
  let curShoulderSmooth = shoulder;
  let curPivotSmooth = 1.42;
  let curFovSmooth = baseFov;

  function update(dt, pos) {
    if (lockTarget) {
      const dx = lockTarget.x - pos.x;
      const dz = lockTarget.z - pos.z;
      const wantYaw = Math.atan2(dx, -dz);
      const diff = Math.atan2(Math.sin(wantYaw - yaw), Math.cos(wantYaw - yaw));
      yaw += diff * (1 - Math.exp(-dt * 9));
      pitch += (-.14 - pitch) * (1 - Math.exp(-dt * 6));
    }
    const wantBow = viewMode === 'bow';
    const wantAim = viewMode === 'bowAim';
    if (wantBow || wantAim) {
      pitch = Math.max(-0.48, Math.min(0.45, pitch));
    }
    const targetDist = wantAim ? 2.02 : wantBow ? 2.65 : dist;
    const targetShoulder = wantAim ? 0.64 : wantBow ? 0.60 : shoulder;
    const targetPivot = wantAim ? 1.54 : wantBow ? 1.48 : 1.42;
    const targetFov = wantAim ? Math.max(40, baseFov - 9) : baseFov;
    const kCam = 1 - Math.exp(-dt * 12);
    curDistSmooth += (targetDist - curDistSmooth) * kCam;
    curShoulderSmooth += (targetShoulder - curShoulderSmooth) * kCam;
    curPivotSmooth += (targetPivot - curPivotSmooth) * kCam;
    curFovSmooth += (targetFov - curFovSmooth) * kCam;
    if (Math.abs(camera.fov - curFovSmooth) > 0.05) {
      camera.fov = curFovSmooth;
      camera.updateProjectionMatrix();
    }

    const curDist = Math.max(1.65, curDistSmooth - zoomBoost * 0.9);
    const curShoulder = curShoulderSmooth;
    zoomBoost = Math.max(0, zoomBoost - dt * 0.48);

    const cosP = Math.cos(pitch), sinP = Math.sin(pitch);
    lookDir.set(Math.sin(yaw) * cosP, sinP, -Math.cos(yaw) * cosP);
    const baseY = pos.gy ?? 0;
    const pivotY = curPivotSmooth;
    anchor.set(pos.x, baseY + pivotY + .2, pos.z);
    const rightX = Math.cos(yaw), rightZ = Math.sin(yaw);
    desired.set(
      pos.x - lookDir.x * curDist + rightX * curShoulder,
      baseY + Math.max(.55, pivotY - lookDir.y * curDist + .22),
      pos.z - lookDir.z * curDist + rightZ * curShoulder
    );
    const t = cameraClearDistance(anchor, desired, world, { eyeY: desired.y });
    camT = t < camT ? t : camT + (t - camT) * (1 - Math.exp(-dt * 10));
    eye.lerpVectors(anchor, desired, camT);
    camera.position.lerp(eye, 1 - Math.exp(-dt * 16));
    if (lockTarget) {
      target.set(
        (pos.x + lockTarget.x * 1.35) / 2.35,
        baseY + pivotY + .18,
        (pos.z + lockTarget.z * 1.35) / 2.35
      );
    } else {
      target.set(
        pos.x + lookDir.x * 2.4 + rightX * curShoulder,
        baseY + pivotY + lookDir.y * 2.4 + .18,
        pos.z + lookDir.z * 2.4 + rightZ * curShoulder
      );
    }
    camera.lookAt(target);
    if (shake > .002 && !reduced) {
      shakeSeed += dt * 60;
      camera.position.x += (Math.sin(shakeSeed * 1.7) + Math.sin(shakeSeed * .73)) * shake * .055;
      camera.position.y += Math.cos(shakeSeed * 1.3) * shake * .05;
    }
    shake *= Math.exp(-dt * 7);
  }

  function look(dx, dy) {
    if (lockTarget) return;
    yaw += dx * sensitivity;
    const minP = viewMode === 'default' ? -.95 : -.48;
    const maxP = viewMode === 'default' ? .55 : .45;
    pitch = Math.max(minP, Math.min(maxP, pitch - dy * sensitivity));
  }

  function snap(pos) {
    const cosP = Math.cos(pitch), sinP = Math.sin(pitch);
    lookDir.set(Math.sin(yaw) * cosP, sinP, -Math.cos(yaw) * cosP);
    const baseY = pos.gy ?? 0;
    const pivotY = curPivotSmooth;
    const rightX = Math.cos(yaw), rightZ = Math.sin(yaw);
    camera.position.set(
      pos.x - lookDir.x * curDistSmooth + rightX * curShoulderSmooth,
      baseY + Math.max(.55, pivotY - lookDir.y * curDistSmooth + .22),
      pos.z - lookDir.z * curDistSmooth + rightZ * curShoulderSmooth
    );
    camera.lookAt(
      pos.x + lookDir.x * 2.4 + rightX * curShoulderSmooth,
      baseY + pivotY + lookDir.y * 2.4 + .18,
      pos.z + lookDir.z * 2.4 + rightZ * curShoulderSmooth
    );
    camT = 1;
  }

  const _aimDir = new THREE.Vector3();
  const _aimPt = new THREE.Vector3();
  function getAimRay() {
    camera.getWorldDirection(_aimDir).normalize();
    return {
      ox: camera.position.x,
      oy: camera.position.y,
      oz: camera.position.z,
      dx: _aimDir.x,
      dy: _aimDir.y,
      dz: _aimDir.z
    };
  }
  function getAimPoint(range = 38) {
    camera.getWorldDirection(_aimDir).normalize();
    _aimPt.copy(camera.position).addScaledVector(_aimDir, range);
    return { x: _aimPt.x, y: _aimPt.y, z: _aimPt.z, dx: _aimDir.x, dy: _aimDir.y, dz: _aimDir.z };
  }

  return {
    update,
    look,
    snap,
    setViewMode(m) { viewMode = m === 'bowAim' ? 'bowAim' : m === 'bow' ? 'bow' : 'default'; },
    setAiming(v) { viewMode = v ? 'bowAim' : (viewMode === 'bowAim' ? 'bow' : viewMode); },
    getAimRay,
    getAimPoint,
    setLockTarget(t) { lockTarget = t; },
    get lockTarget() { return lockTarget; },
    pulseZoom(v = 1) { if (!reduced) zoomBoost = Math.min(1.2, Math.max(zoomBoost, v)); },
    addShake(v) { shake = Math.min(1.2, shake + v); },
    setSensitivity(v) { sensitivity = Math.max(.0008, Math.min(.006, v)); },
    setReduced(v) { reduced = v === true; },
    get yaw() { return yaw; },
    setYaw(v) { yaw = v; },
    get pitch() { return pitch; },
    setPitch(v) { pitch = Math.max(-.95, Math.min(.55, v)); },
    forward() { return { x: Math.sin(yaw), z: -Math.cos(yaw) }; },
    right() { return { x: Math.cos(yaw), z: Math.sin(yaw) }; }
  };
}
