import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { TopologyDeviceKind, TopologyNode } from '../types/hardware';

const KIND_COLORS: Record<TopologyDeviceKind, number> = {
  usb: 0x22d3ee,
  hid: 0xa78bfa,
  serial: 0xfbbf24,
  bluetooth: 0x3b82f6,
  gamepad: 0x34d399,
  midi: 0xf472b6,
  media: 0xfb7185,
};

interface TopologyCanvasProps {
  nodes: TopologyNode[];
  onSelectKind?: (kind: TopologyDeviceKind) => void;
  compact?: boolean;
}

export const TopologyCanvas: React.FC<TopologyCanvasProps> = ({
  nodes,
  compact = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const nodesRef = useRef<TopologyNode[]>(nodes);
  nodesRef.current = nodes;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || (compact ? 260 : 380);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 100);
    camera.position.set(0, 4.2, 8.2);
    camera.lookAt(0, 0, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Subtle polar grid floor
    const gridHelper = new THREE.PolarGridHelper(6.2, 12, 5, 64, 0x1e293b, 0x0f172a);
    gridHelper.position.y = -1.6;
    scene.add(gridHelper);

    // Lights
    const ambient = new THREE.AmbientLight(0x94a3b8, 1.4);
    scene.add(ambient);

    const keyLight = new THREE.PointLight(0x22d3ee, 18, 20);
    keyLight.position.set(4, 5, 4);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x34d399, 14, 20);
    rimLight.position.set(-5, 3, -4);
    scene.add(rimLight);

    // Root rotating group
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Host PC Core
    const coreGeo = new THREE.IcosahedronGeometry(1.05, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.8,
      wireframe: true,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    rootGroup.add(coreMesh);

    const innerGeo = new THREE.OctahedronGeometry(0.58, 0);
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.2,
      roughness: 0.15,
      metalness: 0.4,
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    rootGroup.add(innerMesh);

    // Orbital rings around Host Core
    const ringGeo1 = new THREE.TorusGeometry(1.65, 0.018, 12, 96);
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.35,
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = Math.PI / 2.2;
    rootGroup.add(ring1);

    const ringGeo2 = new THREE.TorusGeometry(2.15, 0.012, 12, 96);
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.22,
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.x = Math.PI / 1.7;
    ring2.rotation.y = 0.5;
    rootGroup.add(ring2);

    // Starfield particles
    const starCount = 160;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 4.5 + Math.random() * 8;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi) * 0.6;
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0x64748b,
      size: 0.045,
      transparent: true,
      opacity: 0.65,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Dynamic Device Nodes Group
    const devicesGroup = new THREE.Group();
    rootGroup.add(devicesGroup);

    interface AnimatedLink {
      curve: THREE.QuadraticBezierCurve3;
      packet: THREE.Mesh;
      speed: number;
      offset: number;
      nodeMesh: THREE.Mesh;
      baseY: number;
    }

    let links: AnimatedLink[] = [];
    let lastSignature = '';

    const rebuildDeviceNodes = (list: TopologyNode[]) => {
      while (devicesGroup.children.length > 0) {
        const child = devicesGroup.children[0];
        devicesGroup.remove(child);
        if ((child as THREE.Mesh).geometry) (child as THREE.Mesh).geometry.dispose();
        const mat = (child as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      }
      links = [];

      const displayList: TopologyNode[] =
        list.length > 0
          ? list
          : (['usb', 'hid', 'serial', 'bluetooth', 'gamepad', 'midi', 'media'] as TopologyDeviceKind[]).map(
              (kind, idx) => ({
                id: `standby-${idx}`,
                name: kind.toUpperCase(),
                kind,
                detail: 'Standby',
                active: false,
              }),
            );

      const count = displayList.length;
      const radius = count > 8 ? 4.3 : 3.55;

      displayList.forEach((node, index) => {
        const angle = (index / count) * Math.PI * 2;
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        const y = Math.sin(index * 1.4) * 0.55;

        const color = KIND_COLORS[node.kind] ?? 0x22d3ee;

        const nodeGeo = node.active
          ? new THREE.OctahedronGeometry(0.32, 1)
          : new THREE.SphereGeometry(0.15, 16, 16);
        const nodeMat = new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: node.active ? 1.15 : 0.25,
          roughness: 0.2,
          metalness: 0.7,
          transparent: !node.active,
          opacity: node.active ? 1 : 0.45,
        });
        const nodeMesh = new THREE.Mesh(nodeGeo, nodeMat);
        nodeMesh.position.set(x, y, z);
        devicesGroup.add(nodeMesh);

        // Curved link from center to node
        const mid = new THREE.Vector3(x * 0.5, y + 0.85, z * 0.5);
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(0, 0, 0),
          mid,
          new THREE.Vector3(x, y, z),
        );
        const points = curve.getPoints(28);
        const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
        const lineMat = new THREE.LineBasicMaterial({
          color,
          transparent: true,
          opacity: node.active ? 0.7 : 0.18,
        });
        const line = new THREE.Line(lineGeo, lineMat);
        devicesGroup.add(line);

        // Traveling data packet sphere
        const packetGeo = new THREE.SphereGeometry(node.active ? 0.085 : 0.045, 10, 10);
        const packetMat = new THREE.MeshBasicMaterial({
          color: node.active ? 0xffffff : color,
          transparent: true,
          opacity: node.active ? 0.95 : 0.35,
        });
        const packet = new THREE.Mesh(packetGeo, packetMat);
        devicesGroup.add(packet);

        links.push({
          curve,
          packet,
          speed: node.active ? 0.45 + (index % 3) * 0.14 : 0.18,
          offset: index / Math.max(count, 1),
          nodeMesh,
          baseY: y,
        });
      });
    };

    // Drag to orbit
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    let targetRotY = 0;
    let targetRotX = 0.08;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      targetRotY += dx * 0.008;
      targetRotX = Math.max(-0.55, Math.min(0.65, targetRotX + dy * 0.006));
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    const domEl = renderer.domElement;
    domEl.style.cursor = 'grab';
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || (compact ? 260 : 380);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      const currentNodes = nodesRef.current;
      const sig = currentNodes.map((n) => `${n.id}:${n.active}:${n.kind}`).join('|');
      if (sig !== lastSignature) {
        lastSignature = sig;
        rebuildDeviceNodes(currentNodes);
      }

      if (!isDragging) {
        targetRotY += 0.0024;
      }

      rootGroup.rotation.y += (targetRotY - rootGroup.rotation.y) * 0.08;
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.08;

      coreMesh.rotation.y = elapsed * 0.35;
      coreMesh.rotation.x = elapsed * 0.18;
      innerMesh.rotation.y = -elapsed * 0.7;
      ring1.rotation.z = elapsed * 0.3;
      ring2.rotation.z = -elapsed * 0.22;
      stars.rotation.y = elapsed * 0.025;

      for (const link of links) {
        const t = (elapsed * link.speed + link.offset) % 1;
        const pos = link.curve.getPoint(t);
        link.packet.position.copy(pos);
        link.nodeMesh.rotation.y = elapsed * 1.1;
        link.nodeMesh.position.y = link.baseY + Math.sin(elapsed * 2 + link.offset * 6) * 0.08;
      }

      renderer.render(scene, camera);
    };

    rebuildDeviceNodes(nodesRef.current);
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.dispose();
    };
  }, [compact]);

  return (
    <div className="relative w-full overflow-hidden rounded-2xl glass-panel">
      <div className="pointer-events-none absolute top-3 left-4 z-10 flex items-center gap-2">
        <span className="inline-flex h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_10px_#22d3ee]" />
        <span className="font-mono text-[11px] tracking-widest text-cyan-300/90 uppercase">
          WebGL2 Live Hardware Topology
        </span>
      </div>
      <div className="pointer-events-none absolute top-3 right-4 z-10 font-mono text-[11px] text-slate-400">
        {nodes.length > 0 ? `${nodes.length} active node(s) · drag to orbit` : 'Standby Bus · drag to orbit'}
      </div>
      <div
        ref={mountRef}
        className={compact ? 'h-[260px] w-full' : 'h-[360px] w-full'}
      />
      <div className="pointer-events-none absolute bottom-3 left-4 right-4 z-10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-cyan-400" />USB</span>
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-violet-400" />HID</span>
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-amber-400" />Serial</span>
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-blue-400" />BLE</span>
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-emerald-400" />Gamepad</span>
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-pink-400" />MIDI</span>
        </div>
        <span className="text-slate-500">THREE.JS // REAL-TIME BUS</span>
      </div>
    </div>
  );
};
