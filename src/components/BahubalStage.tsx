import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildArenaEnvironment, getArenaById, type ArenaBuild } from '../game/arenas';
import { audioEngine } from '../game/audio';
import { CombatSimulation, type CombatInput } from '../game/combatLogic';
import { ARENAS, FIGHTER_MAP } from '../game/data';
import { createFighterRig, type FighterRig } from '../game/fighters';
import { SkillVfxManager } from '../game/skillVfx';
import { createFilmGrainDataUrl } from '../game/textures';
import type {
  ColorGradeMode,
  CombatHudSnapshot,
  FightPhase,
  FighterId,
  GameScreen,
  MatchStats,
  PowerId,
} from '../game/types';

export interface BahubalStageProps {
  screen: GameScreen;
  selectedFighterId: FighterId;
  selectedPowerId: PowerId;
  opponentId: FighterId;
  stageIndex: number;
  fightPhase: FightPhase;
  previewPoseToken: number;
  previewPowerToken: number;
  previewCameraAngle: 'front' | 'threeQuarter' | 'side' | 'back';
  matchResetToken: number;
  colorGrade: ColorGradeMode;
  combatInputRef: React.MutableRefObject<CombatInput>;
  onHudUpdate: (snapshot: CombatHudSnapshot) => void;
  onPhaseChange: (phase: FightPhase, stats?: MatchStats) => void;
  onCallout?: (text: string) => void;
}

const isSoftwareGl = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

export const BahubalStage: React.FC<BahubalStageProps> = (props) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [grainUrl] = useState(() => (typeof document !== 'undefined' ? createFilmGrainDataUrl() : ''));

  // Store latest props in refs so WebGL mount lifecycle stays intact across UI updates
  const propsRef = useRef(props);
  propsRef.current = props;

  // Imperative refs managed inside the WebGL loop
  const dragStateRef = useRef({ active: false, lastX: 0, yaw: 0.25 });
  const prevPoseTokenRef = useRef(props.previewPoseToken);
  const prevPowerTokenRef = useRef(props.previewPowerToken);
  const prevAngleRef = useRef(props.previewCameraAngle);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    const handleContextRestored = () => {
      setWebglFailed(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const getTargetFov = (w: number, h: number) => (w / Math.max(1, h) >= 1.25 ? 36 : 44);
    const camera = new THREE.PerspectiveCamera(getTargetFov(width, height), width / height, 0.1, 160);
    camera.position.set(0, 1.35, 3.8);
    renderer.setSize(width, height, false);

    // Three-point lighting rig
    const keyLight = new THREE.DirectionalLight(0xffb366, 2.3);
    keyLight.position.set(4.5, 8.5, 6.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -7;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xf7c284, 0x241d2e, 0.78);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0x5b8ee5, 1.05);
    rimLight.position.set(-4.5, 4.2, -6.5);
    scene.add(rimLight);

    const vfx = new SkillVfxManager(scene);

    let activeArena: ArenaBuild | null = null;
    let activeArenaKey = '';
    let playerRig: FighterRig | null = null;
    let playerRigId: FighterId | '' = '';
    let opponentRig: FighterRig | null = null;
    let opponentRigId: FighterId | '' = '';
    let combatSim: CombatSimulation | null = null;
    let simMatchKey = '';
    let lastPlayerAnimRev = -1;
    let lastOppAnimRev = -1;
    let lastHudEmit = 0;

    // Reusable vectors to avoid per-frame GC allocations
    const _camTarget = new THREE.Vector3();
    const _camGoal = new THREE.Vector3();
    const _origin = new THREE.Vector3();
    const _target = new THREE.Vector3();

    const applyArenaLighting = (arenaId: string, grade: ColorGradeMode) => {
      const def = getArenaById(arenaId as typeof ARENAS[number]['id']);
      scene.fog = new THREE.FogExp2(def.fogColor, def.fogDensity);
      scene.background = new THREE.Color(def.skyMid);
      keyLight.color.set(def.keyLightColor);
      hemiLight.color.set(def.hemiSky);
      hemiLight.groundColor.set(def.hemiGround);
      rimLight.color.set(def.rimColor);
      if (grade === 'golden_epic') {
        renderer.toneMappingExposure = 1.15;
        keyLight.intensity = def.keyLightIntensity * 1.14;
        keyLight.color.offsetHSL(-0.015, 0.14, 0.02);
        hemiLight.intensity = def.hemiIntensity * 0.96;
        rimLight.intensity = def.rimIntensity * 1.18;
      } else if (grade === 'cinema_warm') {
        renderer.toneMappingExposure = 1.05;
        keyLight.intensity = def.keyLightIntensity * 1.06;
        keyLight.color.offsetHSL(-0.008, 0.09, 0);
        hemiLight.intensity = def.hemiIntensity * 0.88;
        rimLight.intensity = def.rimIntensity * 1.08;
      } else {
        // leica_daylight
        renderer.toneMappingExposure = 1.09;
        keyLight.intensity = def.keyLightIntensity * 1.04;
        hemiLight.intensity = def.hemiIntensity * 1.0;
        rimLight.intensity = def.rimIntensity * 1.0;
      }
    };
    let lastAppliedGrade: ColorGradeMode = propsRef.current.colorGrade;

    const ensureArena = (arenaKey: string, isLoadingHero: boolean) => {
      const fullKey = `${arenaKey}_${isLoadingHero ? 'hero' : 'std'}`;
      if (activeArenaKey === fullKey && activeArena) return;
      if (activeArena) {
        scene.remove(activeArena.group);
        activeArena.dispose();
        activeArena = null;
      }
      const def = getArenaById(arenaKey as typeof ARENAS[number]['id']);
      activeArena = buildArenaEnvironment(def, {
        isLoadingHero,
        maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
        isSoftwareGl,
      });
      scene.add(activeArena.group);
      applyArenaLighting(def.id, propsRef.current.colorGrade);
      lastAppliedGrade = propsRef.current.colorGrade;
      activeArenaKey = fullKey;
    };

    const ensurePlayerRig = (id: FighterId) => {
      if (playerRigId === id && playerRig) return;
      if (playerRig) {
        scene.remove(playerRig.root);
        playerRig.dispose();
        playerRig = null;
      }
      playerRig = createFighterRig(FIGHTER_MAP[id], { isSoftwareGl });
      scene.add(playerRig.root);
      playerRigId = id;
      lastPlayerAnimRev = -1;
    };

    const ensureOpponentRig = (id: FighterId | null) => {
      if (!id) {
        if (opponentRig) {
          scene.remove(opponentRig.root);
          opponentRig.dispose();
          opponentRig = null;
          opponentRigId = '';
        }
        return;
      }
      if (opponentRigId === id && opponentRig) return;
      if (opponentRig) {
        scene.remove(opponentRig.root);
        opponentRig.dispose();
        opponentRig = null;
      }
      opponentRig = createFighterRig(FIGHTER_MAP[id], { isSoftwareGl });
      scene.add(opponentRig.root);
      opponentRigId = id;
      lastOppAnimRev = -1;
    };

    // Drag to rotate character in Character Select & Power Select
    const onPointerDown = (e: PointerEvent) => {
      const s = propsRef.current.screen;
      if (s !== 'character_select' && s !== 'power_select') return;
      dragStateRef.current.active = true;
      dragStateRef.current.lastX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragStateRef.current.active) return;
      const dx = e.clientX - dragStateRef.current.lastX;
      dragStateRef.current.lastX = e.clientX;
      dragStateRef.current.yaw += dx * 0.012;
    };
    const onPointerUp = () => {
      dragStateRef.current.active = false;
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.fov = getTargetFov(w, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    // Pre-compile initial scene on GPU
    ensureArena('colosseum', true);
    ensurePlayerRig(propsRef.current.selectedFighterId);
    if (!isSoftwareGl) renderer.compile(scene, camera);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const p = propsRef.current;

      // Sync camera presets from Character Select
      if (p.previewCameraAngle !== prevAngleRef.current) {
        prevAngleRef.current = p.previewCameraAngle;
        if (p.previewCameraAngle === 'front') dragStateRef.current.yaw = 0;
        else if (p.previewCameraAngle === 'threeQuarter') dragStateRef.current.yaw = 0.48;
        else if (p.previewCameraAngle === 'side') dragStateRef.current.yaw = Math.PI * 0.48;
        else dragStateRef.current.yaw = Math.PI;
      }

      if (p.colorGrade !== lastAppliedGrade && activeArenaKey) {
        lastAppliedGrade = p.colorGrade;
        const arenaId = activeArenaKey.replace(/_(hero|std)$/, '');
        applyArenaLighting(arenaId, p.colorGrade);
      }

      const isLandscape = camera.aspect >= 1.25;
      const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
      const tanH = tanV * Math.max(0.85, camera.aspect);

      if (p.screen === 'loading') {
        ensureArena('colosseum', true);
        ensurePlayerRig(p.selectedFighterId);
        ensureOpponentRig(null);
        if (playerRig) {
          playerRig.root.position.set(0, 0, -1.6);
          playerRig.root.rotation.y = Math.PI; // Back facing camera overlooking Colosseum & golden eagles
          playerRig.play('idle');
          playerRig.auraMesh.visible = false;
          playerRig.shieldMesh.visible = false;
          playerRig.freezeMesh.visible = false;
          playerRig.mixer.update(dt);
        }
        const loadingDist = isLandscape ? 2.15 : 2.95;
        _camGoal.set(Math.sin(elapsed * 0.25) * 0.35, 1.42, loadingDist);
        _camTarget.set(0, 1.3, -7.2);
        camera.position.lerp(_camGoal, 1 - Math.exp(-3 * dt));
        camera.lookAt(_camTarget);
      } else if (p.screen === 'character_select' || p.screen === 'power_select' || p.screen === 'control_editor' || p.screen === 'keyboard_settings') {
        const previewArenaId = p.screen === 'power_select' ? 'royal_palace' : 'colosseum';
        ensureArena(previewArenaId, false);
        ensurePlayerRig(p.selectedFighterId);
        ensureOpponentRig(null);

        if (playerRig) {
          playerRig.root.position.set(0, 0, 0);
          playerRig.auraMesh.visible = false;
          playerRig.shieldMesh.visible = false;
          playerRig.freezeMesh.visible = false;

          if (!dragStateRef.current.active && p.screen === 'power_select') {
            dragStateRef.current.yaw += dt * 0.25;
          }
          playerRig.root.rotation.y = THREE.MathUtils.damp(
            playerRig.root.rotation.y,
            dragStateRef.current.yaw,
            8,
            dt,
          );

          if (p.previewPoseToken !== prevPoseTokenRef.current) {
            prevPoseTokenRef.current = p.previewPoseToken;
            playerRig.play('pose', 0.08);
          }

          if (p.screen === 'power_select' && p.previewPowerToken !== prevPowerTokenRef.current) {
            prevPowerTokenRef.current = p.previewPowerToken;
            playerRig.play('skill', 0.08);
            _origin.set(0, 1.0, 0);
            _target.set(0, 1.0, 0.2);
            vfx.spawnSkillEffect(p.selectedPowerId, _origin, _target);
            if (p.selectedPowerId === 'rage_mode') {
              playerRig.auraMesh.visible = true;
            }
          }

          playerRig.mixer.update(dt);
          // Return smoothly to idle after one-shot pose/skill finishes
          const activeAction = playerRig.actions[playerRig.currentState];
          if (
            (playerRig.currentState === 'pose' || playerRig.currentState === 'skill') &&
            activeAction &&
            activeAction.time >= activeAction.getClip().duration - 0.02
          ) {
            playerRig.play('idle', 0.16);
          }
        }

        if (p.screen === 'character_select') {
          const previewZ = isLandscape ? Math.max(3.45, 1.18 / tanV) : 4.2;
          _camGoal.set(0, 1.16, previewZ);
          _camTarget.set(0, 1.03, 0);
        } else if (p.screen === 'power_select') {
          // Shift camera right so the larger fighter + 3D skill VFX dominate the open left half
          const previewZ = isLandscape ? Math.max(3.6, 1.24 / tanV) : 4.4;
          const shiftX = isLandscape ? 0.92 : 0.45;
          _camGoal.set(shiftX, 1.24, previewZ);
          _camTarget.set(shiftX * 0.92, 1.04, 0);
        } else {
          const previewZ = isLandscape ? Math.max(3.55, 1.2 / tanV) : 4.35;
          _camGoal.set(0, 1.26, previewZ);
          _camTarget.set(0, 1.03, 0);
        }
        camera.position.lerp(_camGoal, 1 - Math.exp(-4.2 * dt));
        camera.lookAt(_camTarget);
      } else if (p.screen === 'fight') {
        const arenaDef = ARENAS[Math.max(0, Math.min(8, p.stageIndex))];
        ensureArena(arenaDef.id, false);
        ensurePlayerRig(p.selectedFighterId);
        ensureOpponentRig(p.opponentId);

        const matchKey = `${p.stageIndex}_${p.selectedFighterId}_${p.opponentId}_${p.selectedPowerId}_${p.matchResetToken}`;
        if (matchKey !== simMatchKey || !combatSim) {
          simMatchKey = matchKey;
          combatSim = new CombatSimulation(p.selectedFighterId, p.selectedPowerId, p.opponentId, p.stageIndex);
          lastPlayerAnimRev = -1;
          lastOppAnimRev = -1;
          vfx.clear();
        }

        // Sync external UI phase commands into simulation
        if (p.fightPhase === 'entrance' && combatSim.phase === 'intro') {
          combatSim.startEntrance();
        } else if (p.fightPhase === 'paused' && combatSim.phase !== 'paused') {
          combatSim.phase = 'paused';
        } else if (p.fightPhase === 'active' && combatSim.phase === 'paused') {
          combatSim.phase = 'active';
        }

        combatSim.step(dt, p.combatInputRef.current);

        // Reset one-shot combat button flags after consumption
        const inp = p.combatInputRef.current;
        inp.punch = false;
        inp.kick = false;
        inp.heavy = false;
        inp.dodge = false;
        inp.jump = false;
        inp.skill = false;

        // Dispatch combat events to audio, VFX, and React phase callbacks
        const events = combatSim.consumeEvents();
        for (const ev of events) {
          if (ev.type === 'hit') {
            if (ev.heavy) audioEngine.playKick(true);
            else audioEngine.playPunch(false);
            vfx.spawnHitSparks(
              _target.set(ev.x ?? 0, ev.y ?? 1.2, 0.2),
              ev.heavy ? 0xff9f43 : 0xf5c85c,
              ev.heavy ? 22 : 12,
            );
          } else if (ev.type === 'block') {
            audioEngine.playBlock();
            vfx.spawnHitSparks(_target.set(ev.x ?? 0, ev.y ?? 1.2, 0.2), 0x94c5ff, 10);
          } else if (ev.type === 'dodge') {
            audioEngine.playDodge();
          } else if (ev.type === 'jump') {
            audioEngine.playJump();
          } else if (ev.type === 'punch_swing') {
            audioEngine.playWhoosh();
          } else if (ev.type === 'kick_swing') {
            audioEngine.playWhoosh();
          } else if (ev.type === 'knockdown') {
            audioEngine.playKnockdown();
          } else if (ev.type === 'skill' && ev.powerId) {
            audioEngine.playSkill(ev.powerId);
            const isPlayer = ev.attacker === 'player';
            _origin.set(isPlayer ? combatSim.player.x : combatSim.opponent.x, 1.0, 0);
            _target.set(isPlayer ? combatSim.opponent.x : combatSim.player.x, 1.0, 0);
            vfx.spawnSkillEffect(ev.powerId, _origin, _target);
            if (isPlayer) p.onCallout?.(ev.label ?? '');
          } else if (ev.type === 'counter') {
            audioEngine.playBlock();
            vfx.spawnHitSparks(_target.set(ev.x ?? 0, ev.y ?? 1.2, 0.1), 0xf3c860, 26);
            p.onCallout?.('COUNTER!');
          } else if (ev.type === 'countdown') {
            audioEngine.playCountdownTick(false);
          } else if (ev.type === 'fight_start') {
            audioEngine.playCountdownTick(true);
            p.onPhaseChange('active');
            p.onCallout?.('FIGHT!');
          } else if (ev.type === 'ko') {
            audioEngine.playKnockdown();
            p.onCallout?.(ev.label ?? 'K.O.!');
          } else if (ev.type === 'victory') {
            audioEngine.playVictory();
            p.onPhaseChange('victory', { ...combatSim.stats });
          } else if (ev.type === 'defeat') {
            audioEngine.playDefeat();
            p.onPhaseChange('defeat', { ...combatSim.stats });
          } else if (ev.type === 'champion') {
            audioEngine.playChampionFanfare();
            p.onPhaseChange('champion', { ...combatSim.stats });
          }
        }

        // Sync fighter rigs with simulation
        if (playerRig) {
          playerRig.root.position.set(combatSim.player.x, combatSim.player.y, 0);
          playerRig.root.rotation.y = THREE.MathUtils.damp(
            playerRig.root.rotation.y,
            combatSim.player.facing === 1 ? Math.PI * 0.44 : -Math.PI * 0.44,
            16,
            dt,
          );
          if (combatSim.player.animRevision !== lastPlayerAnimRev) {
            lastPlayerAnimRev = combatSim.player.animRevision;
            playerRig.play(combatSim.player.anim, 0.06);
          }
          playerRig.auraMesh.visible = combatSim.player.rageTimer > 0;
          if (playerRig.auraMesh.visible) {
            (playerRig.auraMesh.material as THREE.MeshBasicMaterial).opacity = 0.25 + Math.sin(elapsed * 16) * 0.1;
            playerRig.auraMesh.rotation.y += dt * 4;
          }
          playerRig.shieldMesh.visible = combatSim.player.shieldTimer > 0;
          if (playerRig.shieldMesh.visible) {
            (playerRig.shieldMesh.material as THREE.MeshBasicMaterial).opacity = 0.55;
            playerRig.shieldMesh.rotation.y -= dt * 2.2;
          }
          playerRig.freezeMesh.visible = combatSim.player.freezeTimer > 0;
          if (combatSim.phase !== 'paused') playerRig.mixer.update(dt);
        }

        if (opponentRig) {
          opponentRig.root.position.set(combatSim.opponent.x, combatSim.opponent.y, 0);
          opponentRig.root.rotation.y = THREE.MathUtils.damp(
            opponentRig.root.rotation.y,
            combatSim.opponent.facing === 1 ? Math.PI * 0.44 : -Math.PI * 0.44,
            16,
            dt,
          );
          if (combatSim.opponent.animRevision !== lastOppAnimRev) {
            lastOppAnimRev = combatSim.opponent.animRevision;
            opponentRig.play(combatSim.opponent.anim, 0.06);
          }
          opponentRig.auraMesh.visible = combatSim.opponent.rageTimer > 0;
          if (opponentRig.auraMesh.visible) {
            (opponentRig.auraMesh.material as THREE.MeshBasicMaterial).opacity = 0.25 + Math.sin(elapsed * 16) * 0.1;
            opponentRig.auraMesh.rotation.y += dt * 4;
          }
          opponentRig.shieldMesh.visible = combatSim.opponent.shieldTimer > 0;
          if (opponentRig.shieldMesh.visible) {
            (opponentRig.shieldMesh.material as THREE.MeshBasicMaterial).opacity = 0.55;
            opponentRig.shieldMesh.rotation.y -= dt * 2.2;
          }
          opponentRig.freezeMesh.visible = combatSim.opponent.freezeTimer > 0;
          if (combatSim.phase !== 'paused') opponentRig.mixer.update(dt);
        }

        // Dynamic low-angle combat camera scaled to viewport aspect so fighters look large & heroic on rotated phones & PC
        const midX = (combatSim.player.x + combatSim.opponent.x) * 0.5;
        const sep = Math.abs(combatSim.player.x - combatSim.opponent.x);
        const shakeX = (Math.random() - 0.5) * combatSim.shakeIntensity * 0.42;
        const shakeY = (Math.random() - 0.5) * combatSim.shakeIntensity * 0.3;

        if (combatSim.phase === 'champion') {
          const orbitR = isLandscape ? 3.05 : 3.9;
          _camGoal.set(
            combatSim.player.x + Math.sin(elapsed * 0.7) * orbitR,
            1.36 + Math.sin(elapsed * 0.5) * 0.18,
            Math.cos(elapsed * 0.7) * orbitR,
          );
          _camTarget.set(combatSim.player.x, 1.12, 0);
        } else if (combatSim.phase === 'intro' || combatSim.phase === 'entrance') {
          const introZ = isLandscape ? Math.max(4.15, (sep * 0.5 + 1.35) / tanH) : 6.1;
          _camGoal.set(midX + Math.sin(elapsed * 0.4) * 0.45, 1.24, introZ);
          _camTarget.set(midX, 1.04, 0);
        } else {
          const halfWidthNeeded = sep * 0.5 + (isLandscape ? 1.3 : 1.15);
          const zHoriz = halfWidthNeeded / tanH;
          const zVertMin = isLandscape ? 1.42 / tanV : 2.15 / tanV;
          const camZ = THREE.MathUtils.clamp(Math.max(zVertMin, zHoriz), isLandscape ? 3.95 : 5.4, isLandscape ? 7.2 : 9.8);
          const camY = isLandscape ? 1.26 : 1.56;
          _camGoal.set(midX + shakeX, camY + shakeY, camZ);
          _camTarget.set(midX, isLandscape ? 1.04 : 1.1, 0);
        }
        camera.position.lerp(_camGoal, 1 - Math.exp(-6.5 * dt));
        camera.lookAt(_camTarget);

        // Throttle HUD React updates to ~20Hz
        if (elapsed - lastHudEmit > 0.05) {
          lastHudEmit = elapsed;
          p.onHudUpdate(combatSim.getHudSnapshot());
        }
      }

      if (activeArena && !(p.screen === 'fight' && p.fightPhase === 'paused')) {
        activeArena.update(elapsed, dt);
      }
      if (!(p.screen === 'fight' && p.fightPhase === 'paused')) {
        vfx.update(dt);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      if (activeArena) activeArena.dispose();
      if (playerRig) playerRig.dispose();
      if (opponentRig) opponentRig.dispose();
      vfx.clear();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const gradeOverlayClass =
    props.colorGrade === 'golden_epic'
      ? 'bg-gradient-to-tr from-[#261408]/20 via-transparent to-[#f6b84c]/16'
      : props.colorGrade === 'cinema_warm'
        ? 'bg-gradient-to-b from-[#0e1b2d]/14 via-transparent to-[#d9843b]/14'
        : 'bg-gradient-to-tr from-[#0d1624]/10 via-transparent to-[#ffebd0]/10';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#070C18]">
      <div ref={mountRef} className="w-full h-full" />
      {/* Color Grading Tone Wash + Subtle Leica 35mm Film Grain + Edge Vignette */}
      <div className={`pointer-events-none absolute inset-0 ${gradeOverlayClass}`} />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(0,0,0,0) 56%, rgba(8,10,14,0.34) 100%)',
        }}
      />
      {grainUrl && (
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.26] mix-blend-overlay"
          style={{
            backgroundImage: `url(${grainUrl})`,
            backgroundRepeat: 'repeat',
            backgroundSize: '128px 128px',
          }}
        />
      )}
      {webglFailed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#162447] via-[#3A283A] to-[#0A1020]">
          <p className="font-display text-2xl font-bold tracking-widest text-[#F3C860]">BAHUBAL</p>
          <p className="mt-2 text-sm text-[#E2E8F0]">3D graphics are currently unavailable on this device.</p>
          <p className="mt-1 text-xs text-[#94A3B8]">Enable hardware acceleration or try a newer browser to view the 3D arena.</p>
        </div>
      )}
    </div>
  );
};
