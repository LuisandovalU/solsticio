import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CameraControls } from '@react-three/drei';
import * as THREE from 'three';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import { getGiftWorldPosition } from '../../utils/physicsRegistry';
import {
  INTRO_DURATION_SECONDS,
  easeOutQuint,
  getIntroElapsed,
} from '../../utils/introTimeline';
import { stepParallax } from '../../utils/parallaxInput';
import { useSceneCapture } from '../../features/story/sceneCapture';

export function CameraDirector() {
  const controlsRef = useRef<CameraControls>(null);
  const selectedGiftId = useSolsticioStore((s) => s.selectedGiftId);
  const isLeaveGiftOpen = useSolsticioStore((s) => s.isLeaveGiftOpen);
  const isCreateTreeOpen = useSolsticioStore((s) => s.isCreateTreeOpen);
  const setIntroComplete = useSolsticioStore((s) => s.setIntroComplete);
  const capturing = useSceneCapture();
  const { size, camera } = useThree();

  useEffect(() => {
    camera.layers.enable(1);
  }, [camera]);

  const isUserInteracting = useRef(false);
  const lastInteractionEndedAt = useRef(0);
  const prevSelectedRef = useRef<string | null>(null);
  const introDoneRef = useRef(false);
  const initializedIntroPose = useRef(false);
  const giftPosVec = useRef(new THREE.Vector3());

  // Responsive editorial master framing:
  // On desktop, masterZ = 9.48 (so camera dollies INWARD from z = 10.5 -> 9.48 over 1.8s)
  const aspect = size.width / Math.max(1, size.height);
  const isPortrait = aspect < 0.88;

  const masterZ = isPortrait ? 15.6 : aspect < 1.15 ? 9.85 : 9.48;
  const masterX = isPortrait ? 3.55 : 2.38;
  const masterCamY = isPortrait ? 3.45 : 2.98;
  const masterTargetY = isPortrait ? 2.74 : 2.48;
  const masterHorizDist = Math.hypot(masterX, masterZ);
  const storyAspect = 1080 / 1920;
  // Story posts are 9:16: zoom out just enough so a full-bleed crop keeps the whole tree centered.
  const captureZoom =
    aspect < storyAspect ? Math.min(1.36, storyAspect / Math.max(aspect, 0.38)) : 1.04;
  const customizerSidePanel = isCreateTreeOpen && size.width >= 1024;
  const customizerBottomSheet = isCreateTreeOpen && size.width < 1024;
  const frameDist = capturing
    ? masterHorizDist * captureZoom
    : customizerBottomSheet
      ? masterHorizDist * (isPortrait ? 1.1 : 1.06)
      : customizerSidePanel
        ? masterHorizDist * 1.02
        : masterHorizDist;
  const frameTargetX = capturing
    ? 0
    : customizerSidePanel
      ? Math.min(2.8, 1.15 + (420 / Math.max(size.width, 1)) * 3.2)
      : 0;
  const frameTargetY = capturing
    ? masterTargetY - (isPortrait ? 0.05 : 0.02)
    : customizerBottomSheet
      ? masterTargetY - (isPortrait ? 2.05 : 1.55)
      : masterTargetY;
  const frameCamY = capturing
    ? masterCamY
    : customizerBottomSheet
      ? masterCamY - 0.15
      : masterCamY;

  // Starting pose for the 1.8s opening dolly-in (exact z = 10.5 on desktop; proportional wider Z on portrait)
  const introStartZ = isPortrait ? masterZ + 1.9 : 10.5;
  const introStartX = isPortrait ? 2.25 : 1.48;
  const introStartY = isPortrait ? 3.82 : 3.34;
  const introStartTargetY = isPortrait ? 2.46 : 2.22;

  // Set exact initial t=0 dolly-in pose on mount without transition lag
  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl || initializedIntroPose.current) return;
    initializedIntroPose.current = true;
    void ctrl.setLookAt(
      introStartX,
      introStartY,
      introStartZ,
      0,
      introStartTargetY,
      0,
      false
    );
  }, [introStartX, introStartY, introStartZ, introStartTargetY]);

  // Reframe smoothly on viewport resize once the 1.8s opening dolly-in has completed
  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl || !introDoneRef.current || capturing || selectedGiftId) return;

    const currentAzimuth = ctrl.azimuthAngle || Math.atan2(masterX, masterZ);
    const camX = Math.sin(currentAzimuth) * frameDist;
    const camZ = Math.cos(currentAzimuth) * frameDist;
    void ctrl.setLookAt(camX, frameCamY, camZ, frameTargetX, frameTargetY, 0, true);
  }, [
    frameDist,
    frameTargetY,
    frameCamY,
    frameTargetX,
    masterX,
    masterZ,
    selectedGiftId,
    capturing,
  ]);

  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;

    if (capturing) {
      if (!introDoneRef.current) {
        introDoneRef.current = true;
        setIntroComplete(true);
      }
      const azimuth = Math.atan2(masterX, masterZ);
      ctrl.smoothTime = 0.08;
      void ctrl.setLookAt(
        Math.sin(azimuth) * frameDist,
        frameCamY,
        Math.cos(azimuth) * frameDist,
        frameTargetX,
        frameTargetY,
        0,
        false
      );
      return;
    }

    if (!introDoneRef.current || selectedGiftId) return;

    const azimuth = Math.atan2(masterX, masterZ);
    const camX = Math.sin(azimuth) * frameDist;
    const camZ = Math.cos(azimuth) * frameDist;
    ctrl.smoothTime = 0.55;
    void ctrl.setLookAt(camX, frameCamY, camZ, frameTargetX, frameTargetY, 0, true);
  }, [
    capturing,
    isCreateTreeOpen,
    frameDist,
    frameCamY,
    frameTargetX,
    frameTargetY,
    masterX,
    masterZ,
    selectedGiftId,
    setIntroComplete,
  ]);

  // Fly camera to close-up of selected gift, or glide back to editorial master shot on close
  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl || capturing) return;

    if (selectedGiftId) {
      // If user clicks a gift early, immediately mark intro finished
      if (!introDoneRef.current) {
        introDoneRef.current = true;
        setIntroComplete(true);
      }

      const worldPos = getGiftWorldPosition(selectedGiftId, giftPosVec.current);
      if (worldPos) {
        const radial = new THREE.Vector2(worldPos.x, worldPos.z);
        if (radial.lengthSq() < 0.001) {
          radial.set(0, 1);
        } else {
          radial.normalize();
        }

        const angle = Math.atan2(radial.x, radial.y) + 0.26;
        const closeDist = isPortrait ? 2.35 : 1.92;
        const camX = worldPos.x + Math.sin(angle) * closeDist;
        const camZ = worldPos.z + Math.cos(angle) * closeDist;
        const camY = Math.max(0.72, worldPos.y + (isPortrait ? 0.88 : 0.72));
        const targetY = worldPos.y + (isPortrait ? 0.02 : 0.12);

        ctrl.smoothTime = 0.52;
        void ctrl.setLookAt(camX, camY, camZ, worldPos.x, targetY, worldPos.z, true);
      }
    } else if (prevSelectedRef.current !== null) {
      const azimuth = ctrl.azimuthAngle;
      const camX = Math.sin(azimuth) * frameDist;
      const camZ = Math.cos(azimuth) * frameDist;

      ctrl.smoothTime = 0.62;
      void ctrl.setLookAt(camX, frameCamY, camZ, frameTargetX, frameTargetY, 0, true);
    }

    prevSelectedRef.current = selectedGiftId;
  }, [
    selectedGiftId,
    capturing,
    isPortrait,
    frameDist,
    frameCamY,
    frameTargetX,
    frameTargetY,
    setIntroComplete,
  ]);

  useFrame((state, delta) => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;

    // 1. Opening 1.8s Cinematic Dolly-In Choreography (z = 10.5 -> Master Editorial Shot)
    if (!introDoneRef.current) {
      const elapsed = getIntroElapsed(state.clock.getElapsedTime());

      if (!isUserInteracting.current && !selectedGiftId) {
        const progress = Math.min(1, elapsed / INTRO_DURATION_SECONDS);
        const eased = easeOutQuint(progress);

        const camX = THREE.MathUtils.lerp(introStartX, masterX, eased);
        const camY = THREE.MathUtils.lerp(introStartY, masterCamY, eased);
        const camZ = THREE.MathUtils.lerp(introStartZ, masterZ, eased);
        const targetY = THREE.MathUtils.lerp(introStartTargetY, masterTargetY, eased);

        void ctrl.setLookAt(camX, camY, camZ, 0, targetY, 0, false);
      }

      if (elapsed >= INTRO_DURATION_SECONDS) {
        introDoneRef.current = true;
        lastInteractionEndedAt.current = performance.now() - 900;
        setIntroComplete(true);
      }
      return;
    }

    // 2. Live micro-tracking when inspecting an open levitating gift close-up
    if (selectedGiftId && !isUserInteracting.current) {
      const pos = getGiftWorldPosition(selectedGiftId, giftPosVec.current);
      if (pos) {
        const elapsed = state.clock.getElapsedTime();
        const floatOffset = Math.sin(elapsed * 1.4) * 0.015;
        const targetY = pos.y + (isPortrait ? 0.02 : 0.12) + floatOffset;
        void ctrl.setTarget(pos.x, targetY, pos.z, true);
      }
      return;
    }

    // 3. Gentle idle auto-orbit + 35mm cinema breathing & subtle vitrine mouse parallax
    if (
      !capturing &&
      !selectedGiftId &&
      !isLeaveGiftOpen &&
      !isCreateTreeOpen &&
      !isUserInteracting.current
    ) {
      const idleSeconds = (performance.now() - lastInteractionEndedAt.current) / 1000;
      const elapsed = state.clock.getElapsedTime();
      if (idleSeconds > 1.8) {
        ctrl.azimuthAngle += Math.min(delta, 0.05) * 0.082;
      }
      if (idleSeconds > 0.6) {
        const parallax = stepParallax(delta);
        const parallaxX = parallax.x * 0.16;
        const parallaxZ = -parallax.y * 0.09;
        const cinemaBreathY =
          masterTargetY + parallax.y * 0.1 + Math.sin(elapsed * 0.58) * 0.038;
        void ctrl.setTarget(parallaxX, cinemaBreathY, parallaxZ, true);
      }
    }
  });

  return (
    <CameraControls
      ref={controlsRef}
      makeDefault
      smoothTime={0.48}
      draggingSmoothTime={0.14}
      minDistance={1.45}
      maxDistance={20.5}
      minPolarAngle={0.32}
      maxPolarAngle={Math.PI * 0.505}
      dollyToCursor={false}
      onStart={() => {
        isUserInteracting.current = true;
      }}
      onEnd={() => {
        isUserInteracting.current = false;
        lastInteractionEndedAt.current = performance.now();
      }}
    />
  );
}
