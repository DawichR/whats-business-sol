'use client';

import {
  ContactShadows,
  Environment,
  Float,
  Lightformer,
  OrbitControls,
  RoundedBox,
} from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

/*
 * Login hero: a protection shield with a keyhole, a golden key that circles and spins around it,
 * and the things the brokerage insures (car, home, health) floating on a round pedestal.
 * Everything is built from primitives in code: no models, textures or HDR files to download.
 */

const GREEN = '#1f4d3f';
const GOLD = '#c9a24a';
const CREAM = '#efe9dc';

function shieldShape(scale = 1): THREE.Shape {
  const s = new THREE.Shape();
  const w = 1.05 * scale;
  const top = 1.25 * scale;
  const bottom = -1.45 * scale;
  s.moveTo(0, top);
  s.bezierCurveTo(w * 0.45, top - 0.02, w * 0.8, top - 0.18 * scale, w, top - 0.12 * scale);
  s.bezierCurveTo(w * 1.02, 0.2 * scale, w * 0.85, -0.75 * scale, 0, bottom);
  s.bezierCurveTo(-w * 0.85, -0.75 * scale, -w * 1.02, 0.2 * scale, -w, top - 0.12 * scale);
  s.bezierCurveTo(-w * 0.8, top - 0.18 * scale, -w * 0.45, top - 0.02, 0, top);
  return s;
}

function keyholeShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(0, 0.22, 0.2, 0, Math.PI * 2, false);
  return s;
}

function heartShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, -0.35);
  s.bezierCurveTo(-0.05, -0.3, -0.45, -0.05, -0.45, 0.17);
  s.bezierCurveTo(-0.45, 0.4, -0.2, 0.48, 0, 0.28);
  s.bezierCurveTo(0.2, 0.48, 0.45, 0.4, 0.45, 0.17);
  s.bezierCurveTo(0.45, -0.05, 0.05, -0.3, 0, -0.35);
  return s;
}

/**
 * Turns a curved Shape into a clean polygon before extruding. A path that ends on its start point
 * (or repeats points) makes the cap triangulation fail, leaving holes in the front face.
 */
function cleanShape(shape: THREE.Shape, divisions = 64): THREE.Shape {
  const points: THREE.Vector2[] = [];
  for (const p of shape.getPoints(divisions)) {
    const last = points[points.length - 1];
    if (!last || last.distanceTo(p) > 1e-4) points.push(p);
  }
  const first = points[0];
  const last = points[points.length - 1];
  if (first && last && points.length > 3 && first.distanceTo(last) < 1e-4) points.pop();
  return new THREE.Shape(points);
}

const extrude = (depth: number, bevel: number) => ({
  depth,
  bevelEnabled: true,
  bevelThickness: bevel,
  bevelSize: bevel,
  bevelSegments: 4,
  curveSegments: 12,
});

function Shield() {
  const group = useRef<THREE.Group>(null);
  const body = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(cleanShape(shieldShape(1)), extrude(0.28, 0.04));
    g.center();
    return g;
  }, []);
  const rim = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(cleanShape(shieldShape(1.1)), extrude(0.16, 0.04));
    g.center();
    return g;
  }, []);
  const hole = useMemo(() => new THREE.ExtrudeGeometry(cleanShape(keyholeShape()), extrude(0.08, 0.02)), []);
  const slot = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.08, 0.14);
    s.lineTo(0.08, 0.14);
    s.lineTo(0.14, -0.36);
    s.lineTo(-0.14, -0.36);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, extrude(0.08, 0.02));
  }, []);

  useFrame((state) => {
    if (!group.current) return;
    // Gentle sway so the clearcoat catches the light.
    group.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.5) * 0.45;
  });

  return (
    <Float speed={1.4} rotationIntensity={0.15} floatIntensity={0.6}>
      <group ref={group} position={[0, 1.75, 0]}>
        {/* Rim sits fully behind the green face so the two never share a surface. */}
        <mesh geometry={rim} position={[0, 0, -0.12]} castShadow>
          <meshStandardMaterial color={GOLD} metalness={0.9} roughness={0.28} />
        </mesh>
        <mesh geometry={body} castShadow>
          <meshPhysicalMaterial color={GREEN} roughness={0.32} clearcoat={1} clearcoatRoughness={0.15} />
        </mesh>
        <group position={[0, 0.05, 0.19]}>
          <mesh geometry={hole}>
            <meshStandardMaterial color={GOLD} metalness={0.9} roughness={0.25} />
          </mesh>
          <mesh geometry={slot}>
            <meshStandardMaterial color={GOLD} metalness={0.9} roughness={0.25} />
          </mesh>
        </group>
      </group>
    </Float>
  );
}

/** Golden key that orbits the shield and spins on its own axis. */
function OrbitingKey() {
  const orbit = useRef<THREE.Group>(null);
  const key = useRef<THREE.Group>(null);
  const gold = useMemo(
    () => new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.95, roughness: 0.22 }),
    [],
  );
  useFrame((_, dt) => {
    if (orbit.current) orbit.current.rotation.y += dt * 0.6;
    if (key.current) key.current.rotation.x += dt * 2.2;
  });
  return (
    <group ref={orbit} position={[0, 1.75, 0]}>
      <group position={[1.95, 0.35, 0]} rotation={[0, 0, -0.35]}>
        <group ref={key}>
          {/* bow */}
          <mesh material={gold} position={[-0.55, 0, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[0.2, 0.065, 20, 48]} />
          </mesh>
          {/* shaft */}
          <mesh material={gold} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.045, 0.045, 0.75, 20]} />
          </mesh>
          {/* bits */}
          <mesh material={gold} position={[0.24, -0.09, 0]} castShadow>
            <boxGeometry args={[0.07, 0.16, 0.07]} />
          </mesh>
          <mesh material={gold} position={[0.34, -0.07, 0]} castShadow>
            <boxGeometry args={[0.07, 0.12, 0.07]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function Car(props: { position: [number, number, number]; rotation?: [number, number, number] }) {
  const wheel = useMemo(() => new THREE.CylinderGeometry(0.13, 0.13, 0.08, 24), []);
  const tire = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2b2b2b', roughness: 0.8 }), []);
  const wheels: [number, number, number][] = [
    [-0.32, 0.13, 0.25],
    [0.32, 0.13, 0.25],
    [-0.32, 0.13, -0.25],
    [0.32, 0.13, -0.25],
  ];
  return (
    <group position={props.position} rotation={props.rotation ?? [0, 0, 0]}>
      <RoundedBox args={[1, 0.28, 0.5]} radius={0.08} smoothness={4} position={[0, 0.3, 0]} castShadow>
        <meshPhysicalMaterial color="#a8392f" roughness={0.35} clearcoat={1} />
      </RoundedBox>
      <RoundedBox args={[0.55, 0.24, 0.44]} radius={0.07} smoothness={4} position={[-0.05, 0.52, 0]} castShadow>
        <meshPhysicalMaterial color="#cfe3ea" roughness={0.1} transmission={0.2} />
      </RoundedBox>
      {wheels.map((p) => (
        <mesh key={p.join()} geometry={wheel} material={tire} position={p} rotation={[Math.PI / 2, 0, 0]} />
      ))}
    </group>
  );
}

function House(props: { position: [number, number, number]; rotation?: [number, number, number] }) {
  return (
    <group position={props.position} rotation={props.rotation ?? [0, 0, 0]}>
      <RoundedBox args={[0.7, 0.55, 0.6]} radius={0.04} smoothness={4} position={[0, 0.28, 0]} castShadow>
        <meshStandardMaterial color={CREAM} roughness={0.7} />
      </RoundedBox>
      <mesh position={[0, 0.78, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[0.6, 0.45, 4]} />
        <meshStandardMaterial color="#2f5d94" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.17, 0.305]}>
        <boxGeometry args={[0.16, 0.3, 0.02]} />
        <meshStandardMaterial color={GREEN} />
      </mesh>
    </group>
  );
}

function Heart(props: { position: [number, number, number] }) {
  const geo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(cleanShape(heartShape()), extrude(0.16, 0.05));
    g.center();
    return g;
  }, []);
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ref.current) return;
    const beat = 1 + Math.max(0, Math.sin(state.clock.elapsedTime * 3)) * 0.06;
    ref.current.scale.setScalar(beat);
    ref.current.rotation.y += 0.01;
  });
  return (
    <mesh ref={ref} geometry={geo} position={props.position} castShadow>
      <meshPhysicalMaterial color="#d2504a" roughness={0.3} clearcoat={1} />
    </mesh>
  );
}

function Pedestal() {
  return (
    <group>
      <mesh position={[0, -0.18, 0]} receiveShadow>
        <cylinderGeometry args={[2.9, 3, 0.36, 96]} />
        <meshStandardMaterial color="#e7e3d8" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[2.88, 96]} />
        <meshStandardMaterial color="#ece8de" roughness={1} />
      </mesh>
    </group>
  );
}

export default function ShieldScene() {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 3.2, 11.5], fov: 34 }}
      gl={{ antialias: true }}
      style={{ position: 'absolute', inset: 0 }}
    >
      <color attach="background" args={['#efede7']} />
      <hemisphereLight args={['#ffffff', '#d8d2c4', 0.8]} />
      <directionalLight
        position={[4, 7, 5]}
        intensity={1.6}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />

      <group position={[0, -0.6, 0]}>
        <Pedestal />
        <Shield />
        <OrbitingKey />
        <Float speed={1.2} floatIntensity={0.25} rotationIntensity={0.1}>
          <Car position={[-1.75, 0.02, 0.9]} rotation={[0, 0.6, 0]} />
        </Float>
        <Float speed={1} floatIntensity={0.2} rotationIntensity={0.1}>
          <House position={[1.7, 0.02, 0.8]} rotation={[0, -0.5, 0]} />
        </Float>
        <Float speed={1.6} floatIntensity={0.5}>
          <Heart position={[0.15, 0.55, 1.75]} />
        </Float>
        <ContactShadows position={[0, 0.01, 0]} opacity={0.35} scale={6} blur={2.4} far={3} />
      </group>

      {/* Soft studio reflections, generated locally (no HDR download). */}
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2} position={[0, 5, -6]} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[-6, 2, 2]} rotation={[0, Math.PI / 2, 0]} scale={[6, 3, 1]} />
        <Lightformer form="circle" intensity={1.5} position={[5, 4, 4]} scale={2} />
      </Environment>

      <OrbitControls
        enableZoom={false}
        enablePan={false}
        autoRotate
        autoRotateSpeed={0.6}
        minPolarAngle={Math.PI / 3.2}
        maxPolarAngle={Math.PI / 2.1}
        target={[0, 0.6, 0]}
      />
    </Canvas>
  );
}
