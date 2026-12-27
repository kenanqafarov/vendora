"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface HubBeacon {
  lat: number;
  lon: number;
  color: number;
}

const HUBS: HubBeacon[] = [
  { lat: 40.4093, lon: 49.8671, color: 0x10b981 }, // Baku Primary Hub
  { lat: 40.5855, lon: 49.6317, color: 0x10b981 }, // Sumqayit
  { lat: 40.6828, lon: 46.3606, color: 0x0ea5e9 }, // Ganja
  { lat: 41.0082, lon: 28.9784, color: 0x0ea5e9 }, // Istanbul
  { lat: 25.2048, lon: 55.2708, color: 0x8b5cf6 }, // Dubai
  { lat: 51.5072, lon: -0.1276, color: 0x0ea5e9 }, // London
  { lat: 52.52, lon: 13.405, color: 0x10b981 },    // Berlin
  { lat: 40.7128, lon: -74.006, color: 0x8b5cf6 }, // New York
];

// Procedural continental bounding envelopes for realistic land/ocean dot distribution
function isContinentalLand(lat: number, lon: number): boolean {
  // Eurasia
  if (lat > 12 && lat < 72 && lon > -10 && lon < 145) {
    const n = Math.sin(lat * 0.16) * Math.cos(lon * 0.11);
    return n > -0.35;
  }
  // Arabian Peninsula & Middle East / Caucasus
  if (lat > 14 && lat < 46 && lon > 26 && lon < 62) return true;
  // Africa
  if (lat > -35 && lat < 36 && lon > -17 && lon < 51) {
    if (lat < 5 && lon < 8) return false;
    return Math.cos(lat * 0.08) + Math.sin(lon * 0.1) > 0.15;
  }
  // North America
  if (lat > 15 && lat < 70 && lon > -165 && lon < -55) {
    return Math.sin(lat * 0.12) + Math.cos(lon * 0.09) > -0.25;
  }
  // South America
  if (lat > -54 && lat < 13 && lon > -82 && lon < -34) {
    return Math.cos((lat + 18) * 0.09) + Math.sin((lon + 58) * 0.14) > 0.2;
  }
  // Australia & SE Asia Islands
  if (lat > -40 && lat < -11 && lon > 113 && lon < 154) return true;
  return false;
}

function latLonToVec3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

// Create a soft radial glow texture so points look like optical micro-LEDs instead of raw polygons
function createGlowSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.28, "rgba(255,255,255,0.85)");
    grad.addColorStop(0.6, "rgba(255,255,255,0.22)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function LiveGlobe3D({
  variant = "dark",
  className = "h-80 w-full",
}: {
  variant?: "dark" | "watermark" | "luminous";
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDarkTheme, setIsDarkTheme] = useState(false);

  useEffect(() => {
    const checkTheme = () => {
      const root = document.documentElement;
      setIsDarkTheme(
        root.getAttribute("data-theme") === "dark" || root.classList.contains("dark")
      );
    };
    checkTheme();
    const observer = new MutationObserver(checkTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class"],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 520;
    const height = container.clientHeight || 420;
    const isWatermark = variant === "watermark";
    const isLuminous = variant === "luminous";
    const darkSurface = variant === "dark" || isDarkTheme;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    // Slightly further camera in watermark mode so the entire bezel & arcs fit cleanly with zero clipping
    camera.position.z = isWatermark ? 4.15 : isLuminous ? 3.55 : 3.45;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const globeGroup = new THREE.Group();
    rootGroup.add(globeGroup);

    const glowMap = createGlowSpriteTexture();

    // 1. Precision Horological Outer Gimbal Ring (subtle watch-bezel degree ticks)
    const bezelTickCount = 120;
    const bezelPositions: number[] = [];
    const bezelR1 = 1.28;
    for (let i = 0; i < bezelTickCount; i++) {
      const a = (i / bezelTickCount) * Math.PI * 2;
      const isMajor = i % 10 === 0;
      const r2 = isMajor ? 1.325 : 1.302;
      bezelPositions.push(
        Math.cos(a) * bezelR1,
        Math.sin(a) * bezelR1,
        0,
        Math.cos(a) * r2,
        Math.sin(a) * r2,
        0
      );
    }
    const bezelGeo = new THREE.BufferGeometry();
    bezelGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(bezelPositions, 3)
    );
    const bezelMat = new THREE.LineBasicMaterial({
      color: isWatermark ? 0x94a3b8 : 0x38bdf8,
      transparent: true,
      opacity: isWatermark ? 0.25 : 0.22,
    });
    const bezelTicks = new THREE.LineSegments(bezelGeo, bezelMat);
    rootGroup.add(bezelTicks);

    // 2. Core Inner Sphere (adapts live to Dark Theme -> obsidian #141414, Light -> snow #FFFFFF)
    const sphereGeo = new THREE.SphereGeometry(1.13, 64, 64);
    const sphereMat = new THREE.MeshPhysicalMaterial({
      color: darkSurface
        ? 0x141414
        : isLuminous
          ? 0xe0f2fe
          : 0xffffff,
      emissive: darkSurface ? 0x0a0a0a : isLuminous ? 0xdbeafe : 0x000000,
      emissiveIntensity: darkSurface ? 0.5 : isLuminous ? 0.35 : 0,
      roughness: 0.45,
      metalness: darkSurface ? 0.15 : 0.04,
      transparent: true,
      opacity: darkSurface ? 0.94 : isLuminous ? 0.92 : 0.78,
    });
    globeGroup.add(new THREE.Mesh(sphereGeo, sphereMat));

    // 3. Ultra-fine latitude/longitude graticule lines
    const graticuleMat = new THREE.LineBasicMaterial({
      color: darkSurface ? 0x2e2e2e : isLuminous ? 0xbae6fd : 0xcbd5e1,
      transparent: true,
      opacity: darkSurface ? 0.65 : isLuminous ? 0.4 : 0.35,
    });
    for (let lat = -60; lat <= 60; lat += 30) {
      const pts: THREE.Vector3[] = [];
      for (let lon = -180; lon <= 180; lon += 5) {
        pts.push(latLonToVec3(lat, lon, 1.138));
      }
      const g = new THREE.BufferGeometry().setFromPoints(pts);
      globeGroup.add(new THREE.Line(g, graticuleMat));
    }

    // 4. High-Density Continental Dot Matrix (3,400 Fibonacci points filtered by landmass)
    const totalSamples = 3400;
    const landCoords: number[] = [];
    const oceanCoords: number[] = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < totalSamples; i++) {
      const y = 1 - (i / (totalSamples - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = goldenAngle * i;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;

      const lat = Math.asin(y) * (180 / Math.PI);
      const lon = Math.atan2(z, -x) * (180 / Math.PI) - 180;
      const normLon = ((lon + 540) % 360) - 180;

      if (isContinentalLand(lat, normLon)) {
        landCoords.push(x * 1.15, y * 1.15, z * 1.15);
      } else if (i % 5 === 0) {
        oceanCoords.push(x * 1.145, y * 1.145, z * 1.145);
      }
    }

    const landGeo = new THREE.BufferGeometry();
    landGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(landCoords, 3)
    );
    const landMat = new THREE.PointsMaterial({
      color: darkSurface
        ? isWatermark
          ? 0x94a3b8
          : 0x38bdf8
        : isLuminous
          ? 0x38bdf8
          : 0x334155,
      size: isLuminous ? 0.032 : isWatermark ? 0.026 : 0.024,
      map: glowMap,
      transparent: true,
      alphaTest: 0.02,
      opacity: darkSurface ? 0.78 : isLuminous ? 0.9 : 0.58,
    });
    globeGroup.add(new THREE.Points(landGeo, landMat));

    const oceanGeo = new THREE.BufferGeometry();
    oceanGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(oceanCoords, 3)
    );
    const oceanMat = new THREE.PointsMaterial({
      color: darkSurface ? 0x334155 : 0x94a3b8,
      size: 0.015,
      map: glowMap,
      transparent: true,
      alphaTest: 0.02,
      opacity: darkSurface ? 0.35 : 0.22,
    });
    globeGroup.add(new THREE.Points(oceanGeo, oceanMat));

    // 5. Crisp Glowing Pinpoints + Great-Circle Trade Arcs from Baku Hub (NO flat ugly RingGeometry circles)
    const bakuVec = latLonToVec3(HUBS[0]!.lat, HUBS[0]!.lon, 1.158);
    const hubCoords: number[] = [];
    const travelerParticles: Array<{
      curve: THREE.QuadraticBezierCurve3;
      sprite: THREE.Sprite;
      speed: number;
      offset: number;
    }> = [];

    HUBS.forEach((hub, idx) => {
      const pos = latLonToVec3(hub.lat, hub.lon, 1.158);
      hubCoords.push(pos.x, pos.y, pos.z);

      // Subtle optical glow sprite for each city hub
      const hubSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowMap,
          color: hub.color,
          transparent: true,
          opacity: isWatermark ? 0.85 : 1,
        })
      );
      hubSprite.position.copy(pos);
      hubSprite.scale.set(0.065, 0.065, 1);
      globeGroup.add(hubSprite);

      // Elevated 3D great-circle arc from Baku to partner hub
      if (idx > 0) {
        const mid = bakuVec
          .clone()
          .add(pos)
          .multiplyScalar(0.5)
          .normalize()
          .multiplyScalar(1.34 + idx * 0.018);

        const curve = new THREE.QuadraticBezierCurve3(bakuVec, mid, pos);
        const arcPoints = curve.getPoints(44);
        const arcGeo = new THREE.BufferGeometry().setFromPoints(arcPoints);
        const arcMat = new THREE.LineBasicMaterial({
          color: hub.color,
          transparent: true,
          opacity: isWatermark ? 0.28 : 0.42,
        });
        globeGroup.add(new THREE.Line(arcGeo, arcMat));

        // Animated light packet traveling along the arc
        const packetSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: glowMap,
            color: hub.color,
            transparent: true,
            opacity: 0.95,
          })
        );
        packetSprite.scale.set(0.048, 0.048, 1);
        globeGroup.add(packetSprite);
        travelerParticles.push({
          curve,
          sprite: packetSprite,
          speed: 0.22 + (idx % 3) * 0.06,
          offset: idx * 0.17,
        });
      }
    });

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 1.1));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
    dirLight.position.set(4, 3, 5);
    scene.add(dirLight);

    // Orient towards Caucasus / Europe / Middle East
    globeGroup.rotation.y = -2.25;
    globeGroup.rotation.x = 0.36;

    let isDragging = false;
    let prevX = 0;
    let prevY = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      globeGroup.rotation.y += dx * 0.0055;
      globeGroup.rotation.x = Math.max(
        -0.95,
        Math.min(0.95, globeGroup.rotation.x + dy * 0.0055)
      );
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    const dom = renderer.domElement;
    dom.style.cursor = "grab";
    dom.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    let rafId = 0;
    let clock = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      clock += 0.008;

      if (!isDragging) {
        globeGroup.rotation.y += 0.0022;
      }
      // Slow counter-rotation on the horological bezel ticks
      bezelTicks.rotation.z = -clock * 0.15;

      // Update live order packets traveling along trade arcs
      for (const tr of travelerParticles) {
        const u = (clock * tr.speed + tr.offset) % 1;
        const p = tr.curve.getPoint(u);
        tr.sprite.position.copy(p);
      }

      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("resize", onResize);
      glowMap.dispose();
      renderer.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
    };
  }, [variant, isDarkTheme]);

  return <div ref={containerRef} className={className} />;
}
