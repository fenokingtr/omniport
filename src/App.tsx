import React, { useCallback, useMemo, useState } from 'react';
import {
  Activity,
  Bluetooth,
  Camera,
  Cpu,
  Gamepad2,
  Keyboard,
  LayoutGrid,
  Music,
  Terminal,
  Usb,
} from 'lucide-react';
import type { ModuleTab, TopologyDeviceKind, TopologyNode } from './types/hardware';
import { OverviewPanel } from './components/OverviewPanel';
import { WebUsbPanel } from './components/WebUsbPanel';
import { WebHidPanel } from './components/WebHidPanel';
import { WebSerialPanel } from './components/WebSerialPanel';
import { WebBluetoothPanel } from './components/WebBluetoothPanel';
import { GamepadPanel } from './components/GamepadPanel';
import { WebMidiPanel } from './components/WebMidiPanel';
import { MediaLabPanel } from './components/MediaLabPanel';
import { GpuLab } from './components/GpuLab';

const NAV_ITEMS: { id: ModuleTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview & 3D', icon: LayoutGrid },
  { id: 'usb', label: 'WebUSB', icon: Usb },
  { id: 'hid', label: 'WebHID', icon: Keyboard },
  { id: 'serial', label: 'WebSerial', icon: Terminal },
  { id: 'bluetooth', label: 'WebBluetooth', icon: Bluetooth },
  { id: 'gamepad', label: 'Gamepad', icon: Gamepad2 },
  { id: 'midi', label: 'WebMIDI', icon: Music },
  { id: 'media', label: 'Media / FFT', icon: Camera },
  { id: 'gpu', label: 'WebGL / GPU', icon: Cpu },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ModuleTab>('overview');
  const [nodesByKind, setNodesByKind] = useState<Record<TopologyDeviceKind, TopologyNode[]>>({
    usb: [],
    hid: [],
    serial: [],
    bluetooth: [],
    gamepad: [],
    midi: [],
    media: [],
  });

  const makeUpdater = useCallback(
    (kind: TopologyDeviceKind) => (nodes: TopologyNode[]) => {
      setNodesByKind((prev) => ({ ...prev, [kind]: nodes }));
    },
    [],
  );

  const onUsbNodes = useMemo(() => makeUpdater('usb'), [makeUpdater]);
  const onHidNodes = useMemo(() => makeUpdater('hid'), [makeUpdater]);
  const onSerialNodes = useMemo(() => makeUpdater('serial'), [makeUpdater]);
  const onBleNodes = useMemo(() => makeUpdater('bluetooth'), [makeUpdater]);
  const onGamepadNodes = useMemo(() => makeUpdater('gamepad'), [makeUpdater]);
  const onMidiNodes = useMemo(() => makeUpdater('midi'), [makeUpdater]);
  const onMediaNodes = useMemo(() => makeUpdater('media'), [makeUpdater]);

  const allNodes = useMemo(
    () => [
      ...nodesByKind.usb,
      ...nodesByKind.hid,
      ...nodesByKind.serial,
      ...nodesByKind.bluetooth,
      ...nodesByKind.gamepad,
      ...nodesByKind.midi,
      ...nodesByKind.media,
    ],
    [nodesByKind],
  );

  return (
    <div className="min-h-screen bg-[#05070B] bg-cyber-grid text-slate-100">
      {/* Top Command Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#05070B]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400/25 to-emerald-400/20 border border-cyan-400/40 shadow-[0_0_24px_rgba(34,211,238,0.2)]">
              <Activity className="h-5 w-5 text-cyan-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white">OmniPort</h1>
                <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                  WEB HARDWARE LAB
                </span>
              </div>
              <p className="font-mono text-[10px] text-slate-400">
                Zero-Install · WebGL2 · WebUSB · WebHID · WebSerial · WebBluetooth · WebMIDI
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/80 px-3 py-1 font-mono text-xs">
              <span
                className={`h-2 w-2 rounded-full ${
                  allNodes.length > 0
                    ? 'bg-emerald-400 shadow-[0_0_10px_#34d399]'
                    : 'bg-cyan-400/70'
                }`}
              />
              <span className="text-slate-300">{allNodes.length} Linked</span>
            </div>
            <span
              className={`hidden sm:inline-flex rounded-full border px-2.5 py-1 font-mono text-[10px] ${
                window.isSecureContext
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
              }`}
            >
              {window.isSecureContext ? 'SECURE CONTEXT' : 'REQUIRES HTTPS'}
            </span>
          </div>
        </div>

        {/* Navigation Strip */}
        <nav className="mx-auto flex max-w-7xl gap-1.5 overflow-x-auto px-4 pb-3 sm:px-6">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200 shadow-[0_0_16px_rgba(34,211,238,0.15)]'
                    : 'border-slate-800/80 bg-slate-900/40 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Cockpit Surface — Keep panels mounted in DOM with hidden toggle so live connections persist across tabs */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className={activeTab === 'overview' ? 'block' : 'hidden'}>
          <OverviewPanel nodes={allNodes} onNavigate={setActiveTab} />
        </div>
        <div className={activeTab === 'usb' ? 'block' : 'hidden'}>
          <WebUsbPanel onNodesChange={onUsbNodes} />
        </div>
        <div className={activeTab === 'hid' ? 'block' : 'hidden'}>
          <WebHidPanel onNodesChange={onHidNodes} />
        </div>
        <div className={activeTab === 'serial' ? 'block' : 'hidden'}>
          <WebSerialPanel onNodesChange={onSerialNodes} />
        </div>
        <div className={activeTab === 'bluetooth' ? 'block' : 'hidden'}>
          <WebBluetoothPanel onNodesChange={onBleNodes} />
        </div>
        <div className={activeTab === 'gamepad' ? 'block' : 'hidden'}>
          <GamepadPanel onNodesChange={onGamepadNodes} />
        </div>
        <div className={activeTab === 'midi' ? 'block' : 'hidden'}>
          <WebMidiPanel onNodesChange={onMidiNodes} />
        </div>
        <div className={activeTab === 'media' ? 'block' : 'hidden'}>
          <MediaLabPanel onNodesChange={onMediaNodes} />
        </div>
        <div className={activeTab === 'gpu' ? 'block' : 'hidden'}>
          <GpuLab />
        </div>
      </main>
    </div>
  );
}
