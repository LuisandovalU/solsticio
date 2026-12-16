import { useEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { brushGiftsNearCursor } from '../../utils/physicsRegistry';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import { soundEngine } from '../../utils/soundEngine';

/**
 * Zero-mesh mathematical ray-plane sensor (y = 0.20 above the terrazzo pedestal).
 * Converts rapid cursor sweeps across the gifts into calibrated physical nudges and spins
 * without adding any invisible geometry that could affect ContactShadows, N8AO, or raycast clicks.
 */
export function CursorWindSensor() {
  const { camera, gl } = useThree();

  const pedestalPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.2), []);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);
  const hitPoint = useMemo(() => new THREE.Vector3(), []);

  const prevWorldPos = useRef<THREE.Vector3 | null>(null);
  const prevTimeMs = useRef<number>(0);

  useEffect(() => {
    const dom = gl.domElement;

    const onPointerMove = (e: PointerEvent) => {
      // Only brush gifts during free cursor hover sweeps (or Shift+drag) so normal drag stays dedicated to CameraControls orbit
      if (e.buttons !== 0 && !e.shiftKey) {
        prevWorldPos.current = null;
        return;
      }

      const state = useSolsticioStore.getState();
      if (state.isLeaveGiftOpen || !state.introComplete) {
        prevWorldPos.current = null;
        return;
      }

      const rect = dom.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.ray.intersectPlane(pedestalPlane, hitPoint);

      if (!hit || Math.hypot(hit.x, hit.z) > 2.75) {
        prevWorldPos.current = null;
        return;
      }

      const now = performance.now();
      if (prevWorldPos.current !== null) {
        const dt = (now - prevTimeMs.current) / 1000;
        if (dt > 0.002 && dt < 0.12) {
          const vx = (hit.x - prevWorldPos.current.x) / dt;
          const vz = (hit.z - prevWorldPos.current.z) / dt;

          const nudgedIds = brushGiftsNearCursor(hit, vx, vz);
          if (nudgedIds.length > 0) {
            const firstGift = state.gifts.find((g) => g.id === nudgedIds[0]);
            if (firstGift) {
              soundEngine.playCursorBrush(firstGift.archetype);
            }
          }
        }
      } else {
        prevWorldPos.current = new THREE.Vector3();
      }

      prevWorldPos.current.copy(hit);
      prevTimeMs.current = now;
    };

    const onPointerLeave = () => {
      prevWorldPos.current = null;
    };

    dom.addEventListener('pointermove', onPointerMove, { passive: true });
    dom.addEventListener('pointerleave', onPointerLeave, { passive: true });
    return () => {
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [camera, gl, ndc, pedestalPlane, raycaster, hitPoint]);

  return null;
}
