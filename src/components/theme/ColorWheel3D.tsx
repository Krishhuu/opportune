import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { hexToRgb, normalizeHexColor } from '../../lib/theme/themeSystem';

interface ColorWheel3DProps {
  color: string;
  onChange: (nextHex: string) => void;
  activeTokenLabel: string;
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;

  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const [rRaw, gRaw, bRaw] = hexToRgb(hex);
  const r = rRaw / 255;
  const g = gRaw / 255;
  const b = bRaw / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;

  if (d === 0) return { h: 0, s: 0, l };
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;

  return { h, s, l };
}

export function ColorWheel3D({
  color,
  onChange,
  activeTokenLabel,
}: ColorWheel3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const hsl = hexToHsl(color);

  const renderTriggerRef = useRef<(() => void) | null>(null);
  const markerRef = useRef<THREE.Mesh | null>(null);
  const sphereRef = useRef<THREE.Mesh | null>(null);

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

    const width = container.clientWidth || 280;
    const height = container.clientHeight || 240;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0.25, 3.25);

    const ambient = new THREE.AmbientLight(0xffffff, 0.95);
    scene.add(ambient);

    // 3D HSL Color Sphere with vertex colors
    const geometry = new THREE.SphereGeometry(1.05, 56, 40);
    const posAttr = geometry.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);

    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const z = posAttr.getZ(i);
      const r = Math.sqrt(x * x + y * y + z * z) || 1;
      const phi = Math.acos(Math.max(-1, Math.min(1, y / r))); // 0 (top/white) .. PI (bottom/dark)
      const theta = Math.atan2(z, x); // -PI .. PI
      const hue = ((theta / (2 * Math.PI)) * 360 + 360) % 360;
      const lightness = Math.max(0.06, Math.min(0.94, 1 - phi / Math.PI));
      const [cr, cg, cb] = hslToRgb(hue, 0.72, lightness);
      colors[i * 3] = cr / 255;
      colors[i * 3 + 1] = cg / 255;
      colors[i * 3 + 2] = cb / 255;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.MeshBasicMaterial({ vertexColors: true });
    const sphere = new THREE.Mesh(geometry, material);
    sphere.rotation.y = -0.6;
    scene.add(sphere);
    sphereRef.current = sphere;

    // Selection indicator ring on the sphere surface
    const markerGeo = new THREE.RingGeometry(0.06, 0.1, 24);
    const markerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
    });
    const marker = new THREE.Mesh(markerGeo, markerMat);
    sphere.add(marker);
    markerRef.current = marker;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let dragging = false;
    let movedDuringDrag = false;
    let lastX = 0;
    let lastY = 0;

    const renderNow = () => {
      renderer?.render(scene, camera);
    };
    renderTriggerRef.current = renderNow;

    const pickColorFromEvent = (clientX: number, clientY: number) => {
      if (!renderer) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(sphere);
      if (hits.length === 0) return;

      const localPoint = sphere.worldToLocal(hits[0].point.clone());
      const r = localPoint.length() || 1;
      const phi = Math.acos(Math.max(-1, Math.min(1, localPoint.y / r)));
      const theta = Math.atan2(localPoint.z, localPoint.x);
      const hue = ((theta / (2 * Math.PI)) * 360 + 360) % 360;
      const lightness = Math.max(0.06, Math.min(0.94, 1 - phi / Math.PI));
      const [cr, cg, cb] = hslToRgb(hue, 0.72, lightness);
      onChangeRef.current(rgbToHex(cr, cg, cb));
    };

    const dom = renderer.domElement;
    dom.style.touchAction = 'none';
    dom.style.cursor = 'grab';

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      movedDuringDrag = false;
      lastX = e.clientX;
      lastY = e.clientY;
      dom.style.cursor = 'grabbing';
      dom.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) movedDuringDrag = true;
      lastX = e.clientX;
      lastY = e.clientY;
      sphere.rotation.y += dx * 0.01;
      sphere.rotation.x = Math.max(
        -0.9,
        Math.min(0.9, sphere.rotation.x + dy * 0.01),
      );
      renderNow();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      dom.style.cursor = 'grab';
      try {
        dom.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }
      if (!movedDuringDrag) {
        pickColorFromEvent(e.clientX, e.clientY);
      }
    };

    const onResize = () => {
      if (!renderer || !container) return;
      const w = container.clientWidth || 280;
      const h = container.clientHeight || 240;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderNow();
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    window.addEventListener('resize', onResize);

    renderNow();

    return () => {
      renderTriggerRef.current = null;
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      geometry.dispose();
      material.dispose();
      markerGeo.dispose();
      markerMat.dispose();
      renderer?.dispose();
    };
  }, []);

  // Update marker position on sphere whenever active color prop changes
  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return;
    const { h, l } = hexToHsl(color);
    const phi = (1 - Math.max(0.06, Math.min(0.94, l))) * Math.PI;
    const theta = (h / 360) * 2 * Math.PI;
    const radius = 1.07;
    const x = radius * Math.sin(phi) * Math.cos(theta);
    const y = radius * Math.cos(phi);
    const z = radius * Math.sin(phi) * Math.sin(theta);
    marker.position.set(x, y, z);
    marker.lookAt(x * 2, y * 2, z * 2);
    renderTriggerRef.current?.();
  }, [color]);

  const normalized = normalizeHexColor(color, '#9B91C8');

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-op-text">
          3D Colour Palette · {activeTokenLabel}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-op-border bg-op-elevated px-2 py-0.5 text-[11px] font-mono text-op-text">
          <span
            className="h-3 w-3 rounded-sm border border-op-border"
            style={{ backgroundColor: normalized }}
          />
          {normalized}
        </span>
      </div>

      {webglUnavailable ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-op-border bg-op-bg p-5 text-center">
          <p className="text-xs text-op-muted">
            WebGL is unavailable in this browser. Use the direct 2D colour picker below.
          </p>
          <input
            type="color"
            aria-label={`2D fallback colour picker for ${activeTokenLabel}`}
            value={normalized}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="h-12 w-24 cursor-pointer rounded-lg border border-op-border bg-transparent"
          />
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-xl border border-op-border bg-op-bg">
          <div
            ref={mountRef}
            aria-label={`Interactive 3D colour sphere for ${activeTokenLabel}`}
            className="h-56 w-full"
          />
          <p className="border-t border-op-border bg-op-elevated/40 px-3 py-1.5 text-[11px] text-op-muted">
            Drag to rotate the 3D sphere · Click or tap any point on the surface to select a colour.
          </p>
        </div>
      )}

      {/* Keyboard-accessible Hue & Lightness controls */}
      <div className="grid gap-3 rounded-xl border border-op-border bg-op-elevated/40 p-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="studio-hue-slider"
            className="flex justify-between text-[11px] font-medium text-op-muted"
          >
            <span>Hue</span>
            <span>{Math.round(hsl.h)}°</span>
          </label>
          <input
            id="studio-hue-slider"
            type="range"
            min={0}
            max={359}
            value={Math.round(hsl.h)}
            onChange={(e) => {
              const [r, g, b] = hslToRgb(
                Number(e.target.value),
                Math.max(0.25, hsl.s || 0.55),
                Math.max(0.08, Math.min(0.92, hsl.l)),
              );
              onChange(rgbToHex(r, g, b));
            }}
            className="mt-1.5 w-full accent-[var(--op-primary)]"
          />
        </div>
        <div>
          <label
            htmlFor="studio-lightness-slider"
            className="flex justify-between text-[11px] font-medium text-op-muted"
          >
            <span>Lightness</span>
            <span>{Math.round(hsl.l * 100)}%</span>
          </label>
          <input
            id="studio-lightness-slider"
            type="range"
            min={6}
            max={94}
            value={Math.round(Math.max(6, Math.min(94, hsl.l * 100)))}
            onChange={(e) => {
              const [r, g, b] = hslToRgb(
                hsl.h,
                hsl.s,
                Number(e.target.value) / 100,
              );
              onChange(rgbToHex(r, g, b));
            }}
            className="mt-1.5 w-full accent-[var(--op-primary)]"
          />
        </div>
      </div>
    </div>
  );
}
