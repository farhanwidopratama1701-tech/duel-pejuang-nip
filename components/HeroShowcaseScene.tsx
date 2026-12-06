'use client';

import { useEffect, useRef, useState } from 'react';
import type {
  AnimationAction,
  AnimationMixer,
  Object3D,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import type { Formasi } from '@/lib/types';
import { WebGLErrorBoundary, hasWebGLSupport } from './WebGLErrorBoundary';
import RiggedFighter from './RiggedFighter';
import { useLite3dMode } from '@/lib/displayPrefs';
import {
  FORMASI_TO_ROLE,
  HERO_MODEL_URLS,
  HERO_ROLE_COLORS,
  HERO_ROLE_META,
  applySceneEnvironment,
  findClipName,
  type HeroRole,
} from '@/lib/heroModels';
import {
  centerVisualOnIdleStance,
  configureTripoActionPlayback,
  disposeHeroRig,
  setupHeroRig,
  triggerRigFlash,
  updateHeroRigProceduralLayer,
  type RigPose,
  type TripoRigHandles,
} from '@/lib/heroRigController';

interface HeroShowcaseSceneProps {
  formasi: Formasi;
  className?: string;
  compact?: boolean;
  mode?: 'showcase' | 'cutscene';
}

const ROLE_TO_FORMASI: Record<HeroRole, Formasi> = {
  assassin: 'cumlaude',
  tank: 'umum',
  healer: 'daerah',
};

function HeroShowcaseFallback({ role, compact }: { role: HeroRole; compact: boolean }) {
  const formasi = ROLE_TO_FORMASI[role];
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-1">
      <div className="translate-y-1">
        <RiggedFighter
          variant={formasi}
          pose="idle"
          facing="right"
          size={compact ? 78 : 112}
        />
      </div>
    </div>
  );
}

function HeroShowcaseCanvas({
  role,
  className = '',
  compact = false,
  mode = 'showcase',
}: {
  role: HeroRole;
  className?: string;
  compact?: boolean;
  mode?: 'showcase' | 'cutscene';
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const meta = HERO_ROLE_META[role];
  const [status, setStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (!hasWebGLSupport()) {
      const tid = setTimeout(() => setStatus('fallback'), 0);
      return () => clearTimeout(tid);
    }

    let cancelled = false;
    let frame = 0;
    let renderer: WebGLRenderer | null = null;
    let scene: Scene | null = null;
    let camera: PerspectiveCamera | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let disposeEnv: (() => void) | null = null;
    let rigHandles: TripoRigHandles | null = null;
    let mixer: AnimationMixer | null = null;
    let introTimer: ReturnType<typeof setTimeout> | null = null;
    let handleContextLost: ((e: Event) => void) | null = null;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const initialize = async () => {
      try {
        const [THREE, { GLTFLoader }, { clone: cloneSkinned }] = await Promise.all([
          import('three'),
          import('three/addons/loaders/GLTFLoader.js'),
          import('three/addons/utils/SkeletonUtils.js'),
        ]);
        if (cancelled || !containerRef.current) return;

        const accentHex = HERO_ROLE_COLORS[role];

        scene = new THREE.Scene();
        scene.add(new THREE.HemisphereLight(0xf1f5ff, 0x0f172a, 2.3));

        const frontFill = new THREE.DirectionalLight(0xffffff, 1.4);
        frontFill.position.set(0.6, 2.6, 5.2);
        scene.add(frontFill);

        const keyLight = new THREE.DirectionalLight(0xfff4de, 2.4);
        keyLight.position.set(-2.2, 5.2, 3.8);
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(accentHex, 3.2);
        rimLight.position.set(2.4, 2.4, -2.4);
        scene.add(rimLight);

        // Glowing holographic pedestal rings
        const outerRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.92, 0.022, 8, 64),
          new THREE.MeshBasicMaterial({
            color: accentHex,
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
          })
        );
        outerRing.rotation.x = Math.PI / 2;
        outerRing.position.y = 0.015;
        scene.add(outerRing);

        const innerRing = new THREE.Mesh(
          new THREE.RingGeometry(0.42, 0.56, 48),
          new THREE.MeshBasicMaterial({
            color: accentHex,
            transparent: true,
            opacity: 0.24,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        );
        innerRing.rotation.x = -Math.PI / 2;
        innerRing.position.y = 0.008;
        scene.add(innerRing);

        const baseDisc = new THREE.Mesh(
          new THREE.CircleGeometry(0.88, 48),
          new THREE.MeshBasicMaterial({
            color: 0x0b1220,
            transparent: true,
            opacity: 0.58,
            depthWrite: false,
          })
        );
        baseDisc.rotation.x = -Math.PI / 2;
        baseDisc.position.y = 0.004;
        scene.add(baseDisc);

        // Drifting energy motes around hero
        const moteCount = 24;
        const motePositions = new Float32Array(moteCount * 3);
        for (let i = 0; i < moteCount; i++) {
          const angle = (i / moteCount) * Math.PI * 2;
          const radius = 0.65 + (i % 4) * 0.26;
          motePositions[i * 3] = Math.cos(angle) * radius;
          motePositions[i * 3 + 1] = 0.15 + ((i * 0.19) % 1.45);
          motePositions[i * 3 + 2] = Math.sin(angle) * radius;
        }
        const moteGeo = new THREE.BufferGeometry();
        moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
        const moteMat = new THREE.PointsMaterial({
          color: accentHex,
          size: 0.045,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        });
        const motes = new THREE.Points(moteGeo, moteMat);
        scene.add(motes);

        const width = Math.max(container.clientWidth, 1);
        const height = Math.max(container.clientHeight, 1);
        camera = new THREE.PerspectiveCamera(mode === 'cutscene' ? 30 : 26, width / height, 0.1, 25);
        camera.position.set(
          mode === 'cutscene' ? -0.35 : 0,
          mode === 'cutscene' ? 0.96 : compact ? 1.18 : 1.24,
          mode === 'cutscene' ? 2.7 : compact ? 3.55 : 3.4
        );
        camera.lookAt(0, mode === 'cutscene' ? 0.88 : 0.76, 0);

        renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: true,
          powerPreference: 'low-power',
          premultipliedAlpha: false,
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
        renderer.setSize(width, height, false);
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.18;
        renderer.domElement.className = 'block h-full w-full';
        renderer.domElement.setAttribute('aria-hidden', 'true');
        handleContextLost = (e: Event) => {
          e.preventDefault();
          cancelled = true;
          setStatus('fallback');
        };
        renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
        container.appendChild(renderer.domElement);
        disposeEnv = await applySceneEnvironment(THREE, renderer, scene, mode === 'cutscene' ? 0.92 : 0.78);
        if (cancelled) {
          disposeEnv();
          return;
        }

        const modelPromise = new GLTFLoader().loadAsync(HERO_MODEL_URLS[role]);
        const timeoutPromise = new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error('GLB load timeout')), 12_000);
        });
        const gltf = await Promise.race([modelPromise, timeoutPromise]);
        if (cancelled || !scene) return;

        const root = new THREE.Group();
        const visual: Object3D = cloneSkinned(gltf.scene);
        const rawBox = new THREE.Box3().setFromObject(visual);
        const rawSize = rawBox.getSize(new THREE.Vector3());
        const scale = (role === 'tank' ? 1.42 : 1.38) / Math.max(rawSize.y, 0.01);
        visual.scale.setScalar(scale);

        const scaledBox = new THREE.Box3().setFromObject(visual);
        const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
        visual.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
        root.add(visual);
        // Tripo GLB menghadap +X saat rot.y = 0 -> rotasi -1.32 rad agar menghadap langsung ke kamera!
        root.rotation.y = -1.32;
        scene.add(root);

        const idleName = findClipName(gltf.animations, 'idle') ?? gltf.animations[0]?.name;
        const baseIdleClip = idleName
          ? gltf.animations.find((c) => c.name === idleName)
          : undefined;
        rigHandles = await setupHeroRig(visual, role, THREE, { facingSign: 1, baseIdleClip });
        if (cancelled) {
          disposeHeroRig(rigHandles);
          rigHandles = null;
          return;
        }
        centerVisualOnIdleStance(visual, root, rigHandles, baseIdleClip, THREE);
        if (mode === 'cutscene') {
          triggerRigFlash(rigHandles, HERO_ROLE_COLORS[role], 0.55);
        }

        mixer = new THREE.AnimationMixer(visual);
        const actions = new Map<string, AnimationAction>();
        gltf.animations.forEach((clip) => {
          actions.set(clip.name, mixer!.clipAction(clip));
        });
        rigHandles.customClips.forEach((clip) => {
          actions.set(clip.name, mixer!.clipAction(clip));
        });

        const burstName =
          role === 'healer'
            ? (findClipName(gltf.animations, 'cast_a_spell') ?? 'dash_strike')
            : 'dash_strike';
        const idleAction = idleName ? actions.get(idleName) : undefined;
        const burstAction = actions.get(burstName);
        let currentRigPose: RigPose = 'idle';
        let burstStartSec = performance.now() / 1000;

        if (burstAction && burstAction !== idleAction && !reducedMotion) {
          currentRigPose = mode === 'cutscene' ? 'ultimate' : 'attack';
          burstStartSec = performance.now() / 1000;
          burstAction.reset();
          burstAction.setLoop(THREE.LoopOnce, 1);
          burstAction.clampWhenFinished = true;
          configureTripoActionPlayback(burstAction, burstName, currentRigPose, role);
          burstAction.play();

          introTimer = setTimeout(() => {
            if (cancelled || !idleAction) return;
            currentRigPose = mode === 'cutscene' ? 'victory' : 'idle';
            const postName = mode === 'cutscene' ? 'cheer_victory' : (idleName ?? 'idle');
            const postAction = actions.get(postName) ?? idleAction;
            postAction.reset().setEffectiveWeight(1).play();
            configureTripoActionPlayback(postAction, postName, currentRigPose, role);
            burstAction.crossFadeTo(postAction, 0.25, false);
          }, mode === 'cutscene' ? 760 : 720);
        } else if (idleAction) {
          idleAction.reset().play();
          configureTripoActionPlayback(idleAction, idleName ?? 'idle', 'idle', role);
        }

        setStatus('ready');

        resizeObserver = new ResizeObserver((entries) => {
          const entry = entries[0];
          if (!entry || !renderer || !camera) return;
          const w = Math.max(entry.contentRect.width, 1);
          const h = Math.max(entry.contentRect.height, 1);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h, false);
        });
        resizeObserver.observe(container);

        let lastTime = performance.now();
        const startedAt = lastTime;
        const animate = (now: number) => {
          if (cancelled || !renderer || !scene || !camera) return;
          const dt = Math.min((now - lastTime) / 1000, 0.05);
          lastTime = now;
          const t = now * 0.001;
          const elapsed = (now - startedAt) * 0.001;

          if (!reducedMotion) {
            mixer?.update(dt);
            if (rigHandles) {
              updateHeroRigProceduralLayer(
                rigHandles,
                currentRigPose,
                t,
                burstStartSec,
                mode === 'cutscene' ? 0.78 : 0.65,
                role.length,
                THREE
              );
            }
            if (mode === 'cutscene') {
              const zoomT = Math.min(elapsed / 1.1, 1);
              const easedZoom = 1 - Math.pow(1 - zoomT, 3);
              camera.position.set(
                -0.35 + easedZoom * 0.48,
                0.96 + easedZoom * 0.14,
                2.75 - easedZoom * 0.65
              );
              camera.lookAt(0, 0.88, 0);
              root.rotation.y = -1.25 - easedZoom * 0.25;
              outerRing.rotation.z = t * 1.9;
              outerRing.scale.setScalar(1 + Math.sin(elapsed * 8) * 0.08);
              innerRing.rotation.z = -t * 1.4;
              motes.rotation.y = t * 1.5;
            } else {
              root.rotation.y = -1.32 + Math.sin(t * 0.85) * 0.28;
              outerRing.rotation.z = t * 0.45;
              innerRing.rotation.z = -t * 0.32;
              motes.rotation.y = t * 0.35;
              motes.position.y = Math.sin(t * 1.4) * 0.05;
            }
          }

          renderer.render(scene, camera);
          frame = requestAnimationFrame(animate);
        };
        frame = requestAnimationFrame(animate);
      } catch {
        if (!cancelled) setStatus('fallback');
      }
    };

    initialize();

    return () => {
      cancelled = true;
      if (introTimer) clearTimeout(introTimer);
      if (frame) cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      mixer?.stopAllAction();
      if (rigHandles) {
        disposeHeroRig(rigHandles);
        rigHandles = null;
      }
      if (scene) {
        scene.traverse((obj) => {
          const mesh = obj as Object3D & { geometry?: { dispose: () => void }; material?: unknown };
          mesh.geometry?.dispose();
          const mat = mesh.material;
          if (Array.isArray(mat)) mat.forEach((m) => (m as { dispose?: () => void }).dispose?.());
          else (mat as { dispose?: () => void } | undefined)?.dispose?.();
        });
      }
      disposeEnv?.();
      if (renderer) {
        if (handleContextLost) {
          renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        }
        renderer.dispose();
        renderer.domElement.remove();
      }
    };
  }, [role, compact, mode]);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div
        className={`pointer-events-none absolute inset-0 bg-gradient-to-t ${meta.glowClass}`}
        aria-hidden="true"
      />
      <div
        ref={containerRef}
        className={`relative h-full w-full transition-opacity duration-300 ${status === 'ready' ? 'opacity-100' : 'opacity-0'}`}
      />
      {status !== 'ready' && <HeroShowcaseFallback role={role} compact={compact} />}
    </div>
  );
}

export default function HeroShowcaseScene({
  formasi,
  className = '',
  compact = false,
  mode = 'showcase',
}: HeroShowcaseSceneProps) {
  const lite3d = useLite3dMode();
  const role: HeroRole = FORMASI_TO_ROLE[formasi];
  const meta = HERO_ROLE_META[role];
  const fallbackNode = (
    <div className={`relative overflow-hidden ${className}`}>
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-t ${meta.glowClass}`} aria-hidden="true" />
      <HeroShowcaseFallback role={role} compact={compact} />
    </div>
  );

  if (lite3d && mode === 'showcase') {
    return fallbackNode;
  }

  return (
    <WebGLErrorBoundary fallback={fallbackNode}>
      <HeroShowcaseCanvas key={`${role}-${mode}`} role={role} className={className} compact={compact} mode={mode} />
    </WebGLErrorBoundary>
  );
}
