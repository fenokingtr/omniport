import React, { useEffect, useRef, useState } from 'react';
import { Cpu, Flame, Gauge, Layers, Sparkles } from 'lucide-react';

interface GpuInfo {
  webglVersion: string;
  vendor: string;
  renderer: string;
  maxTextureSize: number;
  maxVertexAttribs: number;
  maxRenderbufferSize: number;
  extensionsCount: number;
  webgpuSupported: boolean;
  webgpuAdapter?: string;
}

export const GpuLab: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [gpuInfo, setGpuInfo] = useState<GpuInfo | null>(null);
  const [fps, setFps] = useState<number>(0);
  const [stressLevel, setStressLevel] = useState<number>(4);
  const [paused, setPaused] = useState<boolean>(false);

  // Inspect WebGL2 + WebGPU capabilities
  useEffect(() => {
    const probeCanvas = document.createElement('canvas');
    const gl =
      (probeCanvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (probeCanvas.getContext('webgl') as WebGLRenderingContext | null);

    let info: GpuInfo = {
      webglVersion: 'Unavailable',
      vendor: 'Unknown',
      renderer: 'Unknown',
      maxTextureSize: 0,
      maxVertexAttribs: 0,
      maxRenderbufferSize: 0,
      extensionsCount: 0,
      webgpuSupported: 'gpu' in navigator,
    };

    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const vendor = dbg
        ? String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL))
        : String(gl.getParameter(gl.VENDOR));
      const renderer = dbg
        ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
        : String(gl.getParameter(gl.RENDERER));

      info = {
        webglVersion: gl instanceof WebGL2RenderingContext ? 'WebGL 2.0' : 'WebGL 1.0',
        vendor,
        renderer,
        maxTextureSize: Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)),
        maxVertexAttribs: Number(gl.getParameter(gl.MAX_VERTEX_ATTRIBS)),
        maxRenderbufferSize: Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)),
        extensionsCount: (gl.getSupportedExtensions() ?? []).length,
        webgpuSupported: 'gpu' in navigator,
      };
    }

    setGpuInfo(info);

    // Probe WebGPU adapter if available
    const navAny = navigator as unknown as {
      gpu?: {
        requestAdapter(): Promise<{
          info?: { vendor?: string; architecture?: string; description?: string };
        } | null>;
      };
    };
    if (navAny.gpu) {
      navAny.gpu
        .requestAdapter()
        .then((adapter) => {
          if (!adapter) return;
          const desc =
            adapter.info?.description ||
            [adapter.info?.vendor, adapter.info?.architecture].filter(Boolean).join(' · ') ||
            'WebGPU Adapter Ready';
          setGpuInfo((prev) => (prev ? { ...prev, webgpuAdapter: desc } : prev));
        })
        .catch(() => {});
    }
  }, []);

  // Real-time Raymarched / Fractal GLSL Shader Stress Benchmark
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl');
    if (!gl) return;

    const vsSource = `
      attribute vec2 a_pos;
      void main() {
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }
    `;

    const fsSource = `
      precision highp float;
      uniform vec2 u_res;
      uniform float u_time;
      uniform float u_iters;

      vec3 palette(float t) {
        vec3 a = vec3(0.08, 0.16, 0.28);
        vec3 b = vec3(0.14, 0.45, 0.55);
        vec3 c = vec3(1.0, 1.0, 1.0);
        vec3 d = vec3(0.0, 0.25, 0.52);
        return a + b * cos(6.28318 * (c * t + d));
      }

      void main() {
        vec2 uv = (gl_FragCoord.xy * 2.0 - u_res.xy) / min(u_res.x, u_res.y);
        vec2 uv0 = uv;
        vec3 finalColor = vec3(0.0);
        int maxLoop = int(u_iters);
        for (int i = 0; i < 12; i++) {
          if (i >= maxLoop) break;
          uv = fract(uv * 1.5) - 0.5;
          float d = length(uv) * exp(-length(uv0));
          vec3 col = palette(length(uv0) + float(i) * 0.35 + u_time * 0.35);
          d = sin(d * 8.0 + u_time) / 8.0;
          d = abs(d);
          d = pow(0.012 / max(d, 0.0005), 1.15);
          finalColor += col * d;
        }
        gl_FragColor = vec4(finalColor, 1.0);
      }
    `;

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, vsSource);
    const fs = compile(gl.FRAGMENT_SHADER, fsSource);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const posLoc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, 'u_res');
    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uIters = gl.getUniformLocation(prog, 'u_iters');

    let rafId = 0;
    let frames = 0;
    let lastFpsTs = performance.now();
    const startTs = performance.now();

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      if (paused) return;

      const dpr = Math.min(window.devicePixelRatio, 2);
      const w = Math.floor(canvas.clientWidth * dpr);
      const h = Math.floor(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, (now - startTs) * 0.001);
      gl.uniform1f(uIters, stressLevel);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      frames++;
      if (now - lastFpsTs >= 500) {
        setFps(Math.round((frames * 1000) / (now - lastFpsTs)));
        frames = 0;
        lastFpsTs = now;
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [stressLevel, paused]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
            <Cpu className="h-4 w-4" /> GPU RENDERER
          </div>
          <p className="mt-2 text-sm font-semibold text-white break-words">
            {gpuInfo?.renderer ?? 'Probing...'}
          </p>
          <p className="mt-1 text-xs font-mono text-slate-400">{gpuInfo?.vendor}</p>
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
            <Gauge className="h-4 w-4" /> LIVE SHADER FPS
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-white">
            {paused ? 'PAUSED' : `${fps} FPS`}
          </p>
          <p className="mt-1 text-xs font-mono text-slate-400">
            {gpuInfo?.webglVersion} · {gpuInfo?.extensionsCount ?? 0} extensions
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-mono text-violet-400">
            <Layers className="h-4 w-4" /> TEXTURE / BUFFER LIMITS
          </div>
          <p className="mt-2 font-mono text-lg font-bold text-white">
            {gpuInfo?.maxTextureSize ?? 0}px
          </p>
          <p className="mt-1 text-xs font-mono text-slate-400">
            Max Renderbuffer: {gpuInfo?.maxRenderbufferSize ?? 0}px
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-mono text-amber-400">
            <Sparkles className="h-4 w-4" /> WEBGPU STATUS
          </div>
          <p className="mt-2 text-sm font-semibold text-white">
            {gpuInfo?.webgpuSupported ? 'Available (navigator.gpu)' : 'Not Enabled'}
          </p>
          <p className="mt-1 text-xs font-mono text-slate-400 truncate">
            {gpuInfo?.webgpuAdapter ?? 'Chromium WebGPU API'}
          </p>
        </div>
      </div>

      <div className="glass-panel overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-white">
              GLSL Fragment Shader Stress & Render Pipeline
            </h3>
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 font-mono text-xs text-slate-300">
              <span>Octaves: {stressLevel}</span>
              <input
                type="range"
                min={1}
                max={12}
                value={stressLevel}
                onChange={(e) => setStressLevel(Number(e.target.value))}
                className="w-28 accent-cyan-400"
              />
            </label>
            <button
              onClick={() => setPaused((p) => !p)}
              className="rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5 font-mono text-xs text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300"
            >
              {paused ? 'Resume' : 'Pause'}
            </button>
          </div>
        </div>
        <canvas ref={canvasRef} className="block h-[340px] w-full bg-black" />
      </div>
    </div>
  );
};
