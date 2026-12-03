import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Disc, Orbit, Sparkles } from 'lucide-react';
import {
  discPointToHsl,
  hexToHsl,
  hexToRgb,
  hslToDiscPoint,
  hslToHex,
  normalizeHexColor,
  type CustomPaletteTokenKey,
  type CustomThemePalette,
} from '../../lib/theme/themeSystem';

export type ColorLabMode = 'aurora' | 'orbit' | 'disc';

const DISC_RADIUS = 1.42;

interface TokenMeta {
  key: CustomPaletteTokenKey;
  label: string;
  shortLabel: string;
  role: string;
}

const TOKEN_META: TokenMeta[] = [
  { key: 'bg', label: 'Main Background', shortLabel: 'Background', role: 'Canvas foundation' },
  { key: 'surface', label: 'Surface', shortLabel: 'Surface', role: 'Cards & panels' },
  { key: 'elevated', label: 'Elevated Surface', shortLabel: 'Elevated', role: 'Popovers & inputs' },
  { key: 'primary', label: 'Primary', shortLabel: 'Primary', role: 'Key actions & focus' },
  { key: 'secondary', label: 'Secondary', shortLabel: 'Secondary', role: 'Supporting highlights' },
  { key: 'accent', label: 'Accent', shortLabel: 'Accent', role: 'Badges & subtle cues' },
  { key: 'text', label: 'Main Text', shortLabel: 'Text', role: 'Primary typography' },
  { key: 'muted', label: 'Muted Text', shortLabel: 'Muted', role: 'Secondary labels' },
  { key: 'border', label: 'Border', shortLabel: 'Border', role: 'Dividers & outlines' },
];

const MODE_INFO: Array<{
  id: ColorLabMode;
  label: string;
  subtitle: string;
  Icon: typeof Sparkles;
}> = [
  {
    id: 'aurora',
    label: 'Aurora Flow',
    subtitle: 'Sculptural translucent glass ribbons',
    Icon: Sparkles,
  },
  {
    id: 'orbit',
    label: 'Chromatic Orbit',
    subtitle: 'Multi-plane orbital colour system',
    Icon: Orbit,
  },
  {
    id: 'disc',
    label: '3D Chromatic Disc',
    subtitle: 'Concave glass colour instrument',
    Icon: Disc,
  },
];

interface ColorLaboratory3DProps {
  mode: ColorLabMode;
  onModeChange: (nextMode: ColorLabMode) => void;
  palette: CustomThemePalette;
  activeToken: CustomPaletteTokenKey;
  activeTokenLabel: string;
  onSelectToken: (key: CustomPaletteTokenKey) => void;
  onColorChange: (nextHex: string) => void;
  savePulseCount?: number;
}

interface RibbonData {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  basePositions: Float32Array;
  normals: Float32Array;
  uCoords: Float32Array;
  vCoords: Float32Array;
  phaseOffset: number;
  speed: number;
  amplitude: number;
  stopIndices: [number, number, number];
}

interface OrbitNodeData {
  mesh: THREE.Mesh;
  subGroup: THREE.Group;
  hex: string;
  hue: number;
  saturation: number;
  lightness: number;
  label: string;
  ringRadius: number;
  baseAngle: number;
  ringIndex: number;
  baseSize: number;
  tokenKey?: CustomPaletteTokenKey;
}

interface HoverNodeInfo {
  hex: string;
  label: string;
  hslText: string;
}

/**
 * Generates a lightweight procedural studio softbox environment texture
 * so glass, ceramic, and brushed metal materials show realistic reflections.
 */
function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x64748b);

  const addPanel = (
    color: number,
    intensity: number,
    pos: [number, number, number],
    size: [number, number],
  ) => {
    const geo = new THREE.PlaneGeometry(size[0], size[1]);
    const c = new THREE.Color(color).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
    return { geo, mat };
  };

  const panels = [
    addPanel(0xffffff, 2.2, [0, 1.8, 6], [8, 7]),
    addPanel(0xfff7ed, 2.4, [4, 5, 4], [6, 4]),
    addPanel(0xdbeafe, 1.9, [-5, 2, 3], [5, 5]),
    addPanel(0xe0e7ff, 1.5, [0, 6, -4], [7, 3]),
    addPanel(0x475569, 1.1, [0, -5, 0], [8, 8]),
  ];

  const envRT = pmrem.fromScene(envScene, 0.045);
  panels.forEach((p) => {
    p.geo.dispose();
    p.mat.dispose();
  });
  pmrem.dispose();
  return envRT.texture;
}

/**
 * Builds an open-arc, tapered sculptural ribbon along a 3D Catmull-Rom curve.
 */
function createSweepingRibbon(
  points: THREE.Vector3[],
  uSegs: number,
  vSegs: number,
  maxWidth: number,
  twistRange: number,
): {
  geometry: THREE.BufferGeometry;
  basePositions: Float32Array;
  normals: Float32Array;
  uCoords: Float32Array;
  vCoords: Float32Array;
} {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5);
  const vertCount = (uSegs + 1) * (vSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 3);
  const uCoords = new Float32Array(vertCount);
  const vCoords = new Float32Array(vertCount);

  const tmp = new THREE.Vector3();
  const center = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  let idx = 0;
  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    curve.getPointAt(u, center);
    curve.getTangentAt(u, tangent).normalize();

    const refUp = Math.abs(tangent.dot(up)) > 0.92 ? new THREE.Vector3(1, 0, 0) : up;
    binormal.crossVectors(tangent, refUp).normalize();
    normal.crossVectors(binormal, tangent).normalize();

    // Smoothly taper width at both ends for an intentional sculptural silhouette
    const taper = Math.sin(u * Math.PI);
    const width = maxWidth * (0.18 + 0.82 * Math.pow(taper, 0.65));
    const twist = (u - 0.5) * twistRange;
    const cosT = Math.cos(twist);
    const sinT = Math.sin(twist);

    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs;
      const offset = (v - 0.5) * width;
      const camberedArch = Math.sin(v * Math.PI) * 0.038 * taper;

      tmp
        .copy(center)
        .addScaledVector(binormal, offset * cosT + camberedArch * sinT)
        .addScaledVector(normal, offset * sinT + camberedArch * cosT);

      positions[idx * 3] = tmp.x;
      positions[idx * 3 + 1] = tmp.y;
      positions[idx * 3 + 2] = tmp.z;
      uCoords[idx] = u;
      vCoords[idx] = v;
      idx++;
    }
  }

  const indices: number[] = [];
  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = iu * (vSegs + 1) + iv;
      const b = (iu + 1) * (vSegs + 1) + iv;
      const c = (iu + 1) * (vSegs + 1) + (iv + 1);
      const d = iu * (vSegs + 1) + (iv + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const normalAttr = geometry.attributes.normal as THREE.BufferAttribute;
  const normals = new Float32Array(normalAttr.array as Float32Array);
  const basePositions = new Float32Array(positions);

  return { geometry, basePositions, normals, uCoords, vCoords };
}

function updateRibbonColors(
  ribbon: RibbonData,
  paletteColors: THREE.Color[],
  phase: number,
) {
  const colorAttr = ribbon.geometry.attributes.color as THREE.BufferAttribute;
  const arr = colorAttr.array as Float32Array;
  const count = ribbon.uCoords.length;
  const c0 = paletteColors[ribbon.stopIndices[0]];
  const c1 = paletteColors[ribbon.stopIndices[1]];
  const c2 = paletteColors[ribbon.stopIndices[2]];
  const tmp = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const rawU = ribbon.uCoords[i] + Math.sin(phase + ribbon.uCoords[i] * Math.PI) * 0.08;
    const t = Math.max(0, Math.min(1, rawU));
    const v = ribbon.vCoords[i];

    if (t < 0.5) {
      tmp.copy(c0).lerp(c1, t * 2);
    } else {
      tmp.copy(c1).lerp(c2, (t - 0.5) * 2);
    }

    const edgeHighlight = 0.9 + Math.sin(v * Math.PI) * 0.14;
    arr[i * 3] = Math.min(1, tmp.r * edgeHighlight);
    arr[i * 3 + 1] = Math.min(1, tmp.g * edgeHighlight);
    arr[i * 3 + 2] = Math.min(1, tmp.b * edgeHighlight);
  }
  colorAttr.needsUpdate = true;
}

/**
 * Concave dish profile for the 3D Chromatic Disc.
 */
function discConcaveZ(normR: number): number {
  const r = Math.min(1, Math.max(0, normR));
  return -0.11 * (1 - r * r);
}

function createConcaveDiscGeometry(
  radialSegs: number,
  angularSegs: number,
  radius: number,
): THREE.BufferGeometry {
  const vertCount = (radialSegs + 1) * (angularSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 3);
  const tmp = new THREE.Color();

  let idx = 0;
  for (let ir = 0; ir <= radialSegs; ir++) {
    const normR = ir / radialSegs;
    const r = normR * radius;
    const z = discConcaveZ(normR);
    // Clean luminous neutral pearl centre rising smoothly to vivid full-spectrum perimeter
    const visualSat = Math.pow(normR, 0.72);
    const visualLightness = 0.8 - 0.24 * Math.pow(normR, 0.75);

    for (let ia = 0; ia <= angularSegs; ia++) {
      const frac = ia / angularSegs;
      const angle = frac * Math.PI * 2;
      positions[idx * 3] = Math.cos(angle) * r;
      positions[idx * 3 + 1] = Math.sin(angle) * r;
      positions[idx * 3 + 2] = z;

      tmp.setHSL(frac % 1, visualSat, visualLightness);
      colors[idx * 3] = tmp.r;
      colors[idx * 3 + 1] = tmp.g;
      colors[idx * 3 + 2] = tmp.b;
      idx++;
    }
  }

  const indices: number[] = [];
  for (let ir = 0; ir < radialSegs; ir++) {
    for (let ia = 0; ia < angularSegs; ia++) {
      const a = ir * (angularSegs + 1) + ia;
      const b = (ir + 1) * (angularSegs + 1) + ia;
      const c = (ir + 1) * (angularSegs + 1) + (ia + 1);
      const d = ir * (angularSegs + 1) + (ia + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function ColorLaboratory3D({
  mode,
  onModeChange,
  palette,
  activeToken,
  activeTokenLabel,
  onSelectToken,
  onColorChange,
  savePulseCount = 0,
}: ColorLaboratory3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const onColorChangeRef = useRef(onColorChange);
  onColorChangeRef.current = onColorChange;

  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [hoveredOrbitNode, setHoveredOrbitNode] = useState<HoverNodeInfo | null>(null);
  const hoveredIndexRef = useRef<number | null>(null);

  const activeHex = normalizeHexColor(palette[activeToken], '#9B91C8');
  const [rgbR, rgbG, rgbB] = hexToRgb(activeHex);
  const hsl = hexToHsl(activeHex);
  const activeMeta = TOKEN_META.find((t) => t.key === activeToken) ?? TOKEN_META[3];

  const modeRef = useRef(mode);
  modeRef.current = mode;
  const paletteRef = useRef(palette);
  paletteRef.current = palette;
  const activeTokenRef = useRef(activeToken);
  activeTokenRef.current = activeToken;

  const sceneRefs = useRef<{
    auroraGroup?: THREE.Group;
    orbitGroup?: THREE.Group;
    discGroup?: THREE.Group;
    ribbons: RibbonData[];
    auroraCore?: THREE.Mesh;
    auroraIndicator?: THREE.Group;
    orbitCore?: THREE.Mesh;
    orbitNodes: OrbitNodeData[];
    discMesh?: THREE.Mesh;
    discMarker?: THREE.Group;
    discMarkerTarget?: THREE.Vector3;
    targetPaletteColors: THREE.Color[];
    currentPaletteColors: THREE.Color[];
    requestRender?: (durationMs?: number) => void;
    triggerSavePulse?: () => void;
  }>({
    ribbons: [],
    orbitNodes: [],
    targetPaletteColors: [],
    currentPaletteColors: [],
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'low-power',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 360;
    const isMobileViewport = width < 560;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envTexture = createStudioEnvironment(renderer);
    scene.environment = envTexture;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 0.12, 4.05);

    // Balanced studio lighting rig
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 0.72);
    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.15);
    keyLight.position.set(3.4, 4.2, 4.5);
    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.55);
    fillLight.position.set(-4.0, 1.4, 2.6);
    const rimLight = new THREE.DirectionalLight(0xe0e7ff, 0.48);
    rimLight.position.set(0.4, -2.4, -3.6);
    const accentPoint = new THREE.PointLight(
      new THREE.Color(paletteRef.current.primary),
      0.85,
      8,
    );
    accentPoint.position.set(0, 0.4, 2.2);
    scene.add(hemiLight, keyLight, fillLight, rimLight, accentPoint);

    const disposables: Array<{ dispose: () => void }> = [envTexture];

    // Shared dynamic palette colours: [primary, secondary, accent, elevated, surface, bg]
    const makePaletteColors = (p: CustomThemePalette) => [
      new THREE.Color(p.primary),
      new THREE.Color(p.secondary),
      new THREE.Color(p.accent),
      new THREE.Color(p.elevated),
      new THREE.Color(p.surface),
      new THREE.Color(p.bg),
    ];
    const currentPaletteColors = makePaletteColors(paletteRef.current);
    const targetPaletteColors = makePaletteColors(paletteRef.current);

    // =========================================================
    // MODE A: AURORA FLOW — Composed sweeping glass ribbons
    // =========================================================
    const auroraGroup = new THREE.Group();
    const uSegs = isMobileViewport ? 56 : 92;
    const vSegs = isMobileViewport ? 8 : 12;

    const ribbonPaths: Array<{
      pts: THREE.Vector3[];
      width: number;
      twist: number;
      speed: number;
      phase: number;
      stops: [number, number, number];
      opacity: number;
    }> = [
      {
        pts: [
          new THREE.Vector3(-1.68, -0.52, -0.35),
          new THREE.Vector3(-0.72, 0.46, 0.38),
          new THREE.Vector3(0.45, -0.22, 0.48),
          new THREE.Vector3(1.62, 0.48, -0.28),
        ],
        width: 0.44,
        twist: 1.15,
        speed: 0.48,
        phase: 0.0,
        stops: [0, 2, 1],
        opacity: 0.9,
      },
      {
        pts: [
          new THREE.Vector3(-1.52, 0.56, 0.25),
          new THREE.Vector3(-0.38, -0.38, -0.28),
          new THREE.Vector3(0.68, 0.34, 0.36),
          new THREE.Vector3(1.58, -0.44, -0.15),
        ],
        width: 0.36,
        twist: -0.95,
        speed: 0.62,
        phase: 1.6,
        stops: [1, 0, 3],
        opacity: 0.86,
      },
      {
        pts: [
          new THREE.Vector3(-1.18, -0.82, 0.22),
          new THREE.Vector3(-0.22, 0.18, 0.52),
          new THREE.Vector3(0.54, 0.64, -0.18),
          new THREE.Vector3(1.24, -0.62, -0.42),
        ],
        width: 0.28,
        twist: 0.78,
        speed: 0.38,
        phase: 3.1,
        stops: [2, 3, 0],
        opacity: 0.82,
      },
      {
        pts: [
          new THREE.Vector3(-1.35, 0.14, -0.48),
          new THREE.Vector3(-0.32, 0.72, 0.14),
          new THREE.Vector3(0.62, -0.56, 0.28),
          new THREE.Vector3(1.42, 0.12, 0.45),
        ],
        width: 0.24,
        twist: -0.65,
        speed: 0.54,
        phase: 4.5,
        stops: [3, 1, 2],
        opacity: 0.78,
      },
    ];

    const ribbons: RibbonData[] = ribbonPaths.map((spec) => {
      const built = createSweepingRibbon(spec.pts, uSegs, vSegs, spec.width, spec.twist);
      const mat = new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.14,
        metalness: 0.04,
        clearcoat: 0.92,
        clearcoatRoughness: 0.12,
        iridescence: 0.68,
        iridescenceIOR: 1.36,
        envMapIntensity: 1.15,
        transparent: true,
        opacity: spec.opacity,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(built.geometry, mat);
      auroraGroup.add(mesh);
      disposables.push(built.geometry, mat);
      const ribbon: RibbonData = {
        mesh,
        geometry: built.geometry,
        basePositions: built.basePositions,
        normals: built.normals,
        uCoords: built.uCoords,
        vCoords: built.vCoords,
        phaseOffset: spec.phase,
        speed: spec.speed,
        amplitude: 0.026,
        stopIndices: spec.stops,
      };
      updateRibbonColors(ribbon, currentPaletteColors, 0);
      return ribbon;
    });

    // Central frosted-glass prism lens reflecting the active token
    const auroraCoreGeo = new THREE.SphereGeometry(0.3, 36, 28);
    const auroraCoreMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(paletteRef.current[activeTokenRef.current]),
      roughness: 0.12,
      metalness: 0.04,
      clearcoat: 1.0,
      iridescence: 0.35,
      envMapIntensity: 1.25,
      transparent: true,
      opacity: 0.88,
    });
    const auroraCore = new THREE.Mesh(auroraCoreGeo, auroraCoreMat);
    auroraGroup.add(auroraCore);
    disposables.push(auroraCoreGeo, auroraCoreMat);

    // Subtle floating glass sampling ring
    const auroraIndicator = new THREE.Group();
    const aRingGeo = new THREE.TorusGeometry(0.068, 0.011, 14, 36);
    const aRingMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.12,
      metalness: 0.15,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.92,
    });
    auroraIndicator.add(new THREE.Mesh(aRingGeo, aRingMat));
    auroraIndicator.position.set(0.45, -0.15, 0.56);
    auroraGroup.add(auroraIndicator);
    disposables.push(aRingGeo, aRingMat);

    scene.add(auroraGroup);

    // =========================================================
    // MODE B: CHROMATIC ORBIT — Multi-plane orbital glass nodes
    // =========================================================
    const orbitGroup = new THREE.Group();
    orbitGroup.rotation.x = 0.24;

    const orbitCoreGeo = new THREE.IcosahedronGeometry(0.28, 3);
    const orbitCoreMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(paletteRef.current[activeTokenRef.current]),
      roughness: 0.1,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      iridescence: 0.4,
      envMapIntensity: 1.3,
      transparent: true,
      opacity: 0.86,
    });
    const orbitCore = new THREE.Mesh(orbitCoreGeo, orbitCoreMat);
    orbitGroup.add(orbitCore);
    disposables.push(orbitCoreGeo, orbitCoreMat);

    const orbitRingSpecs: Array<{
      radius: number;
      tilt: [number, number, number];
      speed: number;
      nodeSize: number;
      sat: number;
      light: number;
      count: number;
      paletteTokens?: CustomPaletteTokenKey[];
    }> = [
      {
        radius: 0.78,
        tilt: [0.46, 0.12, -0.28],
        speed: 0.14,
        nodeSize: 0.105,
        sat: 0.35,
        light: 0.66,
        count: 6,
        paletteTokens: ['primary', 'secondary', 'accent', 'elevated', 'surface', 'muted'],
      },
      {
        radius: 1.22,
        tilt: [-0.28, 0.18, 0.38],
        speed: -0.09,
        nodeSize: 0.132,
        sat: 0.72,
        light: 0.56,
        count: 10,
      },
      {
        radius: 1.58,
        tilt: [0.16, -0.22, -0.52],
        speed: 0.06,
        nodeSize: 0.108,
        sat: 0.54,
        light: 0.4,
        count: 8,
      },
    ];

    const orbitNodes: OrbitNodeData[] = [];
    const orbitSubGroups: Array<{ group: THREE.Group; speed: number }> = [];
    const nodeGeo = new THREE.SphereGeometry(1, isMobileViewport ? 22 : 32, isMobileViewport ? 16 : 24);
    disposables.push(nodeGeo);

    orbitRingSpecs.forEach((ringSpec, ringIndex) => {
      const subGroup = new THREE.Group();
      subGroup.rotation.set(...ringSpec.tilt);

      const trackGeo = new THREE.TorusGeometry(ringSpec.radius, 0.011, 14, 96);
      const trackMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.24,
        metalness: 0.85,
        envMapIntensity: 1.2,
        transparent: true,
        opacity: 0.52,
      });
      const trackMesh = new THREE.Mesh(trackGeo, trackMat);
      trackMesh.rotation.x = Math.PI / 2;
      subGroup.add(trackMesh);
      disposables.push(trackGeo, trackMat);

      for (let i = 0; i < ringSpec.count; i++) {
        const angle = (i / ringSpec.count) * Math.PI * 2;
        const tokenKey = ringSpec.paletteTokens?.[i];
        const hue = (i / ringSpec.count) * 360 + (ringIndex === 2 ? 18 : 0);
        const hex = tokenKey
          ? normalizeHexColor(paletteRef.current[tokenKey], '#9B91C8')
          : hslToHex(hue % 360, ringSpec.sat, ringSpec.light);
        const nodeHsl = hexToHsl(hex);

        const nodeMat = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(hex),
          roughness: ringIndex === 0 ? 0.28 : 0.09,
          metalness: ringIndex === 0 ? 0.08 : 0.04,
          clearcoat: 1.0,
          clearcoatRoughness: 0.08,
          iridescence: ringIndex === 1 ? 0.3 : 0.12,
          envMapIntensity: 1.25,
        });
        const nodeMesh = new THREE.Mesh(nodeGeo, nodeMat);
        nodeMesh.position.set(
          Math.cos(angle) * ringSpec.radius,
          0,
          Math.sin(angle) * ringSpec.radius,
        );
        nodeMesh.scale.setScalar(ringSpec.nodeSize);
        nodeMesh.userData.orbitIndex = orbitNodes.length;
        subGroup.add(nodeMesh);
        disposables.push(nodeMat);

        orbitNodes.push({
          mesh: nodeMesh,
          subGroup,
          hex,
          hue: nodeHsl.h,
          saturation: nodeHsl.s,
          lightness: nodeHsl.l,
          label: tokenKey
            ? TOKEN_META.find((t) => t.key === tokenKey)?.shortLabel ?? 'Token'
            : `Hue ${Math.round(nodeHsl.h)}°`,
          ringRadius: ringSpec.radius,
          baseAngle: angle,
          ringIndex,
          baseSize: ringSpec.nodeSize,
          tokenKey,
        });
      }

      orbitSubGroups.push({ group: subGroup, speed: ringSpec.speed });
      orbitGroup.add(subGroup);
    });

    scene.add(orbitGroup);

    // =========================================================
    // MODE C: 3D CHROMATIC DISC — Concave glass instrument
    // =========================================================
    const discGroup = new THREE.Group();
    discGroup.rotation.x = 0.2;

    const discGeo = createConcaveDiscGeometry(
      isMobileViewport ? 28 : 42,
      isMobileViewport ? 96 : 144,
      DISC_RADIUS,
    );
    const discMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.36,
      metalness: 0.02,
      clearcoat: 0.38,
      clearcoatRoughness: 0.22,
      envMapIntensity: 0.65,
      side: THREE.DoubleSide,
    });
    const discMesh = new THREE.Mesh(discGeo, discMat);
    discGroup.add(discMesh);
    disposables.push(discGeo, discMat);

    // Layered translucent glass top meniscus for refined studio reflections
    const glassLensGeo = createConcaveDiscGeometry(16, 72, DISC_RADIUS * 0.995);
    const glassLensMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 0.6,
      clearcoatRoughness: 0.08,
      envMapIntensity: 0.9,
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
    });
    const glassLensMesh = new THREE.Mesh(glassLensGeo, glassLensMat);
    glassLensMesh.position.z = 0.014;
    discGroup.add(glassLensMesh);
    disposables.push(glassLensGeo, glassLensMat);

    // Subtle brushed-titanium metallic outer bezel (no thick black border)
    const bezelGeo = new THREE.TorusGeometry(DISC_RADIUS + 0.02, 0.022, 20, 128);
    const bezelMat = new THREE.MeshPhysicalMaterial({
      color: 0xcbd5e1,
      roughness: 0.24,
      metalness: 0.86,
      clearcoat: 0.45,
      envMapIntensity: 1.35,
    });
    const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
    discGroup.add(bezelMesh);
    disposables.push(bezelGeo, bezelMat);

    // Slim satin-titanium back rim for dimensional edge silhouette
    const backRimGeo = new THREE.CylinderGeometry(DISC_RADIUS + 0.026, DISC_RADIUS - 0.04, 0.042, 96);
    const backRimMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.36,
      metalness: 0.72,
      envMapIntensity: 1.1,
    });
    const backRimMesh = new THREE.Mesh(backRimGeo, backRimMat);
    backRimMesh.rotation.x = Math.PI / 2;
    backRimMesh.position.z = -0.138;
    discGroup.add(backRimMesh);
    disposables.push(backRimGeo, backRimMat);

    // Refined floating glass selection ring with clear centre
    const discMarker = new THREE.Group();
    const dmGlassGeo = new THREE.TorusGeometry(0.082, 0.014, 16, 48);
    const dmGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
      envMapIntensity: 1.4,
      transparent: true,
      opacity: 0.94,
    });
    const dmShadowGeo = new THREE.TorusGeometry(0.082, 0.006, 12, 48);
    const dmShadowMat = new THREE.MeshBasicMaterial({
      color: 0x1e293b,
      transparent: true,
      opacity: 0.45,
    });
    const dmShadowRing = new THREE.Mesh(dmShadowGeo, dmShadowMat);
    dmShadowRing.position.z = -0.012;
    discMarker.add(new THREE.Mesh(dmGlassGeo, dmGlassMat), dmShadowRing);

    const initHsl = hexToHsl(paletteRef.current[activeTokenRef.current]);
    const initPt = hslToDiscPoint(initHsl.h, initHsl.s, DISC_RADIUS);
    const initNormR = Math.min(1, Math.sqrt(initPt.x * initPt.x + initPt.y * initPt.y) / DISC_RADIUS);
    const discMarkerTarget = new THREE.Vector3(initPt.x, initPt.y, discConcaveZ(initNormR) + 0.036);
    discMarker.position.copy(discMarkerTarget);
    discGroup.add(discMarker);
    disposables.push(dmGlassGeo, dmGlassMat, dmShadowGeo, dmShadowMat);

    scene.add(discGroup);

    sceneRefs.current = {
      auroraGroup,
      orbitGroup,
      discGroup,
      ribbons,
      auroraCore,
      auroraIndicator,
      orbitCore,
      orbitNodes,
      discMesh,
      discMarker,
      discMarkerTarget,
      targetPaletteColors,
      currentPaletteColors,
    };

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let isInViewport = true;
    let activeUntil = performance.now() + 1600;
    let savePulseUntil = 0;
    let dragging = false;
    let dragSelectingDisc = false;
    let movedDuringDrag = false;
    let lastX = 0;
    let lastY = 0;
    let pointerNormX = 0;
    let pointerNormY = 0;
    let waveTime = 0;
    let orbitTime = 0;
    let lastFrameTime = performance.now();

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const targetCamPos = new THREE.Vector3(0, 0.12, 4.05);
    const targetColor = new THREE.Color();

    const sampleDiscAtPointer = (clientX: number, clientY: number): boolean => {
      if (!renderer) return false;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(discMesh);
      if (hits.length === 0) return false;

      const local = discMesh.worldToLocal(hits[0].point.clone());
      const curHsl = hexToHsl(paletteRef.current[activeTokenRef.current]);
      const nextHsl = discPointToHsl(local.x, local.y, DISC_RADIUS, curHsl.l || 0.54);
      onColorChangeRef.current(hslToHex(nextHsl.h, nextHsl.s, nextHsl.l));
      return true;
    };

    const updateOrbitHover = (clientX: number, clientY: number) => {
      if (!renderer || modeRef.current !== 'orbit') {
        if (hoveredIndexRef.current !== null) {
          hoveredIndexRef.current = null;
          setHoveredOrbitNode(null);
        }
        return;
      }
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(orbitNodes.map((n) => n.mesh));
      const nextIdx =
        hits.length > 0 ? ((hits[0].object.userData.orbitIndex as number | undefined) ?? null) : null;

      if (nextIdx !== hoveredIndexRef.current) {
        hoveredIndexRef.current = nextIdx;
        if (nextIdx !== null && orbitNodes[nextIdx]) {
          const n = orbitNodes[nextIdx];
          setHoveredOrbitNode({
            hex: n.hex,
            label: n.label,
            hslText: `${Math.round(n.hue)}° · ${Math.round(n.saturation * 100)}% · ${Math.round(n.lightness * 100)}%`,
          });
        } else {
          setHoveredOrbitNode(null);
        }
      }
    };

    const drawFrame = (now: number) => {
      rafId = 0;
      if (!renderer || document.hidden || !isInViewport) return;

      const dt = Math.max(0, Math.min(0.05, (now - lastFrameTime) / 1000));
      lastFrameTime = now;

      const curMode = modeRef.current;
      auroraGroup.visible = curMode === 'aurora';
      orbitGroup.visible = curMode === 'orbit';
      discGroup.visible = curMode === 'disc';

      const mobileZBoost = camera.aspect < 1.32 ? 0.75 : 0;
      const baseCam =
        curMode === 'aurora'
          ? [0, 0.08, 3.95 + mobileZBoost * 0.5]
          : curMode === 'orbit'
            ? [0, 0.22, 4.3 + mobileZBoost * 0.5]
            : [0, 0.04, 4.75 + mobileZBoost];

      const parallaxX = prefersReducedMotion || dragSelectingDisc ? 0 : pointerNormX * 0.14;
      const parallaxY = prefersReducedMotion || dragSelectingDisc ? 0 : pointerNormY * 0.09;
      targetCamPos.set(baseCam[0] + parallaxX, baseCam[1] + parallaxY, baseCam[2]);
      if (prefersReducedMotion) {
        camera.position.copy(targetCamPos);
      } else {
        camera.position.lerp(targetCamPos, 0.09);
      }
      camera.lookAt(0, 0, 0);

      const pulseFactor =
        !prefersReducedMotion && now < savePulseUntil
          ? Math.sin(((savePulseUntil - now) / 650) * Math.PI) * 0.06
          : 0;

      for (let i = 0; i < currentPaletteColors.length; i++) {
        currentPaletteColors[i].lerp(targetPaletteColors[i], prefersReducedMotion ? 1 : 0.12);
      }
      accentPoint.color.copy(currentPaletteColors[0]);

      if (curMode === 'aurora') {
        if (!prefersReducedMotion && !dragging) {
          waveTime += dt * 0.85;
          auroraGroup.rotation.y = Math.sin(waveTime * 0.22) * 0.18;
        }
        auroraGroup.scale.setScalar(1 + pulseFactor);

        ribbons.forEach((ribbon) => {
          const posAttr = ribbon.geometry.attributes.position as THREE.BufferAttribute;
          const posArr = posAttr.array as Float32Array;
          if (!prefersReducedMotion) {
            for (let i = 0; i < ribbon.uCoords.length; i++) {
              const u = ribbon.uCoords[i];
              const disp =
                Math.sin(u * Math.PI * 3 + waveTime * ribbon.speed * 2 + ribbon.phaseOffset) *
                ribbon.amplitude;
              posArr[i * 3] = ribbon.basePositions[i * 3] + ribbon.normals[i * 3] * disp;
              posArr[i * 3 + 1] =
                ribbon.basePositions[i * 3 + 1] + ribbon.normals[i * 3 + 1] * disp;
              posArr[i * 3 + 2] =
                ribbon.basePositions[i * 3 + 2] + ribbon.normals[i * 3 + 2] * disp;
            }
            posAttr.needsUpdate = true;
          }
          updateRibbonColors(
            ribbon,
            currentPaletteColors,
            prefersReducedMotion ? 0 : waveTime * ribbon.speed * 0.45,
          );
        });

        targetColor.set(paletteRef.current[activeTokenRef.current]);
        (auroraCore.material as THREE.MeshPhysicalMaterial).color.lerp(
          targetColor,
          prefersReducedMotion ? 1 : 0.15,
        );
        auroraIndicator.lookAt(camera.position);
      } else if (curMode === 'orbit') {
        if (!prefersReducedMotion && !dragging && hoveredIndexRef.current === null) {
          orbitTime += dt;
        }
        orbitGroup.scale.setScalar(1 + pulseFactor);

        targetColor.set(paletteRef.current[activeTokenRef.current]);
        (orbitCore.material as THREE.MeshPhysicalMaterial).color.lerp(
          targetColor,
          prefersReducedMotion ? 1 : 0.16,
        );

        const activeHsl = hexToHsl(paletteRef.current[activeTokenRef.current]);
        let bestIdx = 0;
        let bestScore = Infinity;
        orbitNodes.forEach((n, idx) => {
          if (n.tokenKey) {
            const liveHex = normalizeHexColor(paletteRef.current[n.tokenKey], n.hex);
            n.hex = liveHex;
            (n.mesh.material as THREE.MeshPhysicalMaterial).color.set(liveHex);
          }
          const dh = Math.min(Math.abs(n.hue - activeHsl.h), 360 - Math.abs(n.hue - activeHsl.h)) / 180;
          const ds = Math.abs(n.saturation - activeHsl.s);
          const dl = Math.abs(n.lightness - activeHsl.l);
          const score = dh * 1.4 + ds + dl;
          if (score < bestScore) {
            bestScore = score;
            bestIdx = idx;
          }
        });

        orbitNodes.forEach((n, idx) => {
          const ringSpeed = orbitSubGroups[n.ringIndex]?.speed ?? 0.1;
          const angle = n.baseAngle + (prefersReducedMotion ? 0 : orbitTime * ringSpeed);
          n.mesh.position.x = Math.cos(angle) * n.ringRadius;
          n.mesh.position.z = Math.sin(angle) * n.ringRadius;

          const isHovered = idx === hoveredIndexRef.current;
          const isSelected = idx === bestIdx;
          const mult = isHovered ? 1.32 : isSelected ? 1.24 : 1.0;
          const targetS = n.baseSize * mult;
          const curS = n.mesh.scale.x;
          n.mesh.scale.setScalar(
            prefersReducedMotion ? targetS : curS + (targetS - curS) * 0.16,
          );
        });
      } else if (curMode === 'disc') {
        discGroup.scale.setScalar(1 + pulseFactor);
        if (!prefersReducedMotion && !dragging && !dragSelectingDisc) {
          discGroup.rotation.y = Math.sin(now * 0.00075) * 0.065;
          discGroup.rotation.x = 0.2 + Math.cos(now * 0.0006) * 0.035;
        }

        if (prefersReducedMotion) {
          discMarker.position.copy(discMarkerTarget);
        } else {
          discMarker.position.lerp(discMarkerTarget, 0.24);
        }
      }

      renderer.render(scene, camera);

      if (!prefersReducedMotion && (now < activeUntil || now < savePulseUntil)) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const requestRender = (durationMs = 1500) => {
      activeUntil = Math.max(activeUntil, performance.now() + durationMs);
      if (!rafId && !document.hidden && isInViewport) {
        lastFrameTime = performance.now();
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    sceneRefs.current.requestRender = requestRender;
    sceneRefs.current.triggerSavePulse = () => {
      savePulseUntil = performance.now() + 650;
      requestRender(750);
    };

    const handleClickHit = (clientX: number, clientY: number) => {
      if (!renderer) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const curMode = modeRef.current;
      if (curMode === 'aurora') {
        const hits = raycaster.intersectObjects(ribbons.map((r) => r.mesh));
        if (hits.length === 0) return;
        const hit = hits[0];
        const hitMesh = hit.object as THREE.Mesh;
        const colorAttr = hitMesh.geometry.attributes.color as THREE.BufferAttribute | undefined;
        if (hit.face && colorAttr) {
          const picked = new THREE.Color().fromBufferAttribute(colorAttr, hit.face.a);
          onColorChangeRef.current(`#${picked.getHexString().toUpperCase()}`);
          const localPt = auroraGroup.worldToLocal(hit.point.clone());
          auroraIndicator.position.copy(localPt).multiplyScalar(1.04);
          requestRender(1500);
        }
      } else if (curMode === 'orbit') {
        const hits = raycaster.intersectObjects(orbitNodes.map((n) => n.mesh));
        if (hits.length === 0) return;
        const idx = hits[0].object.userData.orbitIndex as number | undefined;
        if (idx !== undefined && orbitNodes[idx]) {
          onColorChangeRef.current(orbitNodes[idx].hex);
          requestRender(1400);
        }
      } else if (curMode === 'disc') {
        if (sampleDiscAtPointer(clientX, clientY)) {
          requestRender(1000);
        }
      }
    };

    const dom = renderer.domElement;
    dom.style.display = 'block';
    dom.style.maxWidth = '100%';
    dom.style.touchAction = 'none';
    dom.style.cursor = 'grab';

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      movedDuringDrag = false;
      lastX = e.clientX;
      lastY = e.clientY;

      if (modeRef.current === 'disc') {
        const hitDisc = sampleDiscAtPointer(e.clientX, e.clientY);
        dragSelectingDisc = hitDisc;
        dom.style.cursor = hitDisc ? 'crosshair' : 'grabbing';
      } else {
        dragSelectingDisc = false;
        dom.style.cursor = 'grabbing';
      }

      dom.setPointerCapture(e.pointerId);
      requestRender(1000);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = dom.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        pointerNormX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        pointerNormY = -((e.clientY - rect.top) / rect.height - 0.5) * 2;
      }

      if (!dragging) {
        updateOrbitHover(e.clientX, e.clientY);
        requestRender(700);
        return;
      }

      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) movedDuringDrag = true;
      lastX = e.clientX;
      lastY = e.clientY;

      const curMode = modeRef.current;
      if (curMode === 'disc' && dragSelectingDisc) {
        sampleDiscAtPointer(e.clientX, e.clientY);
        requestRender(700);
        return;
      }

      if (curMode === 'aurora') {
        auroraGroup.rotation.y += dx * 0.008;
        auroraGroup.rotation.x = Math.max(-0.75, Math.min(0.75, auroraGroup.rotation.x + dy * 0.008));
      } else if (curMode === 'orbit') {
        orbitGroup.rotation.y += dx * 0.008;
        orbitGroup.rotation.x = Math.max(-0.35, Math.min(1.0, orbitGroup.rotation.x + dy * 0.006));
      } else if (curMode === 'disc') {
        discGroup.rotation.y = Math.max(-0.55, Math.min(0.55, discGroup.rotation.y + dx * 0.007));
        discGroup.rotation.x = Math.max(-0.3, Math.min(0.8, discGroup.rotation.x + dy * 0.007));
      }
      requestRender(1000);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      const wasSelectingDisc = dragSelectingDisc;
      dragging = false;
      dragSelectingDisc = false;
      dom.style.cursor = 'grab';
      try {
        dom.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      if (!movedDuringDrag && !wasSelectingDisc) {
        handleClickHit(e.clientX, e.clientY);
      }
    };

    const onPointerLeave = () => {
      if (hoveredIndexRef.current !== null) {
        hoveredIndexRef.current = null;
        setHoveredOrbitNode(null);
      }
    };

    const handleResize = () => {
      if (!renderer || !container) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender(500);
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isInViewport = entries.some((entry) => entry.isIntersecting);
              if (isInViewport && !document.hidden) requestRender(1000);
            },
            { threshold: 0.05 },
          )
        : null;
    intersectionObserver?.observe(container);

    const onVisibilityChange = () => {
      if (!document.hidden && isInViewport) requestRender(1000);
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('resize', handleResize);
    document.addEventListener('visibilitychange', onVisibilityChange);

    requestRender(1600);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      disposables.forEach((d) => d.dispose());
      renderer?.dispose();
    };
  }, []);

  // Sync dynamic palette colours & disc marker whenever mode, activeToken, or palette changes
  useEffect(() => {
    const refs = sceneRefs.current;
    if (refs.targetPaletteColors.length >= 6) {
      refs.targetPaletteColors[0].set(palette.primary);
      refs.targetPaletteColors[1].set(palette.secondary);
      refs.targetPaletteColors[2].set(palette.accent);
      refs.targetPaletteColors[3].set(palette.elevated);
      refs.targetPaletteColors[4].set(palette.surface);
      refs.targetPaletteColors[5].set(palette.bg);
    }

    if (refs.discMarkerTarget) {
      const { h, s } = hexToHsl(activeHex);
      const pt = hslToDiscPoint(h, s, DISC_RADIUS);
      const normR = Math.min(1, Math.sqrt(pt.x * pt.x + pt.y * pt.y) / DISC_RADIUS);
      refs.discMarkerTarget.set(pt.x, pt.y, discConcaveZ(normR) + 0.036);
    }

    if (mode !== 'orbit' && hoveredIndexRef.current !== null) {
      hoveredIndexRef.current = null;
      setHoveredOrbitNode(null);
    }

    refs.requestRender?.(1500);
  }, [activeHex, activeToken, mode, palette]);

  useEffect(() => {
    if (savePulseCount > 0) {
      sceneRefs.current.triggerSavePulse?.();
    }
  }, [savePulseCount]);

  return (
    <div className="min-w-0 max-w-full space-y-4">
      {/* Mode Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="3D colour laboratory mode"
          className="grid w-full min-w-0 grid-cols-3 gap-1 rounded-xl border border-op-border bg-op-elevated/55 p-1 sm:inline-flex sm:w-auto sm:gap-1.5"
        >
          {MODE_INFO.map(({ id, label, subtitle, Icon }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                title={subtitle}
                onClick={() => onModeChange(id)}
                className={`inline-flex min-w-0 items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11px] font-semibold transition-all sm:gap-1.5 sm:px-3.5 sm:text-xs ${
                  active
                    ? 'bg-op-primary text-op-primary-fg shadow-sm'
                    : 'text-op-muted hover:bg-op-elevated/70 hover:text-op-text'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Colour Readout */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-op-border bg-op-elevated/70 px-3 py-1.5 text-xs">
          <span
            className="h-3.5 w-3.5 rounded-md border border-op-border shadow-inner"
            style={{ backgroundColor: activeHex }}
          />
          <span className="font-semibold text-op-text">{activeTokenLabel}</span>
          <span className="font-mono text-[11px] text-op-muted">{activeHex}</span>
          <span className="hidden font-mono text-[11px] text-op-muted sm:inline">
            · rgb({rgbR}, {rgbG}, {rgbB})
          </span>
          <span className="hidden font-mono text-[11px] text-op-muted md:inline">
            · hsl({Math.round(hsl.h)}°, {Math.round(hsl.s * 100)}%, {Math.round(hsl.l * 100)}%)
          </span>
        </div>
      </div>

      {/* Interactive 3D Studio Stage or 2D Accessible Fallback */}
      {webglUnavailable ? (
        <div className="space-y-3 rounded-2xl border border-op-border bg-op-bg p-5">
          <p className="text-xs text-op-muted">
            WebGL is unavailable in this browser. Use the accessible 2D colour picker and token swatches below.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="color"
              aria-label={`2D fallback colour picker for ${activeTokenLabel}`}
              value={activeHex}
              onChange={(e) => onColorChange(e.target.value.toUpperCase())}
              className="h-12 w-20 cursor-pointer rounded-xl border border-op-border bg-transparent"
            />
            <div className="flex flex-wrap gap-1.5">
              {TOKEN_META.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelectToken(item.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                    activeToken === item.key
                      ? 'border-op-primary bg-op-primary/15 text-op-primary'
                      : 'border-op-border bg-op-surface text-op-text'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-op-border"
                    style={{ backgroundColor: palette[item.key] }}
                  />
                  {item.shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div
          className="relative overflow-hidden rounded-2xl border border-op-border"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, color-mix(in srgb, var(--op-primary) 13%, var(--op-elevated)) 0%, var(--op-bg) 74%)',
          }}
        >
          {/* Floating Live Colour Preview Pill */}
          <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-2 rounded-xl border border-op-border/80 bg-op-surface/80 px-2.5 py-1.5 text-[11px] backdrop-blur-sm">
            <span
              className="h-3.5 w-3.5 rounded-full border border-op-border"
              style={{ backgroundColor: activeHex }}
            />
            <span className="font-semibold text-op-text">{activeTokenLabel}</span>
            <span className="font-mono text-op-muted">{activeHex}</span>
          </div>

          {/* Chromatic Orbit Hover Node Tooltip */}
          {mode === 'orbit' && hoveredOrbitNode ? (
            <div className="pointer-events-none absolute right-3 top-3 z-10 flex items-center gap-2 rounded-xl border border-op-border/80 bg-op-surface/85 px-2.5 py-1.5 text-[11px] backdrop-blur-sm">
              <span
                className="h-3 w-3 rounded-full border border-op-border"
                style={{ backgroundColor: hoveredOrbitNode.hex }}
              />
              <span className="font-semibold text-op-text">{hoveredOrbitNode.label}</span>
              <span className="font-mono text-op-muted">{hoveredOrbitNode.hex}</span>
              <span className="hidden font-mono text-[10px] text-op-muted sm:inline">
                ({hoveredOrbitNode.hslText})
              </span>
            </div>
          ) : null}

          <div
            ref={mountRef}
            aria-label={`Interactive ${mode} 3D colour laboratory for ${activeTokenLabel}`}
            className="h-64 w-full sm:h-80 lg:h-[390px]"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-op-border/80 bg-op-surface/75 px-3.5 py-2 text-[11px] text-op-muted backdrop-blur-sm">
            <span>
              {mode === 'disc'
                ? 'Click or drag on the concave disc for hue & saturation · Drag bezel to tilt.'
                : mode === 'orbit'
                  ? 'Hover or click any orbital glass node to apply its colour · Drag to orbit.'
                  : 'Click any flowing glass ribbon to sample its colour · Drag to rotate.'}
            </span>
            <span className="font-medium text-op-text/85">{activeMeta.role}</span>
          </div>
        </div>
      )}

      {/* Quick Token Selector Strip */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Select theme token to edit">
        {TOKEN_META.map((item) => {
          const selected = activeToken === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onSelectToken(item.key)}
              aria-pressed={selected}
              title={`${item.label}: ${item.role}`}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                selected
                  ? 'border-op-primary bg-op-primary/14 text-op-primary'
                  : 'border-op-border bg-op-elevated/45 text-op-text hover:border-op-primary/45'
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full border border-op-border"
                style={{ backgroundColor: palette[item.key] }}
              />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Keyboard-accessible Hue, Saturation & Lightness sliders */}
      <div className="grid gap-3 rounded-xl border border-op-border bg-op-elevated/40 p-3.5 sm:grid-cols-3">
        <div>
          <label
            htmlFor="lab-hue-slider"
            className="flex justify-between text-[11px] font-medium text-op-muted"
          >
            <span>Hue</span>
            <span className="font-mono text-op-text">{Math.round(hsl.h)}°</span>
          </label>
          <input
            id="lab-hue-slider"
            type="range"
            min={0}
            max={359}
            value={Math.round(hsl.h)}
            onChange={(e) =>
              onColorChange(
                hslToHex(
                  Number(e.target.value),
                  Math.max(0.05, hsl.s),
                  Math.max(0.06, Math.min(0.94, hsl.l)),
                ),
              )
            }
            className="mt-1.5 w-full accent-[var(--op-primary)]"
          />
        </div>
        <div>
          <label
            htmlFor="lab-sat-slider"
            className="flex justify-between text-[11px] font-medium text-op-muted"
          >
            <span>Saturation</span>
            <span className="font-mono text-op-text">{Math.round(hsl.s * 100)}%</span>
          </label>
          <input
            id="lab-sat-slider"
            type="range"
            min={0}
            max={100}
            value={Math.round(hsl.s * 100)}
            onChange={(e) =>
              onColorChange(
                hslToHex(
                  hsl.h,
                  Number(e.target.value) / 100,
                  Math.max(0.06, Math.min(0.94, hsl.l)),
                ),
              )
            }
            className="mt-1.5 w-full accent-[var(--op-primary)]"
          />
        </div>
        <div>
          <label
            htmlFor="lab-light-slider"
            className="flex justify-between text-[11px] font-medium text-op-muted"
          >
            <span>Lightness</span>
            <span className="font-mono text-op-text">{Math.round(hsl.l * 100)}%</span>
          </label>
          <input
            id="lab-light-slider"
            type="range"
            min={6}
            max={94}
            value={Math.round(Math.max(6, Math.min(94, hsl.l * 100)))}
            onChange={(e) =>
              onColorChange(
                hslToHex(hsl.h, hsl.s, Number(e.target.value) / 100),
              )
            }
            className="mt-1.5 w-full accent-[var(--op-primary)]"
          />
        </div>
      </div>
    </div>
  );
}
