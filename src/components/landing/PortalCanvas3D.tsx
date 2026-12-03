import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { ResolvedOpportuneTheme } from '../../app/ThemeContext';

const PORTAL_3D_COLORS: Record<
  ResolvedOpportuneTheme,
  {
    primary: number;
    secondary: number;
    accent: number;
    metalTint: number;
  }
> = {
  dark: {
    primary: 0xc7f36b,
    secondary: 0x55d6be,
    accent: 0x818cf8,
    metalTint: 0x2a3552,
  },
  light: {
    primary: 0x315efb,
    secondary: 0x24b8a6,
    accent: 0xff826e,
    metalTint: 0x293b5f,
  },
  warm: {
    primary: 0xc66b4e,
    secondary: 0x89966b,
    accent: 0xe4ac50,
    metalTint: 0x453930,
  },
  aurora: {
    primary: 0x9b91c8,
    secondary: 0x72b7ae,
    accent: 0x91b6c9,
    metalTint: 0x202e39,
  },
  custom: {
    primary: 0x9b91c8,
    secondary: 0x72b7ae,
    accent: 0x91b6c9,
    metalTint: 0x202e39,
  },
};

interface PortalCanvas3DProps {
  theme: ResolvedOpportuneTheme;
  mouseNorm: { x: number; y: number };
  onWebGLUnsupported: () => void;
}

export function PortalCanvas3D({
  theme,
  mouseNorm,
  onWebGLUnsupported,
}: PortalCanvas3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const mouseTargetRef = useRef(mouseNorm);
  mouseTargetRef.current = mouseNorm;

  const sceneRefs = useRef<{
    primaryLight?: THREE.PointLight;
    secondaryLight?: THREE.PointLight;
    accentLight?: THREE.PointLight;
    outerMetalMat?: THREE.MeshStandardMaterial;
    innerGlassMat?: THREE.MeshPhysicalMaterial;
    coreMat?: THREE.MeshPhysicalMaterial;
    cageMat?: THREE.MeshBasicMaterial;
    satelliteMats: THREE.MeshStandardMaterial[];
  }>({ satelliteMats: [] });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      onWebGLUnsupported();
      return;
    }

    const width = container.clientWidth || 520;
    const height = container.clientHeight || 500;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0.1, 6.4);

    const colors = PORTAL_3D_COLORS[theme];

    // Lighting with real shadow casting
    const ambient = new THREE.AmbientLight(0xffffff, 0.65);
    scene.add(ambient);

    const keyDir = new THREE.DirectionalLight(0xffffff, 1.45);
    keyDir.position.set(3.5, 4.5, 5);
    keyDir.castShadow = true;
    keyDir.shadow.mapSize.width = 512;
    keyDir.shadow.mapSize.height = 512;
    scene.add(keyDir);

    const primaryLight = new THREE.PointLight(colors.primary, 6.5, 14);
    primaryLight.position.set(-2.4, 1.8, 2.4);
    scene.add(primaryLight);

    const secondaryLight = new THREE.PointLight(colors.secondary, 5.5, 14);
    secondaryLight.position.set(2.4, -1.5, 2.2);
    scene.add(secondaryLight);

    const accentLight = new THREE.PointLight(colors.accent, 4.5, 12);
    accentLight.position.set(0, 2.5, -1.8);
    scene.add(accentLight);

    // Master portal group (mouse-responsive)
    const portalGroup = new THREE.Group();
    scene.add(portalGroup);

    // 1. Outer Sculpted Metallic Portal Ring
    const outerRingGeo = new THREE.TorusGeometry(1.62, 0.085, 24, 96);
    const outerMetalMat = new THREE.MeshStandardMaterial({
      color: colors.metalTint,
      metalness: 0.88,
      roughness: 0.18,
    });
    const outerRing = new THREE.Mesh(outerRingGeo, outerMetalMat);
    outerRing.castShadow = true;
    outerRing.receiveShadow = true;
    portalGroup.add(outerRing);

    // 2. Translucent Refractive Aperture Torus
    const glassRingGeo = new THREE.TorusGeometry(1.36, 0.11, 24, 72);
    const innerGlassMat = new THREE.MeshPhysicalMaterial({
      color: colors.secondary,
      transparent: true,
      opacity: 0.42,
      roughness: 0.1,
      metalness: 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const glassRing = new THREE.Mesh(glassRingGeo, innerGlassMat);
    glassRing.rotation.x = 0.35;
    glassRing.rotation.y = 0.25;
    portalGroup.add(glassRing);

    // 3. Precision Metallic Gimbal Ring
    const gimbalGeo = new THREE.TorusGeometry(1.12, 0.032, 16, 72);
    const gimbalRing = new THREE.Mesh(gimbalGeo, outerMetalMat);
    gimbalRing.rotation.x = -0.55;
    gimbalRing.rotation.y = 0.42;
    gimbalRing.castShadow = true;
    portalGroup.add(gimbalRing);

    // 4. Central Luminous Faceted Core + Wireframe Cage
    const coreGeo = new THREE.OctahedronGeometry(0.52, 0);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: colors.primary,
      emissive: colors.primary,
      emissiveIntensity: 0.32,
      metalness: 0.25,
      roughness: 0.12,
      transparent: true,
      opacity: 0.88,
      clearcoat: 1.0,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.castShadow = true;
    portalGroup.add(coreMesh);

    const cageGeo = new THREE.IcosahedronGeometry(0.74, 0);
    const cageMat = new THREE.MeshBasicMaterial({
      color: colors.accent,
      wireframe: true,
      transparent: true,
      opacity: 0.48,
    });
    const cageMesh = new THREE.Mesh(cageGeo, cageMat);
    portalGroup.add(cageMesh);

    // 5. Four Independent Orbiting Opportunity Satellites
    const satelliteSpecs = [
      {
        geo: new THREE.OctahedronGeometry(0.18, 0),
        color: colors.primary,
        radius: 2.15,
        speed: 0.36,
        tiltX: 0.35,
        tiltZ: 0.2,
        phase: 0.4,
      },
      {
        geo: new THREE.IcosahedronGeometry(0.16, 0),
        color: colors.secondary,
        radius: 2.25,
        speed: -0.28,
        tiltX: -0.45,
        tiltZ: 0.3,
        phase: 2.1,
      },
      {
        geo: new THREE.BoxGeometry(0.24, 0.24, 0.24),
        color: colors.accent,
        radius: 1.98,
        speed: 0.42,
        tiltX: 0.55,
        tiltZ: -0.35,
        phase: 3.8,
      },
      {
        geo: new THREE.TetrahedronGeometry(0.19, 0),
        color: colors.primary,
        radius: 2.35,
        speed: -0.33,
        tiltX: -0.22,
        tiltZ: -0.45,
        phase: 5.1,
      },
    ];

    const satelliteMats: THREE.MeshStandardMaterial[] = [];
    const satellites = satelliteSpecs.map((spec) => {
      const mat = new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.color,
        emissiveIntensity: 0.28,
        metalness: 0.65,
        roughness: 0.22,
      });
      satelliteMats.push(mat);
      const mesh = new THREE.Mesh(spec.geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      portalGroup.add(mesh);
      return { mesh, spec };
    });

    sceneRefs.current = {
      primaryLight,
      secondaryLight,
      accentLight,
      outerMetalMat,
      innerGlassMat,
      coreMat,
      cageMat,
      satelliteMats,
    };

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 520;
      const h = container.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      const elapsed = clock.getElapsedTime();

      // Mouse-responsive subtle rotation
      const targetRotY = mouseTargetRef.current.x * 0.26;
      const targetRotX = -mouseTargetRef.current.y * 0.2;
      portalGroup.rotation.y += (targetRotY - portalGroup.rotation.y) * 0.06;
      portalGroup.rotation.x += (targetRotX - portalGroup.rotation.x) * 0.06;

      // Slow architectural orbital motion
      outerRing.rotation.x = Math.sin(elapsed * 0.25) * 0.14 + 0.12;
      outerRing.rotation.y = elapsed * 0.12;

      glassRing.rotation.z = -elapsed * 0.22;
      glassRing.rotation.x = 0.35 + Math.cos(elapsed * 0.3) * 0.15;

      gimbalRing.rotation.y = elapsed * 0.28;
      gimbalRing.rotation.z = Math.sin(elapsed * 0.35) * 0.25;

      coreMesh.rotation.y = elapsed * 0.45;
      coreMesh.rotation.x = Math.sin(elapsed * 0.5) * 0.25;
      cageMesh.rotation.y = -elapsed * 0.32;
      cageMesh.rotation.z = elapsed * 0.18;

      // Independent satellite orbits
      for (const { mesh, spec } of satellites) {
        const angle = elapsed * spec.speed + spec.phase;
        const x = Math.cos(angle) * spec.radius;
        const z = Math.sin(angle) * spec.radius * 0.55;
        const y =
          Math.sin(angle + spec.tiltX) * spec.radius * 0.45 +
          Math.cos(elapsed * 0.9 + spec.phase) * 0.08;
        mesh.position.set(x, y, z);
        mesh.rotation.x += 0.012;
        mesh.rotation.y += 0.016;
      }

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);

      outerRingGeo.dispose();
      glassRingGeo.dispose();
      gimbalGeo.dispose();
      coreGeo.dispose();
      cageGeo.dispose();
      outerMetalMat.dispose();
      innerGlassMat.dispose();
      coreMat.dispose();
      cageMat.dispose();
      satellites.forEach(({ spec }) => spec.geo.dispose());
      satelliteMats.forEach((m) => m.dispose());
      renderer.dispose();
    };
    // Mount WebGL once; live theme updates happen via sceneRefs effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onWebGLUnsupported]);

  // Dynamically update lighting and material colors when theme changes
  useEffect(() => {
    const colors = PORTAL_3D_COLORS[theme];
    const refs = sceneRefs.current;
    refs.primaryLight?.color.setHex(colors.primary);
    refs.secondaryLight?.color.setHex(colors.secondary);
    refs.accentLight?.color.setHex(colors.accent);
    refs.outerMetalMat?.color.setHex(colors.metalTint);
    refs.innerGlassMat?.color.setHex(colors.secondary);
    refs.coreMat?.color.setHex(colors.primary);
    refs.coreMat?.emissive.setHex(colors.primary);
    refs.cageMat?.color.setHex(colors.accent);

    const satColors = [colors.primary, colors.secondary, colors.accent, colors.primary];
    refs.satelliteMats.forEach((mat, idx) => {
      const hex = satColors[idx % satColors.length];
      mat.color.setHex(hex);
      mat.emissive.setHex(hex);
    });
  }, [theme]);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}

export default PortalCanvas3D;
