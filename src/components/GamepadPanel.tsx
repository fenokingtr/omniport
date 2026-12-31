import React, { useEffect, useState } from 'react';
import { Gamepad2, Vibrate } from 'lucide-react';
import type { TopologyNode } from '../types/hardware';

interface GamepadPanelProps {
  onNodesChange: (nodes: TopologyNode[]) => void;
}

interface PadSnapshot {
  index: number;
  id: string;
  mapping: string;
  axes: number[];
  buttons: { pressed: boolean; value: number }[];
  hasRumble: boolean;
}

export const GamepadPanel: React.FC<GamepadPanelProps> = ({ onNodesChange }) => {
  const [pads, setPads] = useState<PadSnapshot[]>([]);
  const [strongMag, setStrongMag] = useState(0.8);
  const [weakMag, setWeakMag] = useState(0.5);
  const [duration, setDuration] = useState(350);

  useEffect(() => {
    let rafId = 0;
    let lastSig = '';

    const poll = () => {
      rafId = requestAnimationFrame(poll);
      const raw = navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
      const active = raw.filter((g): g is Gamepad => g !== null);

      const sig = active.map((g) => `${g.index}:${g.id}`).join('|');
      if (sig !== lastSig) {
        lastSig = sig;
        onNodesChange(
          active.map((g) => ({
            id: `gamepad-${g.index}`,
            name: g.id.slice(0, 34),
            kind: 'gamepad',
            detail: `${g.buttons.length} btns · ${g.axes.length} axes`,
            active: true,
          })),
        );
      }

      setPads(
        active.map((g) => ({
          index: g.index,
          id: g.id,
          mapping: g.mapping || 'raw',
          axes: Array.from(g.axes),
          buttons: g.buttons.map((b) => ({ pressed: b.pressed, value: b.value })),
          hasRumble: Boolean((g as unknown as { vibrationActuator?: unknown }).vibrationActuator),
        })),
      );
    };

    rafId = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(rafId);
  }, [onNodesChange]);

  const triggerRumble = async (padIndex: number) => {
    const g = navigator.getGamepads()[padIndex] as unknown as {
      vibrationActuator?: {
        playEffect(
          type: string,
          params: {
            duration: number;
            strongMagnitude: number;
            weakMagnitude: number;
          },
        ): Promise<string>;
      };
    } | null;
    if (!g?.vibrationActuator) return;
    try {
      await g.vibrationActuator.playEffect('dual-rumble', {
        duration,
        strongMagnitude: strongMag,
        weakMagnitude: weakMag,
      });
    } catch {
      // Some controllers do not expose dual-rumble
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-white flex items-center gap-2">
          <Gamepad2 className="h-5 w-5 text-emerald-400" /> Gamepad Studio, Drift & Haptics Tester
        </h2>
        <p className="text-xs text-slate-400">
          Plug in any Xbox, DualSense, DualShock, Switch Pro or USB controller and press any button to wake it up.
        </p>
      </div>

      {pads.length === 0 ? (
        <div className="glass-panel rounded-2xl p-10 text-center space-y-2">
          <Gamepad2 className="mx-auto h-10 w-10 text-slate-600" />
          <p className="text-sm font-medium text-slate-300">No active controller detected</p>
          <p className="text-xs text-slate-500">
            Connect a controller via USB or Bluetooth and press any button — browsers expose gamepads on first input.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {pads.map((pad) => {
            const lx = pad.axes[0] ?? 0;
            const ly = pad.axes[1] ?? 0;
            const rx = pad.axes[2] ?? 0;
            const ry = pad.axes[3] ?? 0;

            return (
              <div key={pad.index} className="glass-panel rounded-2xl p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      Controller #{pad.index} — {pad.id}
                    </h3>
                    <p className="font-mono text-xs text-slate-400">
                      Mapping: {pad.mapping} · {pad.buttons.length} buttons · {pad.axes.length} axes
                    </p>
                  </div>
                  {pad.hasRumble && (
                    <button
                      onClick={() => triggerRumble(pad.index)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30"
                    >
                      <Vibrate className="h-4 w-4" /> Test Dual-Rumble
                    </button>
                  )}
                </div>

                {/* Analog Sticks & Haptics Sliders */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {[
                    { label: 'Left Stick (Axis 0/1)', x: lx, y: ly },
                    { label: 'Right Stick (Axis 2/3)', x: rx, y: ry },
                  ].map((stick) => (
                    <div
                      key={stick.label}
                      className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 flex flex-col items-center"
                    >
                      <span className="font-mono text-[11px] text-slate-400 mb-3">{stick.label}</span>
                      <div className="relative h-28 w-28 rounded-full border border-slate-700 bg-slate-900/80">
                        <div className="absolute inset-x-0 top-1/2 h-px bg-slate-800" />
                        <div className="absolute inset-y-0 left-1/2 w-px bg-slate-800" />
                        <div
                          className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]"
                          style={{
                            left: `${50 + stick.x * 44}%`,
                            top: `${50 + stick.y * 44}%`,
                          }}
                        />
                      </div>
                      <span className="mt-2 font-mono text-[11px] text-emerald-300">
                        X: {stick.x.toFixed(3)} · Y: {stick.y.toFixed(3)}
                      </span>
                    </div>
                  ))}

                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-3">
                    <span className="font-mono text-[11px] text-slate-400">Haptics / Rumble Tuning</span>
                    <label className="block text-xs text-slate-300 font-mono">
                      Strong Motor: {Math.round(strongMag * 100)}%
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={strongMag}
                        onChange={(e) => setStrongMag(Number(e.target.value))}
                        className="mt-1 w-full accent-emerald-400"
                      />
                    </label>
                    <label className="block text-xs text-slate-300 font-mono">
                      Weak Motor: {Math.round(weakMag * 100)}%
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={weakMag}
                        onChange={(e) => setWeakMag(Number(e.target.value))}
                        className="mt-1 w-full accent-emerald-400"
                      />
                    </label>
                    <label className="block text-xs text-slate-300 font-mono">
                      Duration: {duration}ms
                      <input
                        type="range"
                        min={50}
                        max={1500}
                        step={50}
                        value={duration}
                        onChange={(e) => setDuration(Number(e.target.value))}
                        className="mt-1 w-full accent-emerald-400"
                      />
                    </label>
                  </div>
                </div>

                {/* All Buttons Matrix */}
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-2">
                    Buttons & Analog Triggers
                  </div>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                    {pad.buttons.map((b, bi) => (
                      <div
                        key={bi}
                        className={`rounded-xl border px-2 py-2 text-center font-mono text-[11px] transition ${
                          b.pressed || b.value > 0.05
                            ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200 shadow-[0_0_14px_rgba(52,211,153,0.3)]'
                            : 'border-slate-800 bg-slate-950/60 text-slate-400'
                        }`}
                      >
                        <div>B{bi}</div>
                        <div className="text-[10px] opacity-75">{b.value.toFixed(2)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
