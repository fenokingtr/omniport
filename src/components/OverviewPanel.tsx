import React, { useEffect, useState } from 'react';
import {
  BatteryCharging,
  CheckCircle2,
  Cpu,
  HardDrive,
  Monitor,
  Wifi,
  XCircle,
  ArrowUpRight,
} from 'lucide-react';
import type { ApiCapability, ModuleTab, TopologyNode } from '../types/hardware';
import { TopologyCanvas } from './TopologyCanvas';

interface OverviewPanelProps {
  nodes: TopologyNode[];
  onNavigate: (tab: ModuleTab) => void;
}

interface SystemTelemetry {
  cores: number;
  memoryGb: string;
  screen: string;
  pixelRatio: number;
  network: string;
  battery: string;
  storage: string;
  secureContext: boolean;
}

export const OverviewPanel: React.FC<OverviewPanelProps> = ({ nodes, onNavigate }) => {
  const [telemetry, setTelemetry] = useState<SystemTelemetry>({
    cores: navigator.hardwareConcurrency || 0,
    memoryGb: (navigator as unknown as { deviceMemory?: number }).deviceMemory
      ? `${(navigator as unknown as { deviceMemory?: number }).deviceMemory} GB+`
      : 'Restricted',
    screen: `${window.screen.width}×${window.screen.height}`,
    pixelRatio: window.devicePixelRatio || 1,
    network: 'Online',
    battery: 'Probing...',
    storage: 'Probing...',
    secureContext: window.isSecureContext,
  });

  useEffect(() => {
    const conn = (navigator as unknown as {
      connection?: { effectiveType?: string; downlink?: number };
    }).connection;
    if (conn) {
      setTelemetry((prev) => ({
        ...prev,
        network: `${(conn.effectiveType || 'net').toUpperCase()} · ${conn.downlink ?? '?'} Mbps`,
      }));
    }

    const navBat = navigator as unknown as {
      getBattery?: () => Promise<{ level: number; charging: boolean }>;
    };
    if (navBat.getBattery) {
      navBat
        .getBattery()
        .then((b) => {
          setTelemetry((prev) => ({
            ...prev,
            battery: `${Math.round(b.level * 100)}% (${b.charging ? 'AC / Charging' : 'Battery'})`,
          }));
        })
        .catch(() => setTelemetry((prev) => ({ ...prev, battery: 'Desktop / AC' })));
    } else {
      setTelemetry((prev) => ({ ...prev, battery: 'Desktop / Unsupported' }));
    }

    if (navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((est) => {
          const quotaGb = est.quota ? (est.quota / 1024 ** 3).toFixed(1) : '?';
          const usedMb = est.usage ? (est.usage / 1024 ** 2).toFixed(1) : '0';
          setTelemetry((prev) => ({ ...prev, storage: `${usedMb} MB / ${quotaGb} GB quota` }));
        })
        .catch(() => {});
    }
  }, []);

  const capabilities: (ApiCapability & { tab: ModuleTab })[] = [
    {
      id: 'webgl',
      name: 'WebGL 2.0 / 3D',
      supported: Boolean(document.createElement('canvas').getContext('webgl2')),
      secureContextRequired: false,
      note: '3D Topology & GLSL Shader Lab',
      tab: 'gpu',
    },
    {
      id: 'webgpu',
      name: 'WebGPU',
      supported: 'gpu' in navigator,
      secureContextRequired: true,
      note: 'Next-gen GPU compute adapter',
      tab: 'gpu',
    },
    {
      id: 'webusb',
      name: 'WebUSB',
      supported: 'usb' in navigator,
      secureContextRequired: true,
      note: 'Raw USB descriptors & bulk I/O',
      tab: 'usb',
    },
    {
      id: 'webhid',
      name: 'WebHID',
      supported: 'hid' in navigator,
      secureContextRequired: true,
      note: 'Keyboards, RGB, tablets, HID reports',
      tab: 'hid',
    },
    {
      id: 'webserial',
      name: 'WebSerial',
      supported: 'serial' in navigator,
      secureContextRequired: true,
      note: 'ESP32, Arduino, STM32 UART + DTR/RTS',
      tab: 'serial',
    },
    {
      id: 'webbluetooth',
      name: 'WebBluetooth',
      supported: 'bluetooth' in navigator,
      secureContextRequired: true,
      note: 'BLE GATT services & battery telemetry',
      tab: 'bluetooth',
    },
    {
      id: 'gamepad',
      name: 'Gamepad + Haptics',
      supported: 'getGamepads' in navigator,
      secureContextRequired: false,
      note: 'Analog drift & dual-rumble motors',
      tab: 'gamepad',
    },
    {
      id: 'webmidi',
      name: 'WebMIDI',
      supported: 'requestMIDIAccess' in navigator,
      secureContextRequired: true,
      note: 'MIDI keyboards, synths & pads',
      tab: 'midi',
    },
    {
      id: 'media',
      name: 'WebRTC & WebAudio',
      supported: Boolean(navigator.mediaDevices),
      secureContextRequired: true,
      note: 'Camera feed, Mic FFT & Stereo test',
      tab: 'media',
    },
  ];

  return (
    <div className="space-y-6">
      <TopologyCanvas nodes={nodes} />

      {/* Host PC Telemetry Bento Row */}
      <div className="grid grid-cols-2 gap-3.5 md:grid-cols-5">
        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-cyan-400">
            <Cpu className="h-3.5 w-3.5" /> CPU / RAM
          </div>
          <p className="mt-1.5 text-base font-bold text-white">{telemetry.cores} Threads</p>
          <p className="font-mono text-[11px] text-slate-400">Mem: {telemetry.memoryGb}</p>
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-violet-400">
            <Monitor className="h-3.5 w-3.5" /> DISPLAY
          </div>
          <p className="mt-1.5 text-base font-bold text-white">{telemetry.screen}</p>
          <p className="font-mono text-[11px] text-slate-400">DPR {telemetry.pixelRatio}x</p>
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-emerald-400">
            <BatteryCharging className="h-3.5 w-3.5" /> POWER
          </div>
          <p className="mt-1.5 text-sm font-bold text-white truncate">{telemetry.battery}</p>
          <p className="font-mono text-[11px] text-slate-400">
            {telemetry.secureContext ? 'HTTPS / Secure' : 'Insecure Context'}
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-blue-400">
            <Wifi className="h-3.5 w-3.5" /> NETWORK
          </div>
          <p className="mt-1.5 text-sm font-bold text-white truncate">{telemetry.network}</p>
          <p className="font-mono text-[11px] text-slate-400">
            {navigator.onLine ? 'Connected' : 'Offline'}
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 col-span-2 md:col-span-1">
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-amber-400">
            <HardDrive className="h-3.5 w-3.5" /> STORAGE
          </div>
          <p className="mt-1.5 text-sm font-bold text-white truncate">{telemetry.storage}</p>
          <p className="font-mono text-[11px] text-slate-400">Browser Origin</p>
        </div>
      </div>

      {/* Browser Hardware API Matrix */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Browser Hardware Capability Matrix
            </h3>
            <p className="text-xs text-slate-400">
              Click any module to pair, inspect, and control hardware directly from your browser.
            </p>
          </div>
          <span className="font-mono text-xs text-cyan-400">
            {capabilities.filter((c) => c.supported).length}/{capabilities.length} Ready
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {capabilities.map((cap) => (
            <button
              key={cap.id}
              onClick={() => onNavigate(cap.tab)}
              className="group flex items-start justify-between rounded-xl border border-slate-800/90 bg-slate-950/60 p-3.5 text-left transition hover:border-cyan-400/45 hover:bg-slate-900/70"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {cap.supported ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-rose-400 shrink-0" />
                  )}
                  <span className="text-sm font-semibold text-white">{cap.name}</span>
                </div>
                <p className="text-xs text-slate-400">{cap.note}</p>
              </div>
              <ArrowUpRight className="h-4 w-4 text-slate-600 transition group-hover:text-cyan-300 shrink-0" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
