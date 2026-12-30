import * as THREE from 'three';
import {
  createContactShadowTexture,
  createDenimPbrSet,
  createFabricTexture,
  createFlamePantTexture,
  createSkinBumpTexture,
} from './textures';
import type { AnimState, FighterProfile } from './types';

export interface FighterRig {
  root: THREE.Group;
  model: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Record<AnimState, THREE.AnimationAction>;
  currentState: AnimState;
  hitPoint: THREE.Object3D;
  auraMesh: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  freezeMesh: THREE.Mesh;
  dispose: () => void;
  play: (state: AnimState, fadeSec?: number) => void;
}

const _sharedShadowTex = createContactShadowTexture();

function qTrack(name: string, times: number[], eulers: [number, number, number][]): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (const [rx, ry, rz] of eulers) {
    e.set(rx, ry, rz, 'XYZ');
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, values);
}

function vTrack(name: string, times: number[], pts: [number, number, number][]): THREE.VectorKeyframeTrack {
  const values: number[] = [];
  for (const [x, y, z] of pts) values.push(x, y, z);
  return new THREE.VectorKeyframeTrack(`${name}.position`, times, values);
}

interface StancePose {
  hipsY: number;
  spine: [number, number, number];
  chest: [number, number, number];
  head: [number, number, number];
  lShoulder: [number, number, number];
  lElbow: [number, number, number];
  rShoulder: [number, number, number];
  rElbow: [number, number, number];
  lHip: [number, number, number];
  lKnee: [number, number, number];
  rHip: [number, number, number];
  rKnee: [number, number, number];
}

function getBaseStance(style: FighterProfile['stanceStyle']): StancePose {
  switch (style) {
    case 'boxing':
      return {
        hipsY: 0.96,
        spine: [0.12, -0.22, 0],
        chest: [0.06, -0.14, 0],
        head: [-0.1, 0.34, 0],
        lShoulder: [-0.72, 0.18, 0.28],
        lElbow: [-1.45, 0, 0],
        rShoulder: [-0.95, -0.28, -0.24],
        rElbow: [-1.62, 0, 0],
        lHip: [-0.26, 0.12, 0.1],
        lKnee: [0.36, 0, 0],
        rHip: [0.22, -0.14, -0.1],
        rKnee: [0.34, 0, 0],
      };
    case 'wrestling':
    case 'kushti':
      return {
        hipsY: 0.87,
        spine: [0.26, -0.1, 0],
        chest: [0.08, -0.06, 0],
        head: [-0.26, 0.16, 0],
        lShoulder: [-0.56, 0.16, 0.42],
        lElbow: [-1.05, 0, 0],
        rShoulder: [-0.62, -0.16, -0.4],
        rElbow: [-1.1, 0, 0],
        lHip: [-0.5, 0.18, 0.18],
        lKnee: [0.76, 0, 0],
        rHip: [0.16, -0.2, -0.18],
        rKnee: [0.58, 0, 0],
      };
    case 'karate':
      return {
        hipsY: 0.94,
        spine: [0.06, -0.28, 0],
        chest: [0.02, -0.16, 0],
        head: [-0.04, 0.42, 0],
        lShoulder: [-0.88, 0.1, 0.24],
        lElbow: [-0.85, 0, 0],
        rShoulder: [0.15, -0.1, -0.32],
        rElbow: [-1.52, 0, 0],
        lHip: [-0.34, 0.16, 0.12],
        lKnee: [0.46, 0, 0],
        rHip: [0.28, -0.22, -0.12],
        rKnee: [0.26, 0, 0],
      };
    case 'muaythai':
      return {
        hipsY: 0.98,
        spine: [0.04, -0.16, 0],
        chest: [0.02, -0.1, 0],
        head: [-0.04, 0.24, 0],
        lShoulder: [-1.1, 0.14, 0.34],
        lElbow: [-1.25, 0, 0],
        rShoulder: [-1.16, -0.18, -0.32],
        rElbow: [-1.35, 0, 0],
        lHip: [-0.22, 0.08, 0.08],
        lKnee: [0.3, 0, 0],
        rHip: [0.2, -0.12, -0.08],
        rKnee: [0.28, 0, 0],
      };
    case 'kungfu':
      return {
        hipsY: 0.93,
        spine: [0.08, -0.34, 0],
        chest: [0.02, -0.2, 0],
        head: [-0.06, 0.52, 0],
        lShoulder: [-1.05, 0.24, 0.18],
        lElbow: [-0.46, 0, 0],
        rShoulder: [-0.62, -0.24, -0.38],
        rElbow: [-1.2, 0, 0],
        lHip: [-0.38, 0.2, 0.1],
        lKnee: [0.56, 0, 0],
        rHip: [0.3, -0.24, -0.12],
        rKnee: [0.42, 0, 0],
      };
    case 'taekwondo':
      return {
        hipsY: 0.97,
        spine: [0.04, -0.38, 0],
        chest: [0.02, -0.24, 0],
        head: [-0.04, 0.6, 0],
        lShoulder: [-0.62, 0.2, 0.26],
        lElbow: [-1.28, 0, 0],
        rShoulder: [-0.72, -0.22, -0.26],
        rElbow: [-1.36, 0, 0],
        lHip: [-0.3, 0.22, 0.12],
        lKnee: [0.36, 0, 0],
        rHip: [0.24, -0.28, -0.12],
        rKnee: [0.32, 0, 0],
      };
    default:
      return {
        hipsY: 0.95,
        spine: [0.1, -0.2, 0],
        chest: [0.04, -0.12, 0],
        head: [-0.1, 0.3, 0],
        lShoulder: [-0.82, 0.16, 0.26],
        lElbow: [-1.32, 0, 0],
        rShoulder: [-0.94, -0.2, -0.26],
        rElbow: [-1.42, 0, 0],
        lHip: [-0.28, 0.12, 0.1],
        lKnee: [0.4, 0, 0],
        rHip: [0.2, -0.16, -0.1],
        rKnee: [0.32, 0, 0],
      };
  }
}

function buildAnimationClips(style: FighterProfile['stanceStyle']): Record<AnimState, THREE.AnimationClip> {
  const s = getBaseStance(style);
  const clip = (name: AnimState, duration: number, tracks: THREE.KeyframeTrack[]) =>
    new THREE.AnimationClip(name, duration, tracks);

  const staticBase = (sOverride: Partial<StancePose> = {}) => {
    const p = { ...s, ...sOverride };
    return [
      vTrack('pelvis', [0], [[0, p.hipsY, 0]]),
      qTrack('pelvis', [0], [[0, 0, 0]]),
      qTrack('spine', [0], [p.spine]),
      qTrack('chest', [0], [p.chest]),
      qTrack('head', [0], [p.head]),
      qTrack('lShoulder', [0], [p.lShoulder]),
      qTrack('lElbow', [0], [p.lElbow]),
      qTrack('rShoulder', [0], [p.rShoulder]),
      qTrack('rElbow', [0], [p.rElbow]),
      qTrack('lHip', [0], [p.lHip]),
      qTrack('lKnee', [0], [p.lKnee]),
      qTrack('rHip', [0], [p.rHip]),
      qTrack('rKnee', [0], [p.rKnee]),
    ];
  };

  return {
    idle: clip('idle', 1.4, [
      vTrack('pelvis', [0, 0.7, 1.4], [[0, s.hipsY, 0], [0, s.hipsY - 0.032, 0], [0, s.hipsY, 0]]),
      qTrack('pelvis', [0, 0.7, 1.4], [[0, 0, 0], [0, 0.02, 0], [0, 0, 0]]),
      qTrack('spine', [0, 0.7, 1.4], [s.spine, [s.spine[0] + 0.04, s.spine[1], 0], s.spine]),
      qTrack('chest', [0, 0.7, 1.4], [s.chest, [s.chest[0] + 0.04, s.chest[1], 0], s.chest]),
      qTrack('head', [0, 0.7, 1.4], [s.head, [s.head[0] - 0.04, s.head[1], 0], s.head]),
      qTrack('lShoulder', [0, 0.7, 1.4], [s.lShoulder, [s.lShoulder[0] - 0.08, s.lShoulder[1], s.lShoulder[2]], s.lShoulder]),
      qTrack('lElbow', [0, 0.7, 1.4], [s.lElbow, [s.lElbow[0] - 0.06, 0, 0], s.lElbow]),
      qTrack('rShoulder', [0, 0.7, 1.4], [s.rShoulder, [s.rShoulder[0] - 0.07, s.rShoulder[1], s.rShoulder[2]], s.rShoulder]),
      qTrack('rElbow', [0, 0.7, 1.4], [s.rElbow, [s.rElbow[0] - 0.06, 0, 0], s.rElbow]),
      qTrack('lHip', [0, 0.7, 1.4], [s.lHip, [s.lHip[0] - 0.06, s.lHip[1], s.lHip[2]], s.lHip]),
      qTrack('lKnee', [0, 0.7, 1.4], [s.lKnee, [s.lKnee[0] + 0.1, 0, 0], s.lKnee]),
      qTrack('rHip', [0, 0.7, 1.4], [s.rHip, [s.rHip[0] - 0.04, s.rHip[1], s.rHip[2]], s.rHip]),
      qTrack('rKnee', [0, 0.7, 1.4], [s.rKnee, [s.rKnee[0] + 0.09, 0, 0], s.rKnee]),
    ]),

    pose: clip('pose', 1.25, [
      vTrack('pelvis', [0, 0.35, 0.9, 1.25], [[0, s.hipsY, 0], [0, s.hipsY - 0.07, 0], [0, s.hipsY - 0.06, 0], [0, s.hipsY, 0]]),
      qTrack('spine', [0, 0.35, 0.9, 1.25], [s.spine, [0.16, -0.35, 0], [0.16, -0.35, 0], s.spine]),
      qTrack('chest', [0, 0.35, 0.9, 1.25], [s.chest, [0.05, -0.25, 0], [0.05, -0.25, 0], s.chest]),
      qTrack('head', [0, 0.35, 0.9, 1.25], [s.head, [-0.14, 0.56, 0], [-0.14, 0.56, 0], s.head]),
      qTrack('lShoulder', [0, 0.35, 0.9, 1.25], [s.lShoulder, [-1.42, 0.15, 0.25], [-1.36, 0.1, 0.28], s.lShoulder]),
      qTrack('lElbow', [0, 0.35, 0.9, 1.25], [s.lElbow, [-0.25, 0, 0], [-0.35, 0, 0], s.lElbow]),
      qTrack('rShoulder', [0, 0.35, 0.9, 1.25], [s.rShoulder, [-0.45, -0.3, -0.5], [-0.5, -0.3, -0.5], s.rShoulder]),
      qTrack('rElbow', [0, 0.35, 0.9, 1.25], [s.rElbow, [-1.75, 0, 0], [-1.72, 0, 0], s.rElbow]),
      qTrack('lHip', [0, 0.35, 0.9, 1.25], [s.lHip, [-0.42, 0.15, 0.14], [-0.42, 0.15, 0.14], s.lHip]),
      qTrack('lKnee', [0, 0.35, 0.9, 1.25], [s.lKnee, [0.56, 0, 0], [0.56, 0, 0], s.lKnee]),
      qTrack('rHip', [0, 0.35, 0.9, 1.25], [s.rHip, [0.28, -0.18, -0.14], [0.28, -0.18, -0.14], s.rHip]),
      qTrack('rKnee', [0, 0.35, 0.9, 1.25], [s.rKnee, [0.42, 0, 0], [0.42, 0, 0], s.rKnee]),
    ]),

    walk: clip('walk', 0.72, [
      vTrack('pelvis', [0, 0.18, 0.36, 0.54, 0.72], [[0, s.hipsY, 0], [0, s.hipsY + 0.03, 0], [0, s.hipsY, 0], [0, s.hipsY + 0.03, 0], [0, s.hipsY, 0]]),
      qTrack('spine', [0, 0.36, 0.72], [s.spine, [s.spine[0] + 0.04, s.spine[1] + 0.14, 0], s.spine]),
      qTrack('chest', [0, 0.36, 0.72], [s.chest, [s.chest[0], s.chest[1] + 0.1, 0], s.chest]),
      qTrack('lShoulder', [0, 0.36, 0.72], [s.lShoulder, [s.lShoulder[0] + 0.25, s.lShoulder[1], s.lShoulder[2]], s.lShoulder]),
      qTrack('lElbow', [0], [s.lElbow]),
      qTrack('rShoulder', [0, 0.36, 0.72], [s.rShoulder, [s.rShoulder[0] - 0.25, s.rShoulder[1], s.rShoulder[2]], s.rShoulder]),
      qTrack('rElbow', [0], [s.rElbow]),
      qTrack('lHip', [0, 0.36, 0.72], [[-0.42, 0, 0.06], [0.36, 0, 0.06], [-0.42, 0, 0.06]]),
      qTrack('lKnee', [0, 0.18, 0.36, 0.54, 0.72], [[0.24, 0, 0], [0.68, 0, 0], [0.22, 0, 0], [0.42, 0, 0], [0.24, 0, 0]]),
      qTrack('rHip', [0, 0.36, 0.72], [[0.36, 0, -0.06], [-0.42, 0, -0.06], [0.36, 0, -0.06]]),
      qTrack('rKnee', [0, 0.18, 0.36, 0.54, 0.72], [[0.22, 0, 0], [0.42, 0, 0], [0.24, 0, 0], [0.68, 0, 0], [0.22, 0, 0]]),
    ]),

    run: clip('run', 0.46, [
      vTrack('pelvis', [0, 0.115, 0.23, 0.345, 0.46], [[0, s.hipsY, 0], [0, s.hipsY + 0.055, 0], [0, s.hipsY, 0], [0, s.hipsY + 0.055, 0], [0, s.hipsY, 0]]),
      qTrack('spine', [0, 0.23, 0.46], [[0.28, -0.1, 0], [0.32, 0.1, 0], [0.28, -0.1, 0]]),
      qTrack('lShoulder', [0, 0.23, 0.46], [[-0.95, 0, 0.2], [0.45, 0, 0.2], [-0.95, 0, 0.2]]),
      qTrack('lElbow', [0], [[-1.35, 0, 0]]),
      qTrack('rShoulder', [0, 0.23, 0.46], [[0.45, 0, -0.2], [-0.95, 0, -0.2], [0.45, 0, -0.2]]),
      qTrack('rElbow', [0], [[-1.35, 0, 0]]),
      qTrack('lHip', [0, 0.23, 0.46], [[-0.78, 0, 0.06], [0.62, 0, 0.06], [-0.78, 0, 0.06]]),
      qTrack('lKnee', [0, 0.23, 0.46], [[0.4, 0, 0], [0.95, 0, 0], [0.4, 0, 0]]),
      qTrack('rHip', [0, 0.23, 0.46], [[0.62, 0, -0.06], [-0.78, 0, -0.06], [0.62, 0, -0.06]]),
      qTrack('rKnee', [0, 0.23, 0.46], [[0.95, 0, 0], [0.4, 0, 0], [0.95, 0, 0]]),
    ]),

    punch: clip('punch', 0.34, [
      vTrack('pelvis', [0, 0.11, 0.34], [[0, s.hipsY, 0], [0, s.hipsY - 0.03, 0.08], [0, s.hipsY, 0]]),
      qTrack('spine', [0, 0.11, 0.2, 0.34], [s.spine, [0.18, 0.34, 0], [0.16, 0.3, 0], s.spine]),
      qTrack('chest', [0, 0.11, 0.34], [s.chest, [0.08, 0.28, 0], s.chest]),
      qTrack('head', [0, 0.11, 0.34], [s.head, [-0.12, -0.5, 0], s.head]),
      qTrack('lShoulder', [0, 0.11, 0.2, 0.34], [s.lShoulder, [-1.52, -0.1, 0.12], [-1.46, -0.08, 0.15], s.lShoulder]),
      qTrack('lElbow', [0, 0.11, 0.2, 0.34], [s.lElbow, [-0.08, 0, 0], [-0.15, 0, 0], s.lElbow]),
      qTrack('rShoulder', [0, 0.11, 0.34], [s.rShoulder, [-0.88, -0.35, -0.25], s.rShoulder]),
      qTrack('rElbow', [0, 0.11, 0.34], [s.rElbow, [-1.72, 0, 0], s.rElbow]),
    ]),

    heavyPunch: clip('heavyPunch', 0.56, [
      vTrack('pelvis', [0, 0.16, 0.28, 0.56], [[0, s.hipsY, 0], [0, s.hipsY - 0.07, -0.06], [0, s.hipsY - 0.04, 0.18], [0, s.hipsY, 0]]),
      qTrack('spine', [0, 0.16, 0.28, 0.56], [s.spine, [0.12, -0.58, 0], [0.24, 0.58, 0], s.spine]),
      qTrack('chest', [0, 0.16, 0.28, 0.56], [s.chest, [0.04, -0.4, 0], [0.14, 0.45, 0], s.chest]),
      qTrack('head', [0, 0.16, 0.28, 0.56], [s.head, [-0.08, 0.72, 0], [-0.16, -0.82, 0], s.head]),
      qTrack('rShoulder', [0, 0.16, 0.28, 0.56], [s.rShoulder, [0.42, -0.38, -0.45], [-1.58, 0.16, -0.14], s.rShoulder]),
      qTrack('rElbow', [0, 0.16, 0.28, 0.56], [s.rElbow, [-1.25, 0, 0], [-0.06, 0, 0], s.rElbow]),
      qTrack('lShoulder', [0, 0.16, 0.28, 0.56], [s.lShoulder, [-1.15, 0.22, 0.3], [-0.62, 0.3, 0.36], s.lShoulder]),
    ]),

    kick: clip('kick', 0.44, [
      vTrack('pelvis', [0, 0.16, 0.26, 0.44], [[0, s.hipsY, 0], [0, s.hipsY + 0.02, 0.06], [0, s.hipsY + 0.01, 0.05], [0, s.hipsY, 0]]),
      qTrack('spine', [0, 0.16, 0.44], [s.spine, [-0.26, 0.28, -0.16], s.spine]),
      qTrack('rHip', [0, 0.14, 0.24, 0.44], [s.rHip, [-1.1, -0.15, -0.1], [-1.52, -0.12, -0.16], s.rHip]),
      qTrack('rKnee', [0, 0.14, 0.24, 0.44], [s.rKnee, [1.22, 0, 0], [0.06, 0, 0], s.rKnee]),
      qTrack('lHip', [0, 0.16, 0.44], [s.lHip, [0.1, 0.22, 0.1], s.lHip]),
      qTrack('lKnee', [0, 0.16, 0.44], [s.lKnee, [0.16, 0, 0], s.lKnee]),
      qTrack('lShoulder', [0, 0.16, 0.44], [s.lShoulder, [-0.7, 0.2, 0.52], s.lShoulder]),
      qTrack('rShoulder', [0, 0.16, 0.44], [s.rShoulder, [0.18, -0.2, -0.58], s.rShoulder]),
    ]),

    heavyKick: clip('heavyKick', 0.6, [
      vTrack('pelvis', [0, 0.18, 0.34, 0.6], [[0, s.hipsY, 0], [0, s.hipsY - 0.04, 0], [0, s.hipsY + 0.06, 0.1], [0, s.hipsY, 0]]),
      qTrack('pelvis', [0, 0.18, 0.34, 0.6], [[0, 0, 0], [0, -0.42, 0], [0, 0.72, -0.18], [0, 0, 0]]),
      qTrack('spine', [0, 0.18, 0.34, 0.6], [s.spine, [0.1, -0.24, 0], [-0.38, 0.2, -0.22], s.spine]),
      qTrack('rHip', [0, 0.18, 0.34, 0.6], [s.rHip, [-0.65, -0.25, -0.2], [-1.72, -0.05, -0.35], s.rHip]),
      qTrack('rKnee', [0, 0.18, 0.34, 0.6], [s.rKnee, [1.28, 0, 0], [0.04, 0, 0], s.rKnee]),
      qTrack('lShoulder', [0, 0.34, 0.6], [s.lShoulder, [-0.45, 0.25, 0.72], s.lShoulder]),
      qTrack('rShoulder', [0, 0.34, 0.6], [s.rShoulder, [0.3, -0.2, -0.78], s.rShoulder]),
    ]),

    block: clip('block', 0.4, [
      vTrack('pelvis', [0, 0.4], [[0, s.hipsY - 0.05, -0.04], [0, s.hipsY - 0.05, -0.04]]),
      qTrack('spine', [0, 0.4], [[0.2, -0.1, 0], [0.2, -0.1, 0]]),
      qTrack('chest', [0, 0.4], [[0.14, 0, 0], [0.14, 0, 0]]),
      qTrack('head', [0, 0.4], [[-0.26, 0.08, 0], [-0.26, 0.08, 0]]),
      qTrack('lShoulder', [0, 0.4], [[-1.38, -0.32, 0.22], [-1.38, -0.32, 0.22]]),
      qTrack('lElbow', [0, 0.4], [[-1.82, 0, 0], [-1.82, 0, 0]]),
      qTrack('rShoulder', [0, 0.4], [[-1.4, 0.32, -0.22], [-1.4, 0.32, -0.22]]),
      qTrack('rElbow', [0, 0.4], [[-1.82, 0, 0], [-1.82, 0, 0]]),
      qTrack('lHip', [0, 0.4], [[-0.4, 0.14, 0.12], [-0.4, 0.14, 0.12]]),
      qTrack('lKnee', [0, 0.4], [[0.62, 0, 0], [0.62, 0, 0]]),
    ]),

    dodge: clip('dodge', 0.38, [
      vTrack('pelvis', [0, 0.16, 0.38], [[0, s.hipsY, 0], [0, s.hipsY - 0.22, -0.14], [0, s.hipsY, 0]]),
      qTrack('spine', [0, 0.16, 0.38], [s.spine, [0.58, -0.15, 0.22], s.spine]),
      qTrack('lHip', [0, 0.16, 0.38], [s.lHip, [-0.72, 0.14, 0.18], s.lHip]),
      qTrack('lKnee', [0, 0.16, 0.38], [s.lKnee, [1.05, 0, 0], s.lKnee]),
      qTrack('rHip', [0, 0.16, 0.38], [s.rHip, [-0.52, -0.16, -0.18], s.rHip]),
      qTrack('rKnee', [0, 0.16, 0.38], [s.rKnee, [0.95, 0, 0], s.rKnee]),
      qTrack('lShoulder', [0, 0.16, 0.38], [s.lShoulder, [-0.5, 0.1, 0.45], s.lShoulder]),
      qTrack('rShoulder', [0, 0.16, 0.38], [s.rShoulder, [-0.5, -0.1, -0.45], s.rShoulder]),
    ]),

    jump: clip('jump', 0.65, [
      vTrack('pelvis', [0, 0.32, 0.65], [[0, s.hipsY, 0], [0, s.hipsY + 0.08, 0], [0, s.hipsY, 0]]),
      qTrack('spine', [0, 0.32, 0.65], [s.spine, [0.22, -0.12, 0], s.spine]),
      qTrack('lHip', [0, 0.32, 0.65], [s.lHip, [-0.88, 0.12, 0.12], s.lHip]),
      qTrack('lKnee', [0, 0.32, 0.65], [s.lKnee, [1.32, 0, 0], s.lKnee]),
      qTrack('rHip', [0, 0.32, 0.65], [s.rHip, [-0.62, -0.12, -0.12], s.rHip]),
      qTrack('rKnee', [0, 0.32, 0.65], [s.rKnee, [1.18, 0, 0], s.rKnee]),
      qTrack('lShoulder', [0, 0.32, 0.65], [s.lShoulder, [-1.15, 0.1, 0.42], s.lShoulder]),
      qTrack('rShoulder', [0, 0.32, 0.65], [s.rShoulder, [-1.15, -0.1, -0.42], s.rShoulder]),
    ]),

    hit: clip('hit', 0.32, [
      vTrack('pelvis', [0, 0.1, 0.32], [[0, s.hipsY, 0], [0, s.hipsY - 0.04, -0.12], [0, s.hipsY, 0]]),
      qTrack('spine', [0, 0.1, 0.32], [s.spine, [-0.34, 0.22, -0.08], s.spine]),
      qTrack('head', [0, 0.1, 0.32], [s.head, [-0.46, 0.18, 0], s.head]),
      qTrack('lShoulder', [0, 0.1, 0.32], [s.lShoulder, [-0.35, 0.25, 0.56], s.lShoulder]),
      qTrack('rShoulder', [0, 0.1, 0.32], [s.rShoulder, [-0.35, -0.25, -0.56], s.rShoulder]),
    ]),

    knockback: clip('knockback', 0.56, [
      vTrack('pelvis', [0, 0.2, 0.56], [[0, s.hipsY, 0], [0, s.hipsY - 0.14, -0.24], [0, s.hipsY, 0]]),
      qTrack('pelvis', [0, 0.2, 0.56], [[0, 0, 0], [-0.42, 0, 0], [0, 0, 0]]),
      qTrack('spine', [0, 0.2, 0.56], [s.spine, [-0.46, 0, 0], s.spine]),
      qTrack('head', [0, 0.2, 0.56], [s.head, [-0.52, 0, 0], s.head]),
      qTrack('lShoulder', [0, 0.2, 0.56], [s.lShoulder, [-1.4, 0.1, 0.65], s.lShoulder]),
      qTrack('rShoulder', [0, 0.2, 0.56], [s.rShoulder, [-1.4, -0.1, -0.65], s.rShoulder]),
    ]),

    knockdown: clip('knockdown', 0.9, [
      vTrack('pelvis', [0, 0.32, 0.58, 0.9], [[0, s.hipsY, 0], [0, 0.62, -0.2], [0, 0.22, -0.35], [0, 0.18, -0.38]]),
      qTrack('pelvis', [0, 0.32, 0.58, 0.9], [[0, 0, 0], [-0.85, 0, 0], [-1.52, 0, 0], [-1.55, 0, 0]]),
      qTrack('spine', [0, 0.58, 0.9], [s.spine, [-0.15, 0, 0], [-0.08, 0, 0]]),
      qTrack('lShoulder', [0, 0.58, 0.9], [s.lShoulder, [-0.4, 0, 0.72], [-0.25, 0, 0.8]]),
      qTrack('rShoulder', [0, 0.58, 0.9], [s.rShoulder, [-0.4, 0, -0.72], [-0.25, 0, -0.8]]),
      qTrack('lHip', [0, 0.58, 0.9], [s.lHip, [-0.2, 0, 0.16], [-0.08, 0, 0.18]]),
      qTrack('rHip', [0, 0.58, 0.9], [s.rHip, [-0.12, 0, -0.16], [-0.06, 0, -0.18]]),
      qTrack('lKnee', [0, 0.58, 0.9], [s.lKnee, [0.32, 0, 0], [0.16, 0, 0]]),
      qTrack('rKnee', [0, 0.58, 0.9], [s.rKnee, [0.22, 0, 0], [0.1, 0, 0]]),
    ]),

    recovery: clip('recovery', 0.65, [
      vTrack('pelvis', [0, 0.35, 0.65], [[0, 0.22, -0.32], [0, 0.62, -0.1], [0, s.hipsY, 0]]),
      qTrack('pelvis', [0, 0.35, 0.65], [[-1.4, 0, 0], [-0.5, 0, 0], [0, 0, 0]]),
      qTrack('spine', [0, 0.35, 0.65], [[-0.08, 0, 0], [0.46, 0, 0], s.spine]),
      qTrack('lHip', [0, 0.35, 0.65], [[-0.1, 0, 0.16], [-0.9, 0, 0.16], s.lHip]),
      qTrack('lKnee', [0, 0.35, 0.65], [[0.2, 0, 0], [1.2, 0, 0], s.lKnee]),
      qTrack('rHip', [0, 0.35, 0.65], [[-0.1, 0, -0.16], [-0.75, 0, -0.16], s.rHip]),
      qTrack('rKnee', [0, 0.35, 0.65], [[0.2, 0, 0], [1.1, 0, 0], s.rKnee]),
    ]),

    victory: clip('victory', 1.5, [
      vTrack('pelvis', [0, 0.4, 0.95, 1.5], [[0, s.hipsY, 0], [0, s.hipsY + 0.04, 0], [0, s.hipsY + 0.03, 0], [0, s.hipsY + 0.04, 0]]),
      qTrack('spine', [0, 0.4, 1.5], [s.spine, [-0.14, 0, 0], [-0.1, 0, 0]]),
      qTrack('head', [0, 0.4, 1.5], [s.head, [-0.2, 0, 0], [-0.16, 0, 0]]),
      qTrack('lShoulder', [0, 0.4, 0.95, 1.5], [s.lShoulder, [-2.55, 0.12, 0.48], [-2.35, 0.12, 0.56], [-2.55, 0.12, 0.48]]),
      qTrack('lElbow', [0, 0.4, 1.5], [s.lElbow, [-0.36, 0, 0], [-0.28, 0, 0]]),
      qTrack('rShoulder', [0, 0.4, 0.95, 1.5], [s.rShoulder, [-2.55, -0.12, -0.48], [-2.35, -0.12, -0.56], [-2.55, -0.12, -0.48]]),
      qTrack('rElbow', [0, 0.4, 1.5], [s.rElbow, [-0.36, 0, 0], [-0.28, 0, 0]]),
      qTrack('lHip', [0, 0.4, 1.5], [s.lHip, [-0.14, 0.14, 0.18], [-0.14, 0.14, 0.18]]),
      qTrack('rHip', [0, 0.4, 1.5], [s.rHip, [-0.14, -0.14, -0.18], [-0.14, -0.14, -0.18]]),
    ]),

    defeat: clip('defeat', 1.1, [
      vTrack('pelvis', [0, 0.45, 1.1], [[0, s.hipsY, 0], [0, 0.48, -0.05], [0, 0.36, -0.08]]),
      qTrack('spine', [0, 0.45, 1.1], [s.spine, [0.42, 0, 0], [0.58, 0, 0]]),
      qTrack('head', [0, 0.45, 1.1], [s.head, [0.42, 0, 0], [0.54, 0, 0]]),
      qTrack('lHip', [0, 0.45, 1.1], [s.lHip, [-0.95, 0.1, 0.16], [-1.2, 0.1, 0.18]]),
      qTrack('lKnee', [0, 0.45, 1.1], [s.lKnee, [1.55, 0, 0], [1.9, 0, 0]]),
      qTrack('rHip', [0, 0.45, 1.1], [s.rHip, [-0.95, -0.1, -0.16], [-1.2, -0.1, -0.18]]),
      qTrack('rKnee', [0, 0.45, 1.1], [s.rKnee, [1.55, 0, 0], [1.9, 0, 0]]),
      qTrack('lShoulder', [0, 1.1], [s.lShoulder, [0.1, 0, 0.25]]),
      qTrack('rShoulder', [0, 1.1], [s.rShoulder, [0.1, 0, -0.25]]),
    ]),

    entrance: clip('entrance', 1.35, [
      vTrack('pelvis', [0, 0.45, 0.9, 1.35], [[0, s.hipsY, 0], [0, s.hipsY - 0.06, 0], [0, s.hipsY - 0.03, 0], [0, s.hipsY, 0]]),
      qTrack('spine', [0, 0.45, 0.9, 1.35], [[0.04, 0, 0], [0.18, -0.2, 0], [0.1, 0.15, 0], s.spine]),
      qTrack('head', [0, 0.45, 0.9, 1.35], [[0.14, 0, 0], [-0.12, 0.3, 0], [-0.1, -0.18, 0], s.head]),
      qTrack('lShoulder', [0, 0.45, 0.9, 1.35], [[0.12, 0, 0.18], [-1.05, -0.5, 0.2], [-1.2, 0.1, 0.35], s.lShoulder]),
      qTrack('lElbow', [0, 0.45, 0.9, 1.35], [[-0.2, 0, 0], [-1.5, 0, 0], [-0.8, 0, 0], s.lElbow]),
      qTrack('rShoulder', [0, 0.45, 0.9, 1.35], [[0.12, 0, -0.18], [-1.05, 0.5, -0.2], [-1.2, -0.1, -0.35], s.rShoulder]),
      qTrack('rElbow', [0, 0.45, 0.9, 1.35], [[-0.2, 0, 0], [-1.5, 0, 0], [-0.8, 0, 0], s.rElbow]),
    ]),

    skill: clip('skill', 0.65, staticBase({
      hipsY: s.hipsY - 0.05,
      spine: [-0.16, 0, 0],
      chest: [-0.12, 0, 0],
      lShoulder: [-1.5, 0.18, 0.46],
      lElbow: [-0.4, 0, 0],
      rShoulder: [-1.5, -0.18, -0.46],
      rElbow: [-0.4, 0, 0],
    })),
  };
}

export function createFighterRig(fighter: FighterProfile, options?: { isSoftwareGl?: boolean }): FighterRig {
  const root = new THREE.Group();
  root.name = `fighter_${fighter.id}`;
  const model = new THREE.Group();
  model.name = 'model';
  root.add(model);

  const castShadows = !options?.isSoftwareGl;
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const isChampion = fighter.outfitType === 'colosseum_champion';
  const skinBumpTex = isChampion ? track(createSkinBumpTexture()) : null;

  // Materials calibrated for PBR roughness contrast
  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(fighter.skinTone),
      bumpMap: skinBumpTex,
      bumpScale: isChampion ? 0.009 : 0,
      roughness: isChampion ? 0.72 : 0.62,
      metalness: isChampion ? 0.03 : 0.04,
    }),
  );
  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(fighter.hairColor),
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const topTex = track(createFabricTexture(fighter.primaryColor, fighter.accentColor));
  const topMat = track(
    new THREE.MeshStandardMaterial({
      map: topTex,
      roughness: fighter.outfitType === 'rashguard' ? 0.42 : 0.84,
      metalness: 0.04,
    }),
  );
  const pantsTex = track(createFabricTexture(fighter.secondaryColor));
  const pantsMat = track(
    new THREE.MeshStandardMaterial({
      map: pantsTex,
      roughness: 0.86,
      metalness: 0.03,
    }),
  );
  const flameTopMat = isChampion
    ? track(
        new THREE.MeshStandardMaterial({
          color: 0x1c1d22,
          roughness: 0.88,
          metalness: 0.03,
        }),
      )
    : pantsMat;
  const flamePantTex = isChampion ? track(createFlamePantTexture()) : null;
  const flamePantMat = isChampion
    ? track(
        new THREE.MeshStandardMaterial({
          map: flamePantTex,
          roughness: 0.86,
          metalness: 0.04,
        }),
      )
    : pantsMat;
  const denimPbr = isChampion ? track(createDenimPbrSet()) : null;
  const denimPantMat = isChampion
    ? track(
        new THREE.MeshStandardMaterial({
          map: denimPbr!.map,
          bumpMap: denimPbr!.bumpMap,
          bumpScale: 0.014,
          roughness: 0.92,
          metalness: 0.02,
        }),
      )
    : pantsMat;
  const redArmorMat = isChampion
    ? track(
        new THREE.MeshStandardMaterial({
          color: 0xb8231c,
          roughness: 0.3,
          metalness: 0.46,
        }),
      )
    : null;
  const silverPlateMat = isChampion
    ? track(
        new THREE.MeshStandardMaterial({
          color: 0xd0d6de,
          roughness: 0.18,
          metalness: 0.92,
        }),
      )
    : null;
  const beltFabricMat = isChampion
    ? track(
        new THREE.MeshStandardMaterial({
          color: 0x221d1a,
          roughness: 0.88,
          metalness: 0.05,
        }),
      )
    : null;
  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(fighter.accentColor),
      roughness: 0.36,
      metalness: 0.25,
    }),
  );
  const wrapMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(fighter.wrapColor),
      roughness: 0.82,
      metalness: 0.05,
    }),
  );
  const shoeMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(fighter.shoeColor),
      roughness: 0.52,
      metalness: 0.08,
    }),
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe5b241,
      roughness: 0.24,
      metalness: 0.9,
    }),
  );
  const eyeWhiteMat = track(new THREE.MeshBasicMaterial({ color: 0xf4f0e8 }));
  const pupilMat = track(new THREE.MeshBasicMaterial({ color: 0x161110 }));

  const addMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number] = [0, 0, 0],
    rot: [number, number, number] = [0, 0, 0],
    scale: [number, number, number] = [1, 1, 1],
  ): THREE.Mesh => {
    track(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.scale.set(scale[0], scale[1], scale[2]);
    m.castShadow = castShadows;
    m.receiveShadow = castShadows;
    parent.add(m);
    return m;
  };

  // Contact shadow disc grounded at y=0.015
  const shadowGeo = track(new THREE.PlaneGeometry(1.05, 0.72));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: _sharedShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.75,
    }),
  );
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.015;
  root.add(shadowPlane);

  const sh = fighter.shoulderScale;
  const ts = fighter.torsoScale;
  const ls = fighter.limbScale;

  // Named hierarchical bone pivots (targeted by AnimationMixer tracks)
  const pelvis = new THREE.Group();
  pelvis.name = 'pelvis';
  pelvis.position.set(0, 0.95, 0);
  model.add(pelvis);

  const isBareUpper = fighter.outfitType === 'kushti' || isChampion;
  const upperMat = isBareUpper ? skinMat : topMat;

  // Pelvis / Shorts / Belt block
  if (isChampion) {
    // Asymmetric baggy martial arts waistband split: right (-X) flame dark base, left (+X) denim
    addMesh(pelvis, new THREE.CylinderGeometry(0.186 * ts, 0.175 * ts, 0.22, 12, 1, false, Math.PI, Math.PI), flameTopMat, [0, 0.01, 0]);
    addMesh(pelvis, new THREE.CylinderGeometry(0.186 * ts, 0.175 * ts, 0.22, 12, 1, false, 0, Math.PI), denimPantMat, [0, 0.01, 0]);
    // Thick dark fabric belt with gleaming gold trim bands & hanging knot tails
    addMesh(pelvis, new THREE.CylinderGeometry(0.194 * ts, 0.194 * ts, 0.088, 16), beltFabricMat!, [0, 0.105, 0]);
    addMesh(pelvis, new THREE.CylinderGeometry(0.198 * ts, 0.198 * ts, 0.014, 16), goldMat, [0, 0.145, 0]);
    addMesh(pelvis, new THREE.CylinderGeometry(0.198 * ts, 0.198 * ts, 0.014, 16), goldMat, [0, 0.064, 0]);
    addMesh(pelvis, new THREE.BoxGeometry(0.074, 0.074, 0.056), beltFabricMat!, [0, 0.105, 0.19 * ts]);
    addMesh(pelvis, new THREE.BoxGeometry(0.078, 0.014, 0.06), goldMat, [0, 0.105, 0.192 * ts]);
    addMesh(pelvis, new THREE.BoxGeometry(0.046, 0.28, 0.022), beltFabricMat!, [-0.036, -0.045, 0.188 * ts], [0.1, 0, -0.18]);
    addMesh(pelvis, new THREE.BoxGeometry(0.048, 0.018, 0.025), goldMat, [-0.058, -0.17, 0.205 * ts], [0.1, 0, -0.18]);
    addMesh(pelvis, new THREE.BoxGeometry(0.046, 0.3, 0.022), beltFabricMat!, [0.04, -0.055, 0.188 * ts], [0.12, 0, 0.22]);
    addMesh(pelvis, new THREE.BoxGeometry(0.048, 0.018, 0.025), goldMat, [0.068, -0.19, 0.208 * ts], [0.12, 0, 0.22]);
  } else {
    addMesh(pelvis, new THREE.CylinderGeometry(0.165 * ts, 0.155 * ts, 0.2, 12), pantsMat, [0, 0.02, 0]);
    // Belt / Sash
    const beltMat = fighter.outfitType === 'gi' || fighter.outfitType === 'dobok' ? pantsMat : accentMat;
    addMesh(pelvis, new THREE.CylinderGeometry(0.172 * ts, 0.172 * ts, 0.055, 14), beltMat, [0, 0.1, 0]);
    if (fighter.outfitType === 'gi' || fighter.outfitType === 'dobok' || fighter.outfitType === 'kungfu') {
      // Hanging belt knot tails
      addMesh(pelvis, new THREE.BoxGeometry(0.055, 0.055, 0.055), beltMat, [0, 0.1, 0.175 * ts]);
      addMesh(pelvis, new THREE.BoxGeometry(0.036, 0.22, 0.02), beltMat, [-0.03, -0.02, 0.175 * ts], [0.1, 0, -0.18]);
      addMesh(pelvis, new THREE.BoxGeometry(0.036, 0.24, 0.02), beltMat, [0.035, -0.03, 0.175 * ts], [0.12, 0, 0.22]);
    }
    if (fighter.outfitType === 'kushti') {
      // Traditional langot/akhada sash trim
      addMesh(pelvis, new THREE.CylinderGeometry(0.175 * ts, 0.16 * ts, 0.16, 12), topMat, [0, 0.02, 0]);
    }
  }

  // Spine
  const spine = new THREE.Group();
  spine.name = 'spine';
  spine.position.set(0, 0.12, 0);
  pelvis.add(spine);

  addMesh(spine, new THREE.CylinderGeometry(0.168 * ts, 0.148 * ts, 0.24, 12), upperMat, [0, 0.12, 0], [0, 0, 0], [1.14, 1, 0.8]);

  // Defined 6-pack abs & obliques for shirtless Colosseum Champion
  if (isChampion) {
    for (let row = 0; row < 3; row++) {
      const ay = 0.2 - row * 0.056;
      const aw = 0.068 - row * 0.004;
      addMesh(spine, new THREE.SphereGeometry(0.034, 8, 8), skinMat, [-0.042 * ts, ay, 0.118 * ts], [0, 0, 0], [aw / 0.034 * 0.56, 0.68, 0.42]);
      addMesh(spine, new THREE.SphereGeometry(0.034, 8, 8), skinMat, [0.042 * ts, ay, 0.118 * ts], [0, 0, 0], [aw / 0.034 * 0.56, 0.68, 0.42]);
    }
    // Muscular oblique ridges
    addMesh(spine, new THREE.BoxGeometry(0.055, 0.16, 0.065), skinMat, [-0.145 * ts, 0.12, 0.06], [0, 0.35, -0.16]);
    addMesh(spine, new THREE.BoxGeometry(0.055, 0.16, 0.065), skinMat, [0.145 * ts, 0.12, 0.06], [0, -0.35, 0.16]);
  }

  // Chest
  const chest = new THREE.Group();
  chest.name = 'chest';
  chest.position.set(0, 0.22, 0);
  spine.add(chest);

  // Broad upper torso
  addMesh(chest, new THREE.CylinderGeometry(0.205 * sh, 0.162 * ts, 0.3, 12), upperMat, [0, 0.14, 0], [0, 0, 0], [1.18, 1, 0.78]);
  // Chest muscle/collar detail
  if (isChampion) {
    // Sculpted prominent pectorals & trapezius shoulders
    addMesh(chest, new THREE.SphereGeometry(0.115 * sh, 12, 10), skinMat, [-0.105 * sh, 0.19, 0.1 * ts], [0.08, -0.14, 0], [1.05, 0.72, 0.66]);
    addMesh(chest, new THREE.SphereGeometry(0.115 * sh, 12, 10), skinMat, [0.105 * sh, 0.19, 0.1 * ts], [0.08, 0.14, 0], [1.05, 0.72, 0.66]);
    // Trapezius slope into neck
    addMesh(chest, new THREE.CylinderGeometry(0.082, 0.19 * sh, 0.09, 10), skinMat, [0, 0.305, -0.015], [0, 0, 0], [1.2, 1, 0.65]);
  } else {
    addMesh(chest, new THREE.BoxGeometry(0.16 * sh, 0.09, 0.06), upperMat, [-0.09 * sh, 0.2, 0.115 * ts], [0.1, -0.1, 0]);
    addMesh(chest, new THREE.BoxGeometry(0.16 * sh, 0.09, 0.06), upperMat, [0.09 * sh, 0.2, 0.115 * ts], [0.1, 0.1, 0]);
  }

  if (fighter.outfitType === 'tank_jogger' || fighter.outfitType === 'singlet_jogger') {
    // Exposed upper shoulder skin straps look
    addMesh(chest, new THREE.SphereGeometry(0.088 * sh, 10, 8), skinMat, [-0.215 * sh, 0.255, 0]);
    addMesh(chest, new THREE.SphereGeometry(0.088 * sh, 10, 8), skinMat, [0.215 * sh, 0.255, 0]);
    addMesh(chest, new THREE.BoxGeometry(0.13, 0.05, 0.02), accentMat, [0, 0.19, 0.145 * ts]);
  } else if (fighter.outfitType === 'gi' || fighter.outfitType === 'dobok') {
    // V-neck crossover lapel
    addMesh(chest, new THREE.BoxGeometry(0.055, 0.28, 0.03), accentMat, [-0.055, 0.16, 0.142 * ts], [0, 0, -0.35]);
    addMesh(chest, new THREE.BoxGeometry(0.055, 0.28, 0.03), accentMat, [0.055, 0.16, 0.142 * ts], [0, 0, 0.35]);
  } else if (fighter.outfitType === 'kungfu') {
    // Mandarin collar frogs
    addMesh(chest, new THREE.CylinderGeometry(0.085, 0.095, 0.06, 12), topMat, [0, 0.3, 0]);
    addMesh(chest, new THREE.BoxGeometry(0.09, 0.016, 0.02), goldMat, [0, 0.24, 0.145 * ts]);
    addMesh(chest, new THREE.BoxGeometry(0.09, 0.016, 0.02), goldMat, [0, 0.17, 0.145 * ts]);
  } else if (fighter.hasNecklace || fighter.outfitType === 'kushti') {
    addMesh(chest, new THREE.TorusGeometry(0.11, 0.014, 8, 18), goldMat, [0, 0.26, 0.02], [1.15, 0, 0]);
  }

  // Head pivot
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.34, 0.01);
  chest.add(head);

  // Neck
  addMesh(head, new THREE.CylinderGeometry(0.062, 0.072, 0.12, 10), skinMat, [0, 0.02, -0.01]);
  // Cranium + Jaw
  addMesh(head, new THREE.SphereGeometry(0.128, 14, 12), skinMat, [0, 0.17, 0], [0, 0, 0], [0.92, 1.08, 0.98]);
  addMesh(head, new THREE.BoxGeometry(0.135, 0.08, 0.11), skinMat, [0, 0.1, 0.025], [0.1, 0, 0]);
  // Nose
  addMesh(head, new THREE.BoxGeometry(0.028, 0.056, 0.044), skinMat, [0, 0.155, 0.125], [-0.2, 0, 0]);
  // Ears
  addMesh(head, new THREE.SphereGeometry(0.026, 6, 6), skinMat, [-0.118, 0.16, -0.01], [0, 0, 0], [0.55, 1.2, 0.8]);
  addMesh(head, new THREE.SphereGeometry(0.026, 6, 6), skinMat, [0.118, 0.16, -0.01], [0, 0, 0], [0.55, 1.2, 0.8]);
  // Eyes & Brows
  addMesh(head, new THREE.BoxGeometry(0.044, 0.013, 0.015), hairMat, [-0.044, 0.194, 0.11], [0, 0, -0.14]);
  addMesh(head, new THREE.BoxGeometry(0.044, 0.013, 0.015), hairMat, [0.044, 0.194, 0.11], [0, 0, 0.14]);
  addMesh(head, new THREE.SphereGeometry(0.016, 6, 6), eyeWhiteMat, [-0.042, 0.176, 0.112]);
  addMesh(head, new THREE.SphereGeometry(0.016, 6, 6), eyeWhiteMat, [0.042, 0.176, 0.112]);
  addMesh(head, new THREE.SphereGeometry(0.008, 6, 6), pupilMat, [-0.042, 0.176, 0.125]);
  addMesh(head, new THREE.SphereGeometry(0.008, 6, 6), pupilMat, [0.042, 0.176, 0.125]);

  // Facial hair
  if (fighter.facialHair === 'full_beard') {
    addMesh(head, new THREE.BoxGeometry(0.155, 0.085, 0.085), hairMat, [0, 0.082, 0.068]);
    addMesh(head, new THREE.BoxGeometry(0.12, 0.025, 0.04), hairMat, [0, 0.118, 0.115]);
  } else if (fighter.facialHair === 'mustache') {
    addMesh(head, new THREE.BoxGeometry(0.095, 0.026, 0.036), hairMat, [0, 0.12, 0.116]);
    addMesh(head, new THREE.BoxGeometry(0.03, 0.045, 0.024), hairMat, [-0.052, 0.105, 0.106], [0, 0, -0.4]);
    addMesh(head, new THREE.BoxGeometry(0.03, 0.045, 0.024), hairMat, [0.052, 0.105, 0.106], [0, 0, 0.4]);
  } else if (fighter.facialHair === 'goatee') {
    addMesh(head, new THREE.ConeGeometry(0.036, 0.075, 8), hairMat, [0, 0.065, 0.095], [Math.PI, 0, 0]);
  }

  // Unique hairstyles
  if (fighter.hairStyle === 'spiky') {
    addMesh(head, new THREE.SphereGeometry(0.124, 10, 8), hairMat, [0, 0.225, -0.015], [0, 0, 0], [0.95, 0.72, 1.02]);
    for (let i = -2; i <= 2; i++) {
      addMesh(head, new THREE.ConeGeometry(0.034, 0.08, 6), hairMat, [i * 0.034, 0.305, 0.02 - Math.abs(i) * 0.02], [0.22, 0, -i * 0.18]);
    }
  } else if (fighter.hairStyle === 'topknot') {
    addMesh(head, new THREE.SphereGeometry(0.122, 10, 8), hairMat, [0, 0.22, -0.012], [0, 0, 0], [0.96, 0.7, 1.02]);
    addMesh(head, new THREE.SphereGeometry(0.048, 8, 8), hairMat, [0, 0.315, -0.045]);
  } else if (fighter.hairStyle === 'ponytail') {
    addMesh(head, new THREE.SphereGeometry(0.124, 10, 8), hairMat, [0, 0.22, -0.014], [0, 0, 0], [0.95, 0.72, 1.02]);
    addMesh(head, new THREE.CylinderGeometry(0.032, 0.014, 0.28, 8), hairMat, [0, 0.14, -0.17], [0.45, 0, 0]);
  } else if (fighter.hairStyle === 'undercut') {
    addMesh(head, new THREE.BoxGeometry(0.16, 0.085, 0.21), hairMat, [0.01, 0.258, 0.01], [-0.15, 0, -0.08]);
  } else if (fighter.hairStyle === 'thick_swept') {
    addMesh(head, new THREE.SphereGeometry(0.132, 12, 10), hairMat, [0, 0.23, -0.02], [0, 0, 0], [1.02, 0.78, 1.08]);
  } else if (fighter.hairStyle === 'buzz') {
    addMesh(head, new THREE.SphereGeometry(0.12, 10, 8), hairMat, [0, 0.215, -0.01], [0, 0, 0], [0.95, 0.7, 1.0]);
  } else {
    addMesh(head, new THREE.SphereGeometry(0.124, 10, 8), hairMat, [0, 0.222, -0.014], [0, 0, 0], [0.96, 0.74, 1.02]);
  }

  // Headband / Bandanna
  if (fighter.hasHeadband || fighter.hasBandanna) {
    addMesh(head, new THREE.CylinderGeometry(0.128, 0.128, 0.038, 14), accentMat, [0, 0.224, 0], [0, 0, 0], [0.96, 1, 1.02]);
    // Flutter tail at back of head
    addMesh(head, new THREE.BoxGeometry(0.028, 0.16, 0.014), accentMat, [0.02, 0.18, -0.16], [0.55, 0, 0.25]);
  }

  // Helper to build arms
  const buildArm = (side: 'l' | 'r') => {
    const sign = side === 'l' ? -1 : 1;
    const shoulder = new THREE.Group();
    shoulder.name = `${side}Shoulder`;
    shoulder.position.set(sign * 0.255 * sh, 0.245, 0);
    chest.add(shoulder);

    const hasSleeve =
      !isChampion &&
      fighter.outfitType !== 'tank_jogger' &&
      fighter.outfitType !== 'singlet_jogger' &&
      fighter.outfitType !== 'muaythai' &&
      fighter.outfitType !== 'kushti' &&
      fighter.outfitType !== 'jersey_track';
    const armTopMat = hasSleeve ? topMat : skinMat;
    addMesh(shoulder, new THREE.SphereGeometry((isChampion ? 0.092 : 0.072) * ls, 12, 10), armTopMat, [0, 0, 0]);
    addMesh(shoulder, new THREE.CylinderGeometry((isChampion ? 0.074 : 0.062) * ls, (isChampion ? 0.06 : 0.052) * ls, 0.27, 10), armTopMat, [0, -0.135, 0]);
    if (isChampion) {
      // Defined bicep peak
      addMesh(shoulder, new THREE.SphereGeometry(0.056 * ls, 8, 8), skinMat, [0, -0.14, 0.032], [0, 0, 0], [0.88, 1.35, 0.85]);
    }

    const elbow = new THREE.Group();
    elbow.name = `${side}Elbow`;
    elbow.position.set(0, -0.27, 0);
    shoulder.add(elbow);

    const forearmMat = fighter.outfitType === 'gi' || fighter.outfitType === 'dobok' || fighter.outfitType === 'kungfu' ? topMat : skinMat;
    addMesh(elbow, new THREE.SphereGeometry((isChampion ? 0.058 : 0.05) * ls, 8, 8), forearmMat, [0, 0, 0]);
    addMesh(elbow, new THREE.CylinderGeometry((isChampion ? 0.058 : 0.05) * ls, (isChampion ? 0.048 : 0.04) * ls, 0.25, 10), forearmMat, [0, -0.125, 0]);

    if (isChampion && redArmorMat && silverPlateMat) {
      // Red armored gauntlet cuff & forearm guard
      addMesh(elbow, new THREE.CylinderGeometry(0.072 * ls, 0.058 * ls, 0.2, 12), redArmorMat, [0, -0.18, 0]);
      // Forearm silver plating shield
      addMesh(elbow, new THREE.BoxGeometry(0.068 * ls, 0.165, 0.028), silverPlateMat, [sign * 0.052 * ls, -0.175, 0.015], [0, sign * 0.25, 0]);
      // Forearm armor ridges
      addMesh(elbow, new THREE.TorusGeometry(0.068 * ls, 0.008, 6, 14), silverPlateMat, [0, -0.09, 0], [Math.PI / 2, 0, 0]);
      addMesh(elbow, new THREE.TorusGeometry(0.062 * ls, 0.007, 6, 14), silverPlateMat, [0, -0.23, 0], [Math.PI / 2, 0, 0]);
      // Red armored armored fist
      addMesh(elbow, new THREE.BoxGeometry(0.115 * ls, 0.115 * ls, 0.12 * ls), redArmorMat, [0, -0.305, 0.01]);
      // Silver knuckle plate
      addMesh(elbow, new THREE.BoxGeometry(0.118 * ls, 0.04, 0.032), silverPlateMat, [0, -0.3, 0.068 * ls]);
      // 4 sharp silver knuckle spikes
      for (let k = -1.5; k <= 1.5; k += 1) {
        addMesh(
          elbow,
          new THREE.ConeGeometry(0.014 * ls, 0.058 * ls, 6),
          silverPlateMat,
          [k * 0.028 * ls, -0.3, 0.098 * ls],
          [Math.PI / 2, 0, 0],
        );
      }
    } else {
      // Hand wraps / fist
      addMesh(elbow, new THREE.CylinderGeometry(0.048 * ls, 0.046 * ls, 0.11, 10), wrapMat, [0, -0.215, 0]);
      const fistRadius = fighter.stanceStyle === 'boxing' ? 0.068 * ls : 0.056 * ls;
      addMesh(elbow, new THREE.SphereGeometry(fistRadius, 10, 8), fighter.stanceStyle === 'boxing' ? accentMat : wrapMat, [0, -0.295, 0.01], [0, 0, 0], [0.95, 1.05, 1.1]);
    }
  };
  buildArm('l');
  buildArm('r');

  // Helper to build legs
  const buildLeg = (side: 'l' | 'r') => {
    const sign = side === 'l' ? -1 : 1;
    const hip = new THREE.Group();
    hip.name = `${side}Hip`;
    hip.position.set(sign * 0.11 * ts, -0.04, 0);
    pelvis.add(hip);

    // For colosseum_champion: local -X ('l' slot, character's RIGHT leg facing viewer) = vibrant red/yellow flame pant rising from hem;
    // local +X ('r' slot, character's LEFT leg) = textured dark grey denim pant.
    const championLegMat = side === 'l' ? flamePantMat : denimPantMat;
    const championUpperMat = side === 'l' ? flameTopMat : denimPantMat;
    const legMat = isChampion
      ? championLegMat
      : fighter.outfitType === 'muaythai' || fighter.outfitType === 'kushti'
        ? skinMat
        : pantsMat;
    const upperLegMat = isChampion
      ? championUpperMat
      : fighter.outfitType === 'muaythai' || fighter.outfitType === 'rashguard'
        ? pantsMat
        : legMat;

    if (isChampion) {
      // Baggy martial arts trouser thigh
      addMesh(hip, new THREE.CylinderGeometry(0.118 * ls, 0.128 * ls, 0.42, 12), upperLegMat, [0, -0.21, 0]);
    } else {
      addMesh(hip, new THREE.CylinderGeometry(0.088 * ls, 0.072 * ls, 0.42, 10), upperLegMat, [0, -0.21, 0]);
    }
    // Side stripe accent on track pants / joggers
    if (fighter.outfitType === 'tank_jogger' || fighter.outfitType === 'jersey_track' || fighter.outfitType === 'street_tee') {
      addMesh(hip, new THREE.BoxGeometry(0.016, 0.38, 0.03), accentMat, [sign * 0.08 * ls, -0.21, 0]);
    }

    const knee = new THREE.Group();
    knee.name = `${side}Knee`;
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    if (isChampion) {
      // Full baggy martial arts trouser shin (flame pattern rises vividly from hem on right leg!)
      addMesh(knee, new THREE.SphereGeometry(0.112 * ls, 10, 8), upperLegMat, [0, 0, 0]);
      addMesh(knee, new THREE.CylinderGeometry(0.124 * ls, 0.104 * ls, 0.39, 12), legMat, [0, -0.195, 0]);
      // Gathered elastic ankle cuff
      addMesh(knee, new THREE.CylinderGeometry(0.074 * ls, 0.068 * ls, 0.055, 10), beltFabricMat!, [0, -0.375, 0]);
      // Red protective foot guard & ankle wrap
      addMesh(knee, new THREE.CylinderGeometry(0.076 * ls, 0.07 * ls, 0.075, 10), redArmorMat!, [0, -0.395, 0]);
      addMesh(knee, new THREE.BoxGeometry(0.128 * ls, 0.095, 0.255), redArmorMat!, [0, -0.438, 0.065]);
      // Protective instep strap + dark rubber combat sole
      addMesh(knee, new THREE.BoxGeometry(0.132 * ls, 0.025, 0.11), silverPlateMat!, [0, -0.405, 0.09]);
      addMesh(knee, new THREE.BoxGeometry(0.13 * ls, 0.024, 0.265), beltFabricMat!, [0, -0.474, 0.065]);
    } else {
      addMesh(knee, new THREE.SphereGeometry(0.065 * ls, 8, 8), legMat, [0, 0, 0]);
      addMesh(knee, new THREE.CylinderGeometry(0.066 * ls, 0.052 * ls, 0.41, 10), legMat, [0, -0.205, 0]);
      if (fighter.outfitType === 'muaythai') {
        // Shin wrap accent
        addMesh(knee, new THREE.CylinderGeometry(0.056 * ls, 0.05 * ls, 0.12, 8), wrapMat, [0, -0.32, 0]);
      }

      // Sports shoe / bare martial foot
      const isBarefoot = fighter.outfitType === 'gi' || fighter.outfitType === 'dobok' || fighter.outfitType === 'muaythai' || fighter.outfitType === 'kushti';
      const footMat = isBarefoot ? skinMat : shoeMat;
      addMesh(knee, new THREE.BoxGeometry(0.115 * ls, 0.085, 0.25), footMat, [0, -0.435, 0.06]);
      if (!isBarefoot) {
        // Clean sneaker sole
        addMesh(knee, new THREE.BoxGeometry(0.122 * ls, 0.025, 0.262), accentMat, [0, -0.468, 0.06]);
      }
    }
  };
  buildLeg('l');
  buildLeg('r');

  // Scale full figure proportionally to fighter profile
  model.scale.setScalar(fighter.heightScale);

  // Chest hit anchor for sparks / VFX
  const hitPoint = new THREE.Object3D();
  hitPoint.position.set(0, 1.25 * fighter.heightScale, 0.12);
  root.add(hitPoint);

  // Status overlays attached directly to fighter rig (Rage aura, Iron Shield dome, Freeze crystal)
  const auraGeo = track(new THREE.CylinderGeometry(0.62, 0.48, 1.9, 16, 1, true));
  const auraMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  auraMesh.position.y = 0.96;
  auraMesh.visible = false;
  root.add(auraMesh);

  const shieldGeo = track(new THREE.IcosahedronGeometry(0.86, 1));
  const shieldMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xd8b25a,
      wireframe: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
  shieldMesh.position.y = 1.05;
  shieldMesh.visible = false;
  root.add(shieldMesh);

  const freezeGeo = track(new THREE.OctahedronGeometry(0.92, 0));
  const freezeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.15,
      metalness: 0.1,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );
  const freezeMesh = new THREE.Mesh(freezeGeo, freezeMat);
  freezeMesh.position.y = 1.0;
  freezeMesh.scale.set(0.85, 1.35, 0.85);
  freezeMesh.visible = false;
  root.add(freezeMesh);

  // Build AnimationMixer + clips
  const mixer = new THREE.AnimationMixer(model);
  const clips = buildAnimationClips(fighter.stanceStyle);
  const actions = {} as Record<AnimState, THREE.AnimationAction>;
  const onceStates: AnimState[] = [
    'punch',
    'heavyPunch',
    'kick',
    'heavyKick',
    'dodge',
    'jump',
    'hit',
    'knockback',
    'knockdown',
    'recovery',
    'defeat',
    'pose',
    'entrance',
    'skill',
  ];

  (Object.keys(clips) as AnimState[]).forEach((state) => {
    const action = mixer.clipAction(clips[state]);
    if (onceStates.includes(state)) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = state === 'knockdown' || state === 'defeat';
    } else {
      action.setLoop(THREE.LoopRepeat, Infinity);
    }
    actions[state] = action;
  });

  let currentState: AnimState = 'idle';
  actions.idle.play();

  const rig: FighterRig = {
    root,
    model,
    mixer,
    actions,
    currentState,
    hitPoint,
    auraMesh,
    shieldMesh,
    freezeMesh,
    play(state: AnimState, fadeSec = 0.08) {
      if (state === rig.currentState && !onceStates.includes(state)) return;
      const prev = actions[rig.currentState];
      const next = actions[state];
      if (!next) return;
      next.reset();
      next.setEffectiveWeight(1);
      next.fadeIn(fadeSec);
      next.play();
      if (prev && prev !== next) {
        prev.fadeOut(fadeSec);
      }
      rig.currentState = state;
      currentState = state;
    },
    dispose() {
      mixer.stopAllAction();
      disposables.forEach((d) => d.dispose());
    },
  };

  return rig;
}
