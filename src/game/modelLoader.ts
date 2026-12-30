import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { FighterId } from './types';

/**
 * Integrates Three.js LoadingManager and GLTFLoader so external GLTF/GLB skeletal
 * models can be dropped in transparently. When no external binary GLB is hosted,
 * the loader resolves cleanly to null and the engine falls back to BAHUBAL's
 * high-detail composite procedural articulated 3D fighter rigs with AnimationMixer.
 */
export interface LoadedGltfAsset {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

export function createBahubalLoadingManager(
  onProgress: (ratio: number, statusText: string) => void,
): THREE.LoadingManager {
  const manager = new THREE.LoadingManager();
  manager.onProgress = (_url, itemsLoaded, itemsTotal) => {
    const ratio = itemsTotal > 0 ? itemsLoaded / itemsTotal : 1;
    onProgress(ratio, 'Loading arena assets...');
  };
  manager.onError = () => {
    // Gracefully handled by procedural fallbacks
  };
  return manager;
}

export async function tryLoadFighterGltf(
  fighterId: FighterId,
  manager: THREE.LoadingManager,
  customUrlMap?: Partial<Record<FighterId, string>>,
): Promise<LoadedGltfAsset | null> {
  const url = customUrlMap?.[fighterId];
  if (!url) return null;

  const loader = new GLTFLoader(manager);
  try {
    const gltf = await loader.loadAsync(url);
    return {
      scene: gltf.scene,
      animations: gltf.animations ?? [],
    };
  } catch {
    return null;
  }
}
