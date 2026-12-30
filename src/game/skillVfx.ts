import * as THREE from 'three';
import type { PowerId } from './types';

interface ActiveVfx {
  mesh: THREE.Object3D;
  age: number;
  duration: number;
  update: (t: number, dt: number) => void;
  dispose: () => void;
}

export class SkillVfxManager {
  private group: THREE.Group;
  private active: ActiveVfx[] = [];

  constructor(parent: THREE.Object3D) {
    this.group = new THREE.Group();
    this.group.name = 'skill_vfx';
    parent.add(this.group);
  }

  public spawnHitSparks(pos: THREE.Vector3, colorHex = 0xf5c85c, count = 14): void {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const velocities: THREE.Vector3[] = [];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.2 + Math.random() * 4.5;
      velocities.push(new THREE.Vector3(Math.cos(angle) * speed, Math.random() * 3.8, Math.sin(angle) * speed * 0.5));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: colorHex,
      size: 0.16,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pts = new THREE.Points(geo, mat);
    this.group.add(pts);

    this.active.push({
      mesh: pts,
      age: 0,
      duration: 0.38,
      update: (t, dt) => {
        const attr = geo.attributes.position as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < count; i++) {
          arr[i * 3] += velocities[i].x * dt;
          arr[i * 3 + 1] += velocities[i].y * dt;
          arr[i * 3 + 2] += velocities[i].z * dt;
          velocities[i].y -= 9.5 * dt;
        }
        attr.needsUpdate = true;
        mat.opacity = Math.max(0, 1 - t);
      },
      dispose: () => {
        geo.dispose();
        mat.dispose();
      },
    });
  }

  public spawnSkillEffect(id: PowerId, origin: THREE.Vector3, target: THREE.Vector3): void {
    const holder = new THREE.Group();
    this.group.add(holder);
    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(d: T): T => {
      disposables.push(d);
      return d;
    };

    let duration = 0.9;
    let updateFn: (t: number, dt: number) => void = () => {};

    if (id === 'mega_bomb') {
      duration = 0.85;
      const sphere = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.45, 16, 12)),
        track(new THREE.MeshBasicMaterial({ color: 0xff7b29, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })),
      );
      sphere.position.copy(target).setY(1.1);
      const ring = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.6, 0.08, 8, 28)),
        track(new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(target.x, 0.15, target.z);
      holder.add(sphere, ring);
      this.spawnHitSparks(sphere.position, 0xff9f43, 28);
      updateFn = (t) => {
        sphere.scale.setScalar(1 + t * 5.2);
        (sphere.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t);
        ring.scale.setScalar(1 + t * 7.4);
        (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t);
      };
    } else if (id === 'freeze') {
      duration = 1.0;
      const ring = new THREE.Mesh(
        track(new THREE.RingGeometry(0.4, 0.9, 24)),
        track(new THREE.MeshBasicMaterial({ color: 0x7dd3fc, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false })),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(target.x, 0.12, target.z);
      holder.add(ring);
      this.spawnHitSparks(new THREE.Vector3(target.x, 1.1, target.z), 0x7dd3fc, 22);
      updateFn = (t) => {
        ring.scale.setScalar(1 + t * 3.8);
        (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t);
      };
    } else if (id === 'thunder') {
      duration = 0.65;
      const boltGeo = track(new THREE.CylinderGeometry(0.14, 0.24, 9.5, 8));
      const boltMat = track(new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
      const bolt = new THREE.Mesh(boltGeo, boltMat);
      bolt.position.set(target.x, 4.75, target.z);
      const glowRing = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.65, 0.08, 6, 20)),
        track(new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })),
      );
      glowRing.rotation.x = Math.PI / 2;
      glowRing.position.set(target.x, 0.15, target.z);
      holder.add(bolt, glowRing);
      this.spawnHitSparks(new THREE.Vector3(target.x, 1.2, target.z), 0xfef08a, 24);
      updateFn = (t) => {
        bolt.scale.set(1 - t * 0.7, 1, 1 - t * 0.7);
        boltMat.opacity = Math.max(0, 1 - t * 1.2);
        glowRing.scale.setScalar(1 + t * 4.2);
        (glowRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t);
      };
    } else if (id === 'earthquake') {
      duration = 0.95;
      const rings: THREE.Mesh[] = [];
      for (let i = 0; i < 3; i++) {
        const r = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.75 + i * 0.65, 0.1, 6, 28)),
          track(new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xd97706 : 0xfbbf24, transparent: true, opacity: 0.92, depthWrite: false })),
        );
        r.rotation.x = Math.PI / 2;
        r.position.set(origin.x, 0.12, origin.z);
        holder.add(r);
        rings.push(r);
      }
      this.spawnHitSparks(new THREE.Vector3(target.x, 0.35, target.z), 0xfbbf24, 24);
      updateFn = (t) => {
        rings.forEach((r, idx) => {
          r.scale.setScalar(1 + t * (4.2 + idx * 1.4));
          (r.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t);
        });
      };
    } else if (id === 'shadow_dash') {
      duration = 0.6;
      for (let i = 0; i < 4; i++) {
        const ghost = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.3, 0.25, 1.75, 10)),
          track(new THREE.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.55 - i * 0.1, depthWrite: false })),
        );
        ghost.position.lerpVectors(origin, target, i / 3);
        ghost.position.y = 0.92;
        holder.add(ghost);
      }
      updateFn = (t) => {
        holder.children.forEach((c) => {
          ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - t) * 0.55);
        });
      };
    } else if (id === 'health_boost') {
      duration = 0.95;
      const helix = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.75, 0.75, 2.0, 18, 1, true)),
        track(new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })),
      );
      helix.position.set(origin.x, 1.0, origin.z);
      holder.add(helix);
      this.spawnHitSparks(new THREE.Vector3(origin.x, 1.0, origin.z), 0x6ee7b7, 22);
      updateFn = (t) => {
        helix.scale.set(1 + t * 0.4, 1 + t * 0.6, 1 + t * 0.4);
        helix.position.y = 1.0 + t * 0.8;
        (helix.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.6 * (1 - t));
      };
    } else {
      // iron_shield, rage_mode, speed_burst, counter_master burst ring around origin
      duration = 0.78;
      const colorMap: Partial<Record<PowerId, number>> = {
        iron_shield: 0xcbd5e1,
        rage_mode: 0xef4444,
        speed_burst: 0x22d3ee,
        counter_master: 0xf3c860,
      };
      const col = colorMap[id] ?? 0xf3c860;
      const ring = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.72, 0.09, 8, 28)),
        track(new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(origin.x, 0.95, origin.z);
      holder.add(ring);
      this.spawnHitSparks(ring.position, col, 20);
      updateFn = (t) => {
        ring.scale.setScalar(1 + t * 3.1);
        ring.position.y = 0.95 + (id === 'speed_burst' ? 0 : t * 0.5);
        (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t);
      };
    }

    this.active.push({
      mesh: holder,
      age: 0,
      duration,
      update: updateFn,
      dispose: () => {
        disposables.forEach((d) => d.dispose());
      },
    });
  }

  public update(dt: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const fx = this.active[i];
      fx.age += dt;
      const t = Math.min(1, fx.age / fx.duration);
      fx.update(t, dt);
      if (fx.age >= fx.duration) {
        this.group.remove(fx.mesh);
        fx.dispose();
        this.active.splice(i, 1);
      }
    }
  }

  public clear(): void {
    for (const fx of this.active) {
      this.group.remove(fx.mesh);
      fx.dispose();
    }
    this.active = [];
  }
}
