import React, { useEffect, useRef, useState } from 'react';
import { Camera, Mic, Volume2, VideoOff, MicOff, RefreshCw } from 'lucide-react';
import type { TopologyNode } from '../types/hardware';

interface MediaLabPanelProps {
  onNodesChange: (nodes: TopologyNode[]) => void;
}

export const MediaLabPanel: React.FC<MediaLabPanelProps> = ({ onNodesChange }) => {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [camActive, setCamActive] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [camInfo, setCamInfo] = useState<string>('');
  const [toneFreq, setToneFreq] = useState(440);
  const [tonePan, setTonePan] = useState<'left' | 'center' | 'right'>('center');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const fftCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fftRafRef = useRef<number>(0);

  const enumerate = async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      setDevices(list);
      onNodesChange(
        list
          .filter((d) => d.kind === 'videoinput' || d.kind === 'audioinput')
          .slice(0, 4)
          .map((d, i) => ({
            id: `media-${d.kind}-${i}`,
            name: d.label || `${d.kind} #${i + 1}`,
            kind: 'media',
            detail: d.kind,
            active: (d.kind === 'videoinput' && camActive) || (d.kind === 'audioinput' && micActive),
          })),
      );
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    enumerate();
    return () => {
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      cancelAnimationFrame(fftRafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleCamera = async () => {
    if (camActive) {
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      setCamActive(false);
      setCamInfo('');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      camStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      const track = stream.getVideoTracks()[0];
      const settings = track.getSettings();
      setCamInfo(
        `${track.label || 'Camera'} · ${settings.width ?? '?'}x${settings.height ?? '?'} @ ${
          settings.frameRate ? Math.round(settings.frameRate) : '?'
        }fps`,
      );
      setCamActive(true);
      enumerate();
    } catch (err) {
      setCamInfo(`Camera error: ${String(err)}`);
    }
  };

  const toggleMic = async () => {
    if (micActive) {
      cancelAnimationFrame(fftRafRef.current);
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
      setMicActive(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      setMicActive(true);
      enumerate();

      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      const draw = () => {
        fftRafRef.current = requestAnimationFrame(draw);
        const canvas = fftCanvasRef.current;
        if (!canvas) return;
        const c2d = canvas.getContext('2d');
        if (!c2d) return;

        analyser.getByteFrequencyData(data);
        c2d.fillStyle = '#05070B';
        c2d.fillRect(0, 0, canvas.width, canvas.height);

        const barWidth = canvas.width / data.length;
        for (let i = 0; i < data.length; i++) {
          const v = data[i] / 255;
          const h = v * canvas.height;
          c2d.fillStyle = `hsl(${185 + v * 45}, 90%, ${45 + v * 20}%)`;
          c2d.fillRect(i * barWidth, canvas.height - h, barWidth - 2, h);
        }
      };
      draw();
    } catch {
      setMicActive(false);
    }
  };

  const playSpeakerTest = () => {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const panner = ctx.createStereoPanner();

    osc.type = 'sine';
    osc.frequency.value = toneFreq;
    panner.pan.value = tonePan === 'left' ? -1 : tonePan === 'right' ? 1 : 0;

    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);

    osc.connect(gain).connect(panner).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.58);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Camera className="h-5 w-5 text-rose-400" /> Media, Audio FFT & Speaker Diagnostics
          </h2>
          <p className="text-xs text-slate-400">
            Test cameras, live microphone frequency spectrum (Web Audio FFT), and stereo Left/Right speaker channels.
          </p>
        </div>
        <button
          onClick={enumerate}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:border-rose-400/50"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Rescan Media ({devices.length})
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Camera Preview */}
        <div className="glass-panel rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs text-rose-300">WEBRTC CAMERA FEED</span>
            <button
              onClick={toggleCamera}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border ${
                camActive
                  ? 'border-rose-400/40 bg-rose-500/20 text-rose-200'
                  : 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
              }`}
            >
              {camActive ? <VideoOff className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
              {camActive ? 'Stop Camera' : 'Start Camera'}
            </button>
          </div>
          <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-950 border border-slate-800">
            <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
            {!camActive && (
              <div className="absolute inset-0 flex items-center justify-center text-xs font-mono text-slate-600">
                Camera Standby
              </div>
            )}
          </div>
          {camInfo && <p className="font-mono text-[11px] text-slate-400">{camInfo}</p>}
        </div>

        {/* Mic FFT + Speaker Test */}
        <div className="space-y-4">
          <div className="glass-panel rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-cyan-300">LIVE MICROPHONE FFT SPECTRUM</span>
              <button
                onClick={toggleMic}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border ${
                  micActive
                    ? 'border-rose-400/40 bg-rose-500/20 text-rose-200'
                    : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                }`}
              >
                {micActive ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                {micActive ? 'Stop Mic' : 'Start Mic FFT'}
              </button>
            </div>
            <canvas
              ref={fftCanvasRef}
              width={520}
              height={130}
              className="w-full h-[130px] rounded-xl border border-slate-800 bg-[#05070B]"
            />
          </div>

          <div className="glass-panel rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-emerald-300 flex items-center gap-1.5">
                <Volume2 className="h-4 w-4" /> STEREO SPEAKER / CHANNEL TEST
              </span>
              <span className="font-mono text-xs text-slate-400">{toneFreq} Hz</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="range"
                min={120}
                max={2000}
                step={20}
                value={toneFreq}
                onChange={(e) => setToneFreq(Number(e.target.value))}
                className="flex-1 min-w-[120px] accent-emerald-400"
              />
              {(['left', 'center', 'right'] as const).map((pan) => (
                <button
                  key={pan}
                  onClick={() => setTonePan(pan)}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] uppercase ${
                    tonePan === pan
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                      : 'border-slate-800 bg-slate-900 text-slate-400'
                  }`}
                >
                  {pan}
                </button>
              ))}
              <button
                onClick={playSpeakerTest}
                className="rounded-lg bg-emerald-500/25 border border-emerald-400/40 px-3.5 py-1.5 font-mono text-xs font-semibold text-emerald-200 hover:bg-emerald-500/35"
              >
                Play Tone
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Detected Media Endpoints */}
      <div className="glass-panel rounded-2xl p-4">
        <div className="font-mono text-[11px] uppercase text-slate-400 mb-2">
          Enumerated Audio / Video Endpoints ({devices.length})
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {devices.map((d, i) => (
            <div key={i} className="rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 text-xs">
              <div className="font-mono text-[10px] uppercase text-rose-400">{d.kind}</div>
              <div className="mt-0.5 text-slate-200 truncate">
                {d.label || `Permission required for label (#${i + 1})`}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
