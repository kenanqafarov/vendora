"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

export function FloatingObjects3D() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 320;
    const height = container.clientHeight || 220;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.z = 5.4;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    // Tactile 2026 studio objects (cobalt translucent cylinder, olive hex prism, warm amber cube, iridescent torus)
    const objects: Array<{ mesh: THREE.Mesh; baseY: number; speed: number; phase: number }> = [];

    const addObj = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      pos: [number, number, number],
      speed: number,
      phase: number
    ) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(pos[0], pos[1], pos[2]);
      scene.add(mesh);
      objects.push({ mesh, baseY: pos[1], speed, phase });
    };

    // 1. Translucent cobalt glass cylinder
    addObj(
      new THREE.CylinderGeometry(0.52, 0.48, 0.95, 24),
      new THREE.MeshPhysicalMaterial({
        color: 0x2563eb,
        roughness: 0.12,
        metalness: 0.05,
        transmission: 0.55,
        transparent: true,
        opacity: 0.9,
      }),
      [1.35, 0.72, 0],
      0.85,
      0
    );

    // 2. Olive green matte hexagonal prism
    addObj(
      new THREE.CylinderGeometry(0.52, 0.48, 0.72, 6),
      new THREE.MeshStandardMaterial({
        color: 0x4d7c0f,
        roughness: 0.78,
        metalness: 0.05,
      }),
      [0.15, -0.58, 0.2],
      0.7,
      1.6
    );

    // 3. Warm terracotta/amber tactile rounded object
    addObj(
      new THREE.DodecahedronGeometry(0.62, 1),
      new THREE.MeshStandardMaterial({
        color: 0xb45309,
        roughness: 0.82,
        metalness: 0.04,
      }),
      [1.45, -0.55, -0.2],
      0.65,
      3.1
    );

    // 4. Iridescent studio torus-knot
    addObj(
      new THREE.TorusKnotGeometry(0.48, 0.17, 90, 16),
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x312e81,
        emissiveIntensity: 0.2,
        roughness: 0.15,
        metalness: 0.25,
        clearcoat: 1,
      }),
      [-1.0, 0.45, 0.1],
      0.95,
      2.2
    );

    scene.add(new THREE.AmbientLight(0xffffff, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(4, 5, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xa78bfa, 1.2);
    rim.position.set(-5, -2, 3);
    scene.add(rim);

    let mouseX = 0;
    let mouseY = 0;
    const onMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      mouseX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.6;
      mouseY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.4;
    };
    container.addEventListener("mousemove", onMove);

    let rafId = 0;
    let t = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      t += 0.014;
      objects.forEach((o) => {
        o.mesh.position.y = o.baseY + Math.sin(t * o.speed + o.phase) * 0.12;
        o.mesh.rotation.x += 0.004 * o.speed;
        o.mesh.rotation.y += 0.006 * o.speed;
      });
      camera.position.x += (mouseX - camera.position.x) * 0.05;
      camera.position.y += (-mouseY - camera.position.y) * 0.05;
      camera.lookAt(0.2, 0, 0);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      container.removeEventListener("mousemove", onMove);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={containerRef} className="h-[210px] w-full" />;
}
