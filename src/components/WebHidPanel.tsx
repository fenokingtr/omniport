import React, { useCallback, useEffect, useState } from 'react';
import { Keyboard, Plus, Send, AlertTriangle, Lock, LockOpen } from 'lucide-react';
import type { HIDDeviceLike, TopologyNode } from '../types/hardware';
import {
  bytesToHex,
  formatHex,
  lookupHidUsagePage,
  lookupVendor,
  parseHexString,
} from '../data/usbDatabase';

interface WebHidPanelProps {
  onNodesChange: (nodes: TopologyNode[]) => void;
}

interface HidLog {
  ts: string;
  reportId: number;
  hex: string;
  dir: 'IN' | 'OUT' | 'INFO' | 'ERR';
}

export const WebHidPanel: React.FC<WebHidPanelProps> = ({ onNodesChange }) => {
  const hidApi = (navigator as unknown as {
    hid?: {
      getDevices(): Promise<HIDDeviceLike[]>;
      requestDevice(opts: { filters: object[] }): Promise<HIDDeviceLike[]>;
      addEventListener(type: string, cb: () => void): void;
      removeEventListener(type: string, cb: () => void): void;
    };
  }).hid;

  const [devices, setDevices] = useState<HIDDeviceLike[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [reportId, setReportId] = useState<number>(0);
  const [payloadHex, setPayloadHex] = useState<string>('00 00 00 00');
  const [logs, setLogs] = useState<HidLog[]>([]);

  const pushLog = useCallback((dir: HidLog['dir'], reportIdNum: number, hex: string) => {
    const ts = new Date().toLocaleTimeString('tr-TR', { hour12: false });
    setLogs((prev) => [{ ts, dir, reportId: reportIdNum, hex }, ...prev].slice(0, 100));
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!hidApi) return;
    try {
      const list = await hidApi.getDevices();
      setDevices(list);
      onNodesChange(
        list.map((d, i) => ({
          id: `hid-${d.vendorId}-${d.productId}-${i}`,
          name: d.productName || lookupVendor(d.vendorId).name,
          kind: 'hid',
          detail: `${formatHex(d.vendorId)}:${formatHex(d.productId)}`,
          active: d.opened,
        })),
      );
    } catch (err) {
      pushLog('ERR', 0, String(err));
    }
  }, [hidApi, onNodesChange, pushLog]);

  useEffect(() => {
    refreshDevices();
    if (!hidApi) return;
    const onChange = () => refreshDevices();
    hidApi.addEventListener('connect', onChange);
    hidApi.addEventListener('disconnect', onChange);
    return () => {
      hidApi.removeEventListener('connect', onChange);
      hidApi.removeEventListener('disconnect', onChange);
    };
  }, [hidApi, refreshDevices]);

  const selected = devices[selectedIdx] ?? null;

  useEffect(() => {
    if (!selected || !selected.opened) return;
    const handler = (ev: Event) => {
      const e = ev as unknown as { reportId: number; data: DataView };
      const bytes = new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength);
      pushLog('IN', e.reportId, bytesToHex(bytes));
    };
    selected.addEventListener('inputreport', handler);
    return () => selected.removeEventListener('inputreport', handler);
  }, [selected, selected?.opened, pushLog]);

  const requestHid = async () => {
    if (!hidApi) return;
    try {
      const list = await hidApi.requestDevice({ filters: [] });
      if (list.length > 0) {
        pushLog('INFO', 0, `Authorized ${list.length} HID interface(s)`);
        await refreshDevices();
      }
    } catch (err) {
      pushLog('ERR', 0, `Pair cancelled: ${String(err)}`);
    }
  };

  const toggleOpen = async () => {
    if (!selected) return;
    try {
      if (selected.opened) {
        await selected.close();
        pushLog('INFO', 0, `Closed ${selected.productName}`);
      } else {
        await selected.open();
        pushLog('INFO', 0, `Listening for live HID input reports on ${selected.productName}`);
      }
      await refreshDevices();
    } catch (err) {
      pushLog('ERR', 0, String(err));
    }
  };

  const sendReport = async (isFeature: boolean) => {
    if (!selected || !selected.opened) {
      pushLog('ERR', 0, 'Open the HID device first.');
      return;
    }
    try {
      const bytes = parseHexString(payloadHex);
      if (isFeature) {
        await selected.sendFeatureReport(reportId, bytes as unknown as BufferSource);
      } else {
        await selected.sendReport(reportId, bytes as unknown as BufferSource);
      }
      pushLog('OUT', reportId, `${isFeature ? 'FEATURE ' : ''}${bytesToHex(bytes)}`);
    } catch (err) {
      pushLog('ERR', reportId, String(err));
    }
  };

  if (!hidApi) {
    return (
      <div className="glass-panel rounded-2xl p-6 text-amber-300 flex items-center gap-3">
        <AlertTriangle className="h-5 w-5 shrink-0" />
        <div>
          <h3 className="font-semibold">WebHID API is not supported in this browser</h3>
          <p className="mt-1 text-xs text-slate-400">
            Open in Chrome, Edge, or Brave to inspect keyboards, mice, RGB controllers, drawing tablets, and Stream Decks.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Keyboard className="h-5 w-5 text-violet-400" /> WebHID Live Report Monitor & Controller
          </h2>
          <p className="text-xs text-slate-400">
            Stream live HID input reports (buttons, sensors, dials) and transmit Output/Feature reports (RGB, haptics, macros).
          </p>
        </div>
        <button
          onClick={requestHid}
          className="inline-flex items-center gap-1.5 rounded-xl bg-violet-500/20 border border-violet-400/40 px-4 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/30"
        >
          <Plus className="h-4 w-4" /> Pair HID Device
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-4 lg:col-span-4 space-y-2.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
            HID Interfaces ({devices.length})
          </div>
          {devices.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
              No HID devices paired. Click &ldquo;Pair HID Device&rdquo; to select a peripheral.
            </div>
          ) : (
            devices.map((d, idx) => (
              <button
                key={`${d.vendorId}-${d.productId}-${idx}`}
                onClick={() => setSelectedIdx(idx)}
                className={`w-full rounded-xl border p-3 text-left transition ${
                  idx === selectedIdx
                    ? 'border-violet-400/50 bg-violet-500/10'
                    : 'border-slate-800/80 bg-slate-900/40 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white truncate">
                    {d.productName || lookupVendor(d.vendorId).name}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                      d.opened ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {d.opened ? 'LIVE' : 'IDLE'}
                  </span>
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-400">
                  {formatHex(d.vendorId)}:{formatHex(d.productId)} · {d.collections.length} collection(s)
                </div>
              </button>
            ))
          )}
        </div>

        <div className="space-y-4 lg:col-span-8">
          {selected && (
            <div className="glass-panel rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-white">{selected.productName}</h3>
                  <p className="font-mono text-xs text-slate-400">
                    {lookupVendor(selected.vendorId).name} · {formatHex(selected.vendorId)}:
                    {formatHex(selected.productId)}
                  </p>
                </div>
                <button
                  onClick={toggleOpen}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold border ${
                    selected.opened
                      ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                      : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                  }`}
                >
                  {selected.opened ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5" />}
                  {selected.opened ? 'Stop Listening' : 'Open & Listen'}
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {selected.collections.map((c, idx) => (
                  <span
                    key={idx}
                    className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1 font-mono text-[11px] text-violet-300"
                  >
                    {lookupHidUsagePage(c.usagePage)} · Usage {formatHex(c.usage, 2)}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 border-t border-slate-800/80 pt-4 sm:grid-cols-12">
                <div className="sm:col-span-2">
                  <label className="block font-mono text-[10px] text-slate-400">REPORT ID</label>
                  <input
                    type="number"
                    min={0}
                    max={255}
                    value={reportId}
                    onChange={(e) => setReportId(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-white"
                  />
                </div>
                <div className="sm:col-span-6">
                  <label className="block font-mono text-[10px] text-slate-400">HEX REPORT BYTES</label>
                  <input
                    type="text"
                    value={payloadHex}
                    onChange={(e) => setPayloadHex(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-white"
                  />
                </div>
                <div className="sm:col-span-4 flex items-end gap-2">
                  <button
                    onClick={() => sendReport(false)}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-violet-500/20 border border-violet-500/40 px-2.5 py-1.5 font-mono text-xs text-violet-200 hover:bg-violet-500/30"
                  >
                    <Send className="h-3.5 w-3.5" /> Output
                  </button>
                  <button
                    onClick={() => sendReport(true)}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-800 border border-slate-700 px-2.5 py-1.5 font-mono text-xs text-slate-200 hover:border-violet-500/40"
                  >
                    Feature
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="glass-panel rounded-2xl p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                Live Input Report Stream
              </span>
              <button
                onClick={() => setLogs([])}
                className="font-mono text-[10px] text-slate-500 hover:text-slate-300"
              >
                Clear
              </button>
            </div>
            <div className="h-52 overflow-y-auto rounded-xl bg-slate-950/80 p-3 font-mono text-[11px] space-y-1">
              {logs.length === 0 ? (
                <div className="text-slate-600">Open a HID device and press buttons / move controls to inspect raw packets...</div>
              ) : (
                logs.map((l, i) => (
                  <div key={i} className="flex gap-2">
                    <span className="text-slate-600 shrink-0">{l.ts}</span>
                    <span
                      className={`shrink-0 font-bold ${
                        l.dir === 'IN'
                          ? 'text-violet-400'
                          : l.dir === 'OUT'
                            ? 'text-cyan-400'
                            : l.dir === 'ERR'
                              ? 'text-rose-400'
                              : 'text-slate-400'
                      }`}
                    >
                      [{l.dir} #{l.reportId}]
                    </span>
                    <span className="text-slate-200 break-all">{l.hex}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
