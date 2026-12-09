'use client';

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export interface CameraPose {
  position: [number, number, number];
  forward: [number, number, number];
}

interface FirstPersonOceanCameraProps {
  mobileMoveRef: React.MutableRefObject<{ forward: number; strafe: number; vertical: number }>;
  cameraPoseRef: React.MutableRefObject<CameraPose>;
  resetSignal: number;
}

/**
 * First-person underwater submersible / diver camera:
 * - Drag mouse or touch anywhere on canvas to look around smoothly with inertia.
 * - WASD / Arrow Keys move forward/back/left/right in look direction.
 * - Space/E ascend, Shift/Q/C swim down.
 */
export function FirstPersonOceanCamera({
  mobileMoveRef,
  cameraPoseRef,
  resetSignal,
}: FirstPersonOceanCameraProps) {
  const { camera, gl } = useThree();
  const keysRef = useRef<Record<string, boolean>>({});
  const yawRef = useRef(0);
  const pitchRef = useRef(-0.04);
  const targetYawRef = useRef(0);
  const targetPitchRef = useRef(-0.04);
  const isDraggingRef = useRef(false);
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const velRef = useRef(new THREE.Vector3());

  useEffect(() => {
    camera.position.set(0, -1.5, 11);
    yawRef.current = 0;
    pitchRef.current = -0.04;
    targetYawRef.current = 0;
    targetPitchRef.current = -0.04;
    velRef.current.set(0, 0, 0);
  }, [camera, resetSignal]);

  useEffect(() => {
    const dom = gl.domElement;

    const onPointerDown = (e: PointerEvent) => {
      isDraggingRef.current = true;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDraggingRef.current) return;
      const dx = e.clientX - lastPointerRef.current.x;
      const dy = e.clientY - lastPointerRef.current.y;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };

      targetYawRef.current -= dx * 0.0038;
      targetPitchRef.current = Math.max(
        -Math.PI * 0.44,
        Math.min(Math.PI * 0.44, targetPitchRef.current - dy * 0.0038)
      );
    };

    const onPointerUp = () => {
      isDraggingRef.current = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      keysRef.current[e.key.toLowerCase()] = true;
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [gl]);

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta);
    const t = state.clock.elapsedTime;

    // Smooth angular damping for realistic fluid head movement
    yawRef.current += (targetYawRef.current - yawRef.current) * Math.min(1, dt * 10);
    pitchRef.current += (targetPitchRef.current - pitchRef.current) * Math.min(1, dt * 10);

    const euler = new THREE.Euler(pitchRef.current, yawRef.current, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);

    const k = keysRef.current;
    const mob = mobileMoveRef.current;
    const forwardInput =
      (k['w'] || k['arrowup'] ? 1 : 0) - (k['s'] || k['arrowdown'] ? 1 : 0) + mob.forward;
    const strafeInput =
      (k['d'] || k['arrowright'] ? 1 : 0) - (k['a'] || k['arrowleft'] ? 1 : 0) + mob.strafe;
    const verticalInput =
      (k['e'] || k[' '] ? 1 : 0) - (k['q'] || k['shift'] || k['c'] ? 1 : 0) + mob.vertical;

    const forwardDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const rightDir = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);

    const desiredVel = new THREE.Vector3();
    desiredVel.addScaledVector(forwardDir, forwardInput * 9.5);
    desiredVel.addScaledVector(rightDir, strafeInput * 8.0);
    desiredVel.y += verticalInput * 5.0;

    // Subtle underwater surge & buoyancy drift
    desiredVel.x += Math.sin(t * 0.45) * 0.08;
    desiredVel.y += Math.cos(t * 0.65) * 0.06;

    velRef.current.lerp(desiredVel, Math.min(1, dt * 5.2));
    camera.position.addScaledVector(velRef.current, dt);

    // Keep horizontal exploration within active richly populated ocean sector
    camera.position.x = Math.max(-28, Math.min(28, camera.position.x));
    camera.position.z = Math.max(-28, Math.min(28, camera.position.z));
    camera.position.y = Math.max(-9.5, Math.min(12, camera.position.y));

    cameraPoseRef.current = {
      position: [camera.position.x, camera.position.y, camera.position.z],
      forward: [forwardDir.x, forwardDir.y, forwardDir.z],
    };
  });

  return null;
}
