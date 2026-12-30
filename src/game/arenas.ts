import * as THREE from 'three';
import { ARENAS } from './data';
import {
  createBuildingWindowTexture,
  createFloorTexture,
  createSandPbrSet,
  createSkyTexture,
  createTravertinePbrSet,
} from './textures';
import type { ArenaDefinition, ArenaId } from './types';

export interface ArenaBuild {
  group: THREE.Group;
  particles: THREE.Points;
  particleType: 'rise' | 'rain' | 'drift';
  particleBounds: { width: number; height: number; depth: number };
  update: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

export function getArenaById(id: ArenaId): ArenaDefinition {
  return ARENAS.find((a) => a.id === id) ?? ARENAS[0];
}

export function buildArenaEnvironment(
  arena: ArenaDefinition,
  options?: { isLoadingHero?: boolean; maxAnisotropy?: number; isSoftwareGl?: boolean },
): ArenaBuild {
  const group = new THREE.Group();
  group.name = `arena_${arena.id}`;
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  const shadows = !options?.isSoftwareGl;
  const maxAniso = options?.maxAnisotropy ?? 4;

  // Sky dome backdrop
  const skyTex = track(createSkyTexture(arena.skyTop, arena.skyMid, arena.skyHorizon));
  const skyGeo = track(new THREE.SphereGeometry(90, 24, 16));
  const skyMat = track(
    new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
    }),
  );
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);

  // Sun / Moon disc on horizon
  if (
    arena.id === 'colosseum' ||
    arena.id === 'rooftop_sunset' ||
    arena.id === 'village_akhada' ||
    arena.id === 'mountain_temple'
  ) {
    const isColosseum = arena.id === 'colosseum';
    const sunColor = isColosseum ? 0xfff6dc : arena.id === 'mountain_temple' ? 0xfff3d6 : 0xffbe63;
    const sunGeo = track(new THREE.CircleGeometry(isColosseum ? 4.4 : 6.5, 28));
    const sunMat = track(new THREE.MeshBasicMaterial({ color: sunColor, fog: false }));
    const sun = new THREE.Mesh(sunGeo, sunMat);
    sun.position.set(isColosseum ? -18 : 0, isColosseum ? 24 : arena.id === 'mountain_temple' ? 14 : 9, isColosseum ? -44 : -46);
    group.add(sun);

    const haloGeo = track(new THREE.RingGeometry(isColosseum ? 4.4 : 6.5, isColosseum ? 9.5 : 11.5, 28));
    const haloMat = track(
      new THREE.MeshBasicMaterial({
        color: sunColor,
        transparent: true,
        opacity: isColosseum ? 0.22 : 0.24,
        fog: false,
      }),
    );
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.set(sun.position.x, sun.position.y, sun.position.z - 0.2);
    group.add(halo);
  }

  // Floor texture type per arena (Colosseum uses full procedural PBR sand albedo + bump + roughness)
  let floorMat: THREE.MeshStandardMaterial;
  if (arena.id === 'colosseum') {
    const sandPbr = track(createSandPbrSet(maxAniso));
    floorMat = track(
      new THREE.MeshStandardMaterial({
        map: sandPbr.map,
        bumpMap: sandPbr.bumpMap,
        bumpScale: 0.036,
        roughnessMap: sandPbr.roughnessMap,
        roughness: 0.96,
        metalness: 0.02,
      }),
    );
  } else {
    const floorPattern =
      arena.id === 'rooftop_sunset' || arena.id === 'rainy_rooftop'
        ? 'tiles'
        : arena.id === 'mountain_temple' || arena.id === 'martial_courtyard'
          ? 'stone'
          : arena.id === 'royal_palace'
            ? 'marble'
            : arena.id === 'village_akhada'
              ? 'clay'
              : arena.id === 'indian_street_night'
                ? 'asphalt'
                : 'concrete';

    const floorTex = track(createFloorTexture(arena.floorPrimary, arena.floorSecondary, floorPattern, maxAniso));
    floorMat = track(
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: arena.id === 'rainy_rooftop' || arena.id === 'indian_street_night' ? 0.28 : arena.id === 'royal_palace' ? 0.34 : 0.85,
        metalness: arena.id === 'rainy_rooftop' ? 0.22 : 0.05,
      }),
    );
  }
  const floorGeo = track(new THREE.PlaneGeometry(58, 48));
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = shadows;
  group.add(floor);

  // Subtle combat lane edge line (offset +0.02 to prevent Z-fighting)
  const laneGeo = track(new THREE.RingGeometry(4.2, 4.35, 48));
  const laneMat = track(
    new THREE.MeshBasicMaterial({
      color: arena.id === 'underground_club' ? 0xe84a4a : 0xd9a841,
      transparent: true,
      opacity: 0.28,
    }),
  );
  const laneRing = new THREE.Mesh(laneGeo, laneMat);
  laneRing.rotation.x = -Math.PI / 2;
  laneRing.position.set(0, 0.02, 0);
  group.add(laneRing);

  const addBox = (
    w: number,
    h: number,
    d: number,
    color: number | string,
    x: number,
    y: number,
    z: number,
    roughness = 0.85,
    metalness = 0.08,
    cast = false,
  ) => {
    const geo = track(new THREE.BoxGeometry(w, h, d));
    const mat = track(new THREE.MeshStandardMaterial({ color, roughness, metalness }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast && shadows;
    mesh.receiveShadow = shadows;
    group.add(mesh);
    return mesh;
  };

  const addEmissiveLamp = (x: number, y: number, z: number, color: number, radius = 0.16) => {
    const geo = track(new THREE.SphereGeometry(radius, 8, 8));
    const mat = track(new THREE.MeshBasicMaterial({ color }));
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };

  const buildSkyline = (buildingTex: THREE.CanvasTexture, baseZ: number, tint = 0x20283d) => {
    const mat = track(
      new THREE.MeshStandardMaterial({
        map: buildingTex,
        color: tint,
        roughness: 0.9,
        metalness: 0.1,
      }),
    );
    const count = 18;
    for (let i = 0; i < count; i++) {
      const w = 2.6 + ((i * 1.7) % 3.2);
      const h = 6 + ((i * 4.3) % 15);
      const x = -28 + i * 3.4;
      const z = baseZ - (i % 3) * 4.8;
      const geo = track(new THREE.BoxGeometry(w, h, 3.2));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, h / 2 - 4, z);
      group.add(mesh);

      // Indian rooftop dome accents on selected skyline towers
      if (i % 4 === 1) {
        const domeGeo = track(new THREE.SphereGeometry(w * 0.44, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5));
        const dome = new THREE.Mesh(domeGeo, mat);
        dome.position.set(x, h - 4, z);
        group.add(dome);
      }
      if (i % 5 === 2) {
        addEmissiveLamp(x, h - 3.6, z, 0xff5a4f, 0.14);
      }
    }
  };

  const animatedFlickers: { mesh: THREE.Object3D; baseY: number; phase: number }[] = [];
  const animatedBanners: { mesh: THREE.Object3D; phase: number }[] = [];
  const animatedShafts: { mat: THREE.MeshBasicMaterial; baseOpacity: number; phase: number }[] = [];
  let flashLight: THREE.DirectionalLight | null = null;

  // ========== UNIQUE ARCHITECTURE PER ARENA ==========
  if (arena.id === 'colosseum') {
    const travertinePbr = track(createTravertinePbrSet(maxAniso));
    const stoneMat = track(
      new THREE.MeshStandardMaterial({
        map: travertinePbr.map,
        bumpMap: travertinePbr.bumpMap,
        bumpScale: 0.03,
        roughnessMap: travertinePbr.roughnessMap,
        roughness: 0.88,
        metalness: 0.04,
      }),
    );
    const darkArchMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x3b2e23,
        roughness: 0.96,
        metalness: 0.02,
      }),
    );
    const bronzeMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xb08238,
        roughness: 0.28,
        metalness: 0.88,
      }),
    );
    const bannerMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x9b1f1a,
        roughness: 0.82,
        metalness: 0.05,
        side: THREE.DoubleSide,
      }),
    );
    const goldTrimMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd9a841,
        roughness: 0.28,
        metalness: 0.85,
      }),
    );

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    // Inner arena podium wall
    const podiumWall = new THREE.Mesh(
      track(new THREE.CylinderGeometry(13.2, 13.5, 2.2, 48, 1, true)),
      stoneMat,
    );
    podiumWall.position.y = 1.1;
    podiumWall.material.side = THREE.DoubleSide;
    podiumWall.receiveShadow = shadows;
    group.add(podiumWall);

    // Tiered stone spectator steps (3 rising concentric rings)
    for (let t = 0; t < 3; t++) {
      const rIn = 13.5 + t * 2.15;
      const rOut = rIn + 2.18;
      const ringGeo = track(new THREE.CylinderGeometry(rOut, rIn, 0.45, 48));
      const ring = new THREE.Mesh(ringGeo, stoneMat);
      ring.position.y = 2.25 + t * 1.15;
      ring.receiveShadow = shadows;
      group.add(ring);
    }

    // Back Colosseum grand arcade wall (two stories of instanced piers & dark recessed arches)
    const archCount = 34;
    const wallR = 20.4;
    const pierGeo = track(new THREE.BoxGeometry(1.15, 11.4, 1.8));
    const pierInst = new THREE.InstancedMesh(pierGeo, stoneMat, archCount);
    pierInst.castShadow = shadows;
    pierInst.receiveShadow = shadows;

    const archRecessGeo = track(new THREE.BoxGeometry(2.85, 8.6, 0.65));
    const archRecessInst = new THREE.InstancedMesh(archRecessGeo, darkArchMat, archCount);

    const archCapGeo = track(new THREE.BoxGeometry(4.1, 1.15, 2.1));
    const archCapInst = new THREE.InstancedMesh(archCapGeo, stoneMat, archCount);

    for (let i = 0; i < archCount; i++) {
      const a = (i / archCount) * Math.PI * 2;
      const px = Math.cos(a) * wallR;
      const pz = Math.sin(a) * wallR;

      dummy.position.set(px, 6.2, pz);
      dummy.rotation.set(0, -a + Math.PI / 2, 0);
      dummy.scale.set(1, 0.96 + (i % 3) * 0.04, 1);
      dummy.updateMatrix();
      pierInst.setMatrixAt(i, dummy.matrix);

      // Stone color variation for ancient weathered travertine
      color.setHSL(0.085, 0.24, 0.72 + ((i * 17) % 10) * 0.015);
      pierInst.setColorAt(i, color);

      const midA = ((i + 0.5) / archCount) * Math.PI * 2;
      dummy.position.set(Math.cos(midA) * (wallR + 0.35), 5.6, Math.sin(midA) * (wallR + 0.35));
      dummy.rotation.set(0, -midA + Math.PI / 2, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      archRecessInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(Math.cos(midA) * wallR, 11.4, Math.sin(midA) * wallR);
      dummy.rotation.set(0, -midA + Math.PI / 2, 0);
      dummy.updateMatrix();
      archCapInst.setMatrixAt(i, dummy.matrix);
    }
    pierInst.instanceMatrix.needsUpdate = true;
    if (pierInst.instanceColor) pierInst.instanceColor.needsUpdate = true;
    pierInst.computeBoundingSphere();
    archRecessInst.instanceMatrix.needsUpdate = true;
    archRecessInst.computeBoundingSphere();
    archCapInst.instanceMatrix.needsUpdate = true;
    archCapInst.computeBoundingSphere();
    group.add(pierInst, archRecessInst, archCapInst);

    // Distant stone cornice & upper parapet band
    const upperWall = new THREE.Mesh(
      track(new THREE.CylinderGeometry(20.9, 20.6, 3.2, 48, 1, true)),
      stoneMat,
    );
    upperWall.position.y = 13.4;
    upperWall.material.side = THREE.DoubleSide;
    group.add(upperWall);

    // Blurred instanced crowd of spectators seated along all 3 tiered rings
    const crowdCount = 420;
    const crowdGeo = track(new THREE.CapsuleGeometry(0.24, 0.52, 4, 6));
    const crowdMat = track(new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0.0 }));
    const crowdInst = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdCount);
    const crowdPalette = [0xb9a892, 0x8f6b53, 0x7c3b2e, 0xd4c3aa, 0x5c5552, 0x9b7e4f, 0x4b586e];

    for (let i = 0; i < crowdCount; i++) {
      const tier = i % 3;
      const ringR = 14.2 + tier * 2.18 + ((i * 37) % 10) * 0.08;
      // Distribute primarily in visible arc (-170° to +170° around arena)
      const angle = (i / crowdCount) * Math.PI * 2 + tier * 0.08;
      const y = 2.88 + tier * 1.15 + ((i * 13) % 5) * 0.03;
      dummy.position.set(Math.cos(angle) * ringR, y, Math.sin(angle) * ringR);
      dummy.rotation.set(0, -angle, 0);
      const sc = 0.86 + ((i * 19) % 10) * 0.03;
      dummy.scale.set(sc, sc * (0.9 + ((i * 7) % 5) * 0.05), sc);
      dummy.updateMatrix();
      crowdInst.setMatrixAt(i, dummy.matrix);
      color.setHex(crowdPalette[i % crowdPalette.length]);
      color.offsetHSL(0, 0, ((i * 11) % 7 - 3) * 0.02);
      crowdInst.setColorAt(i, color);
    }
    crowdInst.instanceMatrix.needsUpdate = true;
    if (crowdInst.instanceColor) crowdInst.instanceColor.needsUpdate = true;
    crowdInst.computeBoundingSphere();
    group.add(crowdInst);

    // Tall perimeter stone pillars topped with sculpted bronze eagle statues & hanging long red banners
    const pillarCount = 10;
    const pillarR = 12.6;
    const pillarPositions: THREE.Vector3[] = [];
    for (let i = 0; i < pillarCount; i++) {
      const a = Math.PI * 0.14 + (i / (pillarCount - 1)) * (Math.PI * 0.72) + Math.PI;
      const px = Math.cos(a) * pillarR;
      const pz = Math.sin(a) * pillarR;
      pillarPositions.push(new THREE.Vector3(px, 0, pz));

      // Tall stone column
      const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.56, 5.4, 12)), stoneMat);
      col.position.set(px, 2.7, pz);
      col.castShadow = shadows;
      col.receiveShadow = shadows;
      group.add(col);

      // Base & capital
      const base = new THREE.Mesh(track(new THREE.BoxGeometry(1.38, 0.52, 1.38)), stoneMat);
      base.position.set(px, 0.26, pz);
      group.add(base);
      const cap = new THREE.Mesh(track(new THREE.BoxGeometry(1.34, 0.42, 1.34)), stoneMat);
      cap.position.set(px, 5.55, pz);
      group.add(cap);

      // Bronze Eagle Statue on top of each pillar
      const eagle = new THREE.Group();
      eagle.position.set(px, 5.95, pz);
      eagle.lookAt(0, 5.95, 0);
      const plinth = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.42, 0.22, 8)), bronzeMat);
      eagle.add(plinth);
      const eBody = new THREE.Mesh(track(new THREE.SphereGeometry(0.26, 8, 8)), bronzeMat);
      eBody.scale.set(0.85, 1.25, 0.9);
      eBody.position.y = 0.44;
      eagle.add(eBody);
      const eHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.14, 8, 8)), bronzeMat);
      eHead.position.set(0, 0.78, 0.14);
      eagle.add(eHead);
      const eBeak = new THREE.Mesh(track(new THREE.ConeGeometry(0.055, 0.16, 6)), goldTrimMat);
      eBeak.rotation.x = Math.PI / 2;
      eBeak.position.set(0, 0.76, 0.3);
      eagle.add(eBeak);
      // Outstretched eagle wings
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(track(new THREE.BoxGeometry(0.88, 0.26, 0.08)), bronzeMat);
        wing.position.set(side * 0.46, 0.62, -0.05);
        wing.rotation.z = side * 0.42;
        wing.rotation.y = side * -0.18;
        eagle.add(wing);
      }
      group.add(eagle);

      // Long red Roman banner hanging down the front face of each pillar
      const bannerPivot = new THREE.Group();
      bannerPivot.position.set(px * 0.945, 4.95, pz * 0.945);
      bannerPivot.lookAt(0, 4.95, 0);
      const banner = new THREE.Mesh(track(new THREE.PlaneGeometry(0.82, 3.35)), bannerMat);
      banner.position.y = -1.68;
      bannerPivot.add(banner);
      const trimTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.09, 0.06)), goldTrimMat);
      bannerPivot.add(trimTop);
      const trimBot = new THREE.Mesh(track(new THREE.BoxGeometry(0.84, 0.1, 0.04)), goldTrimMat);
      trimBot.position.y = -3.32;
      bannerPivot.add(trimBot);
      group.add(bannerPivot);
      animatedBanners.push({ mesh: bannerPivot, phase: i * 0.9 });
    }

    // Scattered instanced dry sand stones & pebbles around arena edge
    const pebbleCount = 120;
    const pebbleGeo = track(new THREE.DodecahedronGeometry(0.14, 0));
    const pebbleMat = track(new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0.0 }));
    const pebbleInst = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
    for (let i = 0; i < pebbleCount; i++) {
      const a = (i / pebbleCount) * Math.PI * 2 + (i % 7) * 0.19;
      const r = 5.4 + ((i * 23) % 70) * 0.1;
      dummy.position.set(Math.cos(a) * r, 0.03, Math.sin(a) * r);
      dummy.rotation.set(i * 0.7, i * 1.1, i * 0.4);
      const ps = 0.45 + ((i * 17) % 10) * 0.1;
      dummy.scale.set(ps * 1.3, ps * 0.55, ps);
      dummy.updateMatrix();
      pebbleInst.setMatrixAt(i, dummy.matrix);
      color.setHSL(0.08 + ((i % 5) - 2) * 0.01, 0.25, 0.52 + ((i * 13) % 8) * 0.03);
      pebbleInst.setColorAt(i, color);
    }
    pebbleInst.instanceMatrix.needsUpdate = true;
    if (pebbleInst.instanceColor) pebbleInst.instanceColor.needsUpdate = true;
    pebbleInst.computeBoundingSphere();
    group.add(pebbleInst);

    // Shafts of bright epic sunlight cutting diagonally through dusty air
    const shaftSpecs = [
      { x: -6.5, z: -3.5, w: 3.4, op: 0.075 },
      { x: -1.8, z: -4.2, w: 4.1, op: 0.085 },
      { x: 3.4, z: -3.2, w: 3.2, op: 0.065 },
      { x: 7.2, z: -4.5, w: 2.8, op: 0.05 },
    ];
    for (let i = 0; i < shaftSpecs.length; i++) {
      const spec = shaftSpecs[i];
      const mat = track(
        new THREE.MeshBasicMaterial({
          color: 0xfff0c4,
          transparent: true,
          opacity: spec.op,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        }),
      );
      const shaft = new THREE.Mesh(track(new THREE.PlaneGeometry(spec.w, 19)), mat);
      shaft.position.set(spec.x, 7.6, spec.z);
      shaft.rotation.z = -0.36;
      shaft.rotation.y = 0.16;
      group.add(shaft);
      animatedShafts.push({ mat, baseOpacity: spec.op, phase: i * 1.4 });
    }
  } else if (arena.id === 'rooftop_sunset') {
    const winTex = track(createBuildingWindowTexture());
    buildSkyline(winTex, -18, 0x3b2c3b);

    // Rooftop sandstone parapet walls
    addBox(36, 1.05, 0.65, 0x5c4742, 0, 0.525, -6.4, 0.88, 0.05, true);
    for (let x = -14; x <= 14; x += 3.5) {
      addBox(0.75, 1.5, 0.8, 0x73564c, x, 0.75, -6.4, 0.84, 0.05, true);
      addEmissiveLamp(x, 1.62, -6.4, 0xffcf70, 0.11);
    }

    // Large Indian Warrior Statue overlooking the sunset rooftop
    const statueColor = options?.isLoadingHero ? 0x6b5245 : 0x654f44;
    const statueZ = options?.isLoadingHero ? -7.8 : -8.2;
    const statueX = options?.isLoadingHero ? 0 : 0;
    addBox(3.6, 1.2, 2.2, 0x4c3a35, statueX, 0.6, statueZ, 0.9, 0.05, true); // pedestal
    addBox(2.4, 0.5, 1.6, 0x61493f, statueX, 1.45, statueZ, 0.88, 0.05);
    // Statue legs + torso + warrior shoulders + crown + spear
    const statMat = track(new THREE.MeshStandardMaterial({ color: statueColor, roughness: 0.78, metalness: 0.15 }));
    const makePart = (g: THREE.BufferGeometry, px: number, py: number, pz: number, rx = 0, ry = 0, rz = 0) => {
      track(g);
      const m = new THREE.Mesh(g, statMat);
      m.position.set(statueX + px, py, statueZ + pz);
      m.rotation.set(rx, ry, rz);
      m.castShadow = shadows;
      group.add(m);
    };
    makePart(new THREE.CylinderGeometry(0.32, 0.28, 2.1, 10), -0.42, 2.75, 0);
    makePart(new THREE.CylinderGeometry(0.32, 0.28, 2.1, 10), 0.42, 2.75, 0);
    makePart(new THREE.CylinderGeometry(0.92, 0.64, 2.35, 10), 0, 4.9, 0);
    makePart(new THREE.SphereGeometry(0.55, 12, 10), 0, 6.65, 0);
    makePart(new THREE.ConeGeometry(0.45, 0.95, 8), 0, 7.35, 0); // warrior crown
    makePart(new THREE.CylinderGeometry(0.24, 0.2, 1.9, 8), -1.18, 5.2, 0.12, 0, 0, 0.28);
    makePart(new THREE.CylinderGeometry(0.24, 0.2, 1.9, 8), 1.18, 5.2, 0.15, -0.3, 0, -0.22);
    makePart(new THREE.CylinderGeometry(0.06, 0.06, 6.8, 8), 1.65, 5.1, 0.35, 0, 0, -0.05); // spear
    makePart(new THREE.ConeGeometry(0.18, 0.72, 6), 1.82, 8.65, 0.35, 0, 0, -0.05);
    // Floating diyas along terrace edge
    for (let x = -5.5; x <= 5.5; x += 2.75) {
      if (Math.abs(x) < 0.8) continue;
      const flame = addEmissiveLamp(x, 0.22, -4.6, 0xffaa33, 0.12);
      animatedFlickers.push({ mesh: flame, baseY: 0.22, phase: x });
    }
  } else if (arena.id === 'mountain_temple') {
    // Himalayan peak silhouettes
    const peakMat = track(new THREE.MeshStandardMaterial({ color: 0x5c6e82, roughness: 0.95, metalness: 0 }));
    for (let i = -3; i <= 3; i++) {
      const h = 16 + Math.abs(i % 2) * 7 + (3 - Math.abs(i)) * 3;
      const cone = new THREE.Mesh(track(new THREE.ConeGeometry(9.5, h, 5)), peakMat);
      cone.position.set(i * 9.5, h * 0.5 - 3, -32 - Math.abs(i) * 3);
      group.add(cone);
    }
    // Carved temple pillars & stepped stone arch behind fighters
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      const x = i * 3.1;
      addBox(0.75, 5.8, 0.75, 0x9b8e7e, x, 2.9, -6.2, 0.88, 0.04, true);
      addBox(1.05, 0.38, 1.05, 0x7d7164, x, 0.19, -6.2, 0.9, 0.04);
      addBox(1.1, 0.42, 1.1, 0xb8a895, x, 5.8, -6.2, 0.85, 0.04);
    }
    // Temple archway & brass bell
    addBox(11.4, 0.7, 1.1, 0x827567, 0, 6.25, -6.2, 0.86, 0.05, true);
    addBox(7.2, 1.1, 1.25, 0x9e8f7e, 0, 7.1, -6.2, 0.86, 0.05);
    addBox(3.4, 2.2, 1.35, 0xb6a48e, 0, 8.6, -6.2, 0.86, 0.05);
    const bellGeo = track(new THREE.ConeGeometry(0.42, 0.65, 12));
    const bellMat = track(new THREE.MeshStandardMaterial({ color: 0xd9a841, roughness: 0.25, metalness: 0.88 }));
    const bell = new THREE.Mesh(bellGeo, bellMat);
    bell.position.set(0, 5.45, -6.2);
    group.add(bell);
    // Saffron prayer flags
    for (let x = -4.8; x <= 4.8; x += 1.2) {
      const f = addBox(0.55, 0.72, 0.04, Math.round(x) % 2 === 0 ? 0xe07b28 : 0xd9a841, x, 4.95, -5.8, 0.9, 0);
      animatedFlickers.push({ mesh: f, baseY: 4.95, phase: x });
    }
  } else if (arena.id === 'industrial_factory') {
    // Steel trusses, corrugated backdrop bays, amber overhead lamps, oil drums
    addBox(40, 12, 0.8, 0x2a2f36, 0, 6, -9.5, 0.8, 0.35);
    for (let x = -12; x <= 12; x += 4.8) {
      addBox(0.52, 11, 0.58, 0x3b4149, x, 5.5, -7.2, 0.55, 0.7, true);
      addBox(0.52, 11, 0.58, 0x3b4149, x, 5.5, 6.2, 0.55, 0.7);
      // Cross-beam truss
      addBox(0.4, 0.45, 14, 0x2c3138, x, 9.2, -0.5, 0.6, 0.7);
    }
    // Overhead industrial lights
    for (let x = -4.5; x <= 4.5; x += 4.5) {
      addBox(0.9, 0.22, 0.9, 0x22262b, x, 7.6, -2.5, 0.5, 0.7);
      addEmissiveLamp(x, 7.4, -2.5, 0xffb866, 0.22);
    }
    // Rusted oil drums on flanks
    const drumPositions: [number, number][] = [
      [-6.2, -4.8], [-5.2, -5.4], [5.8, -4.9], [6.7, -4.2],
    ];
    for (const [dx, dz] of drumPositions) {
      const geo = track(new THREE.CylinderGeometry(0.42, 0.42, 1.15, 12));
      const mat = track(new THREE.MeshStandardMaterial({ color: dx < 0 ? 0x7c3e26 : 0x365260, roughness: 0.68, metalness: 0.45 }));
      const drum = new THREE.Mesh(geo, mat);
      drum.position.set(dx, 0.575, dz);
      drum.castShadow = shadows;
      drum.receiveShadow = shadows;
      group.add(drum);
    }
  } else if (arena.id === 'indian_street_night') {
    const winTex = track(createBuildingWindowTexture());
    buildSkyline(winTex, -16, 0x2e2a45);
    // Warm bazaar sandstone arcade on back edge
    for (let x = -10; x <= 10; x += 4) {
      addBox(0.75, 5.2, 0.9, 0x7d4c3e, x, 2.6, -6.5, 0.85, 0.05, true);
      addBox(4.2, 0.85, 1.0, 0x8f5948, x + 2, 5.2, -6.5, 0.85, 0.05);
      // Warm storefront light panels
      const glow = track(new THREE.MeshBasicMaterial({ color: x % 8 === 0 ? 0xffa742 : 0x4ca6c9 }));
      const panel = new THREE.Mesh(track(new THREE.PlaneGeometry(2.6, 2.2)), glow);
      panel.position.set(x + 2, 2.1, -6.45);
      group.add(panel);
    }
    // Overhead festive marigold/bulb string across street
    for (let x = -7; x <= 7; x += 1.4) {
      const y = 4.9 - Math.cos((x / 7) * (Math.PI * 0.5)) * 0.7;
      addEmissiveLamp(x, y, -3.5, Math.abs(x) % 2.8 < 1 ? 0xffc857 : 0xff7b39, 0.1);
    }
  } else if (arena.id === 'martial_courtyard') {
    // Swept stone dojo courtyard with red timber eaves and bamboo grove
    addBox(22, 0.8, 1.2, 0x4f4a44, 0, 0.4, -7.2, 0.88, 0.05);
    for (let x = -8; x <= 8; x += 4) {
      addBox(0.45, 4.6, 0.45, 0x6e2320, x, 2.3, -6.8, 0.7, 0.1, true);
    }
    addBox(20, 0.55, 2.2, 0x2c2e33, 0, 4.8, -6.8, 0.82, 0.15, true);
    // Stone lanterns
    for (const x of [-5.2, 5.2]) {
      addBox(0.65, 1.35, 0.65, 0x807e76, x, 0.675, -4.6, 0.88, 0.04, true);
      addEmissiveLamp(x, 1.5, -4.6, 0xffd07a, 0.18);
      addBox(0.95, 0.25, 0.95, 0x68675f, x, 1.8, -4.6, 0.88, 0.04);
    }
    // Instanced bamboo grove silhouettes
    const bambooMat = track(new THREE.MeshStandardMaterial({ color: 0x3b593c, roughness: 0.72, metalness: 0.05 }));
    const bambooCoords: [number, number, number][] = [];
    for (let i = -12; i <= 12; i++) {
      if (Math.abs(i) < 4) continue;
      bambooCoords.push([i * 0.95, 3.6, -8.5 - (Math.abs(i) % 3) * 1.1]);
    }
    const bambooInst = new THREE.InstancedMesh(
      track(new THREE.CylinderGeometry(0.11, 0.14, 8.2, 7)),
      bambooMat,
      bambooCoords.length,
    );
    const bDummy = new THREE.Object3D();
    bambooCoords.forEach(([bx, by, bz], idx) => {
      bDummy.position.set(bx, by, bz);
      bDummy.scale.set(1, 0.9 + (idx % 4) * 0.12, 1);
      bDummy.updateMatrix();
      bambooInst.setMatrixAt(idx, bDummy.matrix);
    });
    bambooInst.instanceMatrix.needsUpdate = true;
    bambooInst.computeBoundingSphere();
    group.add(bambooInst);
  } else if (arena.id === 'royal_palace') {
    // Udaipur-inspired scalloped palace arcade + lotus reflection pools + golden domes
    for (let x = -9; x <= 9; x += 3) {
      addBox(0.58, 5.2, 0.58, 0xd4be9c, x, 2.6, -7.2, 0.78, 0.08, true);
      if (x < 9) {
        addBox(3.1, 0.9, 0.7, 0xcab08c, x + 1.5, 5.3, -7.2, 0.78, 0.08);
        addBox(2.9, 0.16, 0.75, 0xd9a841, x + 1.5, 5.82, -7.2, 0.28, 0.88);
      }
    }
    // Chhatri domes along roofline
    const domeMat = track(new THREE.MeshStandardMaterial({ color: 0xdcc6a4, roughness: 0.65, metalness: 0.12 }));
    for (const dx of [-6, 0, 6]) {
      const d = new THREE.Mesh(track(new THREE.SphereGeometry(dx === 0 ? 1.9 : 1.2, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)), domeMat);
      d.position.set(dx, 5.9, -7.2);
      group.add(d);
      addEmissiveLamp(dx, dx === 0 ? 8.1 : 7.3, -7.2, 0xffd773, 0.14);
    }
    // Side reflecting pool strips
    const waterMat = track(new THREE.MeshStandardMaterial({ color: 0x1a3856, roughness: 0.12, metalness: 0.78 }));
    for (const sx of [-6.4, 6.4]) {
      const pool = new THREE.Mesh(track(new THREE.PlaneGeometry(2.8, 10)), waterMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(sx, 0.03, -2.5);
      group.add(pool);
    }
  } else if (arena.id === 'underground_club') {
    // Octagon steel cage posts, heavy red/blue turnbuckles, harsh overhead ring
    const postAngles = [0, 1, 2, 3, 4, 5, 6, 7];
    const radius = 6.8;
    const postMat = track(new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.4, metalness: 0.85 }));
    for (const idx of postAngles) {
      const a = (idx / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * radius;
      const pz = Math.sin(a) * radius;
      const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.18, 4.2, 10)), postMat);
      post.position.set(px, 2.1, pz);
      post.castShadow = shadows;
      group.add(post);
      if (idx % 2 === 0) {
        addBox(0.32, 1.4, 0.32, idx === 0 || idx === 4 ? 0xb8332a : 0x2b5e9c, px * 0.94, 1.5, pz * 0.94, 0.5, 0.2);
      }
    }
    // Cage top rail
    const rail = new THREE.Mesh(track(new THREE.TorusGeometry(radius, 0.09, 8, 8)), postMat);
    rail.rotation.x = Math.PI / 2;
    rail.rotation.z = Math.PI / 8;
    rail.position.y = 3.85;
    group.add(rail);
    // Overhead spotlight ring
    const rigRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(4.2, 0.14, 8, 28)),
      track(new THREE.MeshBasicMaterial({ color: 0xe6eeff })),
    );
    rigRing.rotation.x = Math.PI / 2;
    rigRing.position.y = 6.9;
    group.add(rigRing);
  } else if (arena.id === 'rainy_rooftop') {
    const winTex = track(createBuildingWindowTexture());
    buildSkyline(winTex, -17, 0x25384d);
    addBox(36, 1.1, 0.65, 0x2c343e, 0, 0.55, -6.2, 0.45, 0.25, true);
    // Rooftop antenna mast + glowing aircraft beacon
    addBox(0.28, 7.2, 0.28, 0x414e5e, -4.6, 3.6, -6.4, 0.45, 0.8);
    addEmissiveLamp(-4.6, 7.35, -6.4, 0xef4444, 0.16);
    addBox(0.28, 6.2, 0.28, 0x414e5e, 5.2, 3.1, -6.4, 0.45, 0.8);
    addEmissiveLamp(5.2, 6.35, -6.4, 0x38bdf8, 0.16);
    // Occasional distant lightning flash light
    flashLight = new THREE.DirectionalLight(0xc9e4ff, 0);
    flashLight.position.set(4, 14, -10);
    group.add(flashLight);
  } else if (arena.id === 'village_akhada') {
    // Raised circular earthen wrestling pit berm
    const bermGeo = track(new THREE.TorusGeometry(6.6, 0.46, 10, 40));
    const bermMat = track(new THREE.MeshStandardMaterial({ color: 0x70341a, roughness: 0.96, metalness: 0 }));
    const berm = new THREE.Mesh(bermGeo, bermMat);
    berm.rotation.x = Math.PI / 2;
    berm.position.y = 0.08;
    berm.receiveShadow = shadows;
    group.add(berm);

    // Traditional wooden shade poles & thatched roof backdrop
    for (const x of [-6.5, -2.5, 2.5, 6.5]) {
      addBox(0.28, 4.4, 0.28, 0x5c3c24, x, 2.2, -7.2, 0.9, 0.02, true);
    }
    addBox(15, 0.55, 2.8, 0x99733f, 0, 4.5, -7.2, 0.95, 0);
    // Saffron temple pennants
    for (const px of [-6.5, 6.5]) {
      const flag = addBox(0.9, 0.65, 0.04, 0xe07b28, px + 0.45, 5.3, -7.2, 0.9, 0);
      animatedFlickers.push({ mesh: flag, baseY: 5.3, phase: px });
    }
    // Banyan tree silhouettes behind akhada
    const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x4b3424, roughness: 0.94, metalness: 0 }));
    const leafMat = track(new THREE.MeshStandardMaterial({ color: 0x3b4e2b, roughness: 0.9, metalness: 0 }));
    for (const tx of [-9.5, 9.8]) {
      const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 0.68, 5.2, 8)), trunkMat);
      trunk.position.set(tx, 2.6, -11.5);
      group.add(trunk);
      const canopy = new THREE.Mesh(track(new THREE.SphereGeometry(3.6, 12, 10)), leafMat);
      canopy.position.set(tx, 6.1, -11.5);
      canopy.scale.set(1.3, 0.72, 1.0);
      group.add(canopy);
    }
  }

  // Atmospheric particles (Rain streaks for rainy_rooftop, rising golden dust/embers elsewhere)
  const particleType: ArenaBuild['particleType'] =
    arena.id === 'rainy_rooftop' ? 'rain' : arena.id === 'rooftop_sunset' || arena.id === 'village_akhada' ? 'rise' : 'drift';
  const count = particleType === 'rain' ? 280 : 110;
  const positions = new Float32Array(count * 3);
  const bounds = { width: 22, height: 10, depth: 14 };
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * bounds.width;
    positions[i * 3 + 1] = Math.random() * bounds.height;
    positions[i * 3 + 2] = (Math.random() - 0.5) * bounds.depth - 2;
  }
  const pGeo = track(new THREE.BufferGeometry());
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const pMat = track(
    new THREE.PointsMaterial({
      color: new THREE.Color(arena.particleColor),
      size: particleType === 'rain' ? 0.14 : 0.11,
      transparent: true,
      opacity: particleType === 'rain' ? 0.72 : 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const particles = new THREE.Points(pGeo, pMat);
  group.add(particles);

  const update = (elapsed: number, dt: number) => {
    const attr = pGeo.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      if (particleType === 'rain') {
        arr[idx + 1] -= dt * 15;
        arr[idx] -= dt * 1.4;
        if (arr[idx + 1] < 0) {
          arr[idx + 1] = bounds.height;
          arr[idx] = (Math.random() - 0.5) * bounds.width;
        }
      } else if (particleType === 'rise') {
        arr[idx + 1] += dt * (0.45 + (i % 5) * 0.12);
        arr[idx] += Math.sin(elapsed * 0.9 + i) * dt * 0.18;
        if (arr[idx + 1] > bounds.height * 0.75) {
          arr[idx + 1] = 0.2;
        }
      } else {
        arr[idx] += Math.sin(elapsed * 0.6 + i * 0.7) * dt * 0.25;
        arr[idx + 1] += Math.cos(elapsed * 0.5 + i) * dt * 0.12;
      }
    }
    attr.needsUpdate = true;

    for (const item of animatedFlickers) {
      item.mesh.position.y = item.baseY + Math.sin(elapsed * 6 + item.phase) * 0.04;
      if (arena.id === 'mountain_temple' || arena.id === 'village_akhada') {
        item.mesh.rotation.z = Math.sin(elapsed * 3.1 + item.phase) * 0.12;
      }
    }

    for (const banner of animatedBanners) {
      banner.mesh.rotation.x = Math.sin(elapsed * 2.1 + banner.phase) * 0.075;
    }

    for (const shaft of animatedShafts) {
      shaft.mat.opacity = shaft.baseOpacity + Math.sin(elapsed * 0.7 + shaft.phase) * 0.015;
    }

    if (flashLight) {
      const pulse = Math.sin(elapsed * 0.65) > 0.985 ? 2.4 : 0;
      flashLight.intensity = pulse;
    }
  };

  return {
    group,
    particles,
    particleType,
    particleBounds: bounds,
    update,
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
