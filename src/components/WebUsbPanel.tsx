import React, { useCallback, useEffect, useState } from 'react';
import { Usb, Plus, RefreshCw, Send, Download, LockOpen, Lock, AlertTriangle } from 'lucide-react';
import type { TopologyNode, USBDeviceLike } from '../types/hardware';
import {
  bytesToAscii,
  bytesToHex,
  formatHex,
  lookupUsbClass,
  lookupVendor,
  parseHexString,
} from '../data/usbDatabase';

interface WebUsbPanelProps {
  onNodesChange: (nodes: TopologyNode[]) => void;
}

interface PacketLog {
  ts: string;
  dir: 'TX' | 'RX' | 'INFO' | 'ERR';
  text: string;
}

export const WebUsbPanel: React.FC<WebUsbPanelProps> = ({ onNodesChange }) => {
  const usbApi = (navigator as unknown as {
    usb?: {
      getDevices(): Promise<USBDeviceLike[]>;
      requestDevice(opts: { filters: object[] }): Promise<USBDeviceLike>;
      addEventListener(type: string, cb: () => void): void;
      removeEventListener(type: string, cb: () => void): void;
    };
  }).usb;

  const [devices, setDevices] = useState<USBDeviceLike[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [claimedIface, setClaimedIface] = useState<number | null>(null);
  const [endpointNum, setEndpointNum] = useState<number>(1);
  const [hexPayload, setHexPayload] = useState<string>('00 01 02 03');
  const [readLen, setReadLen] = useState<number>(64);
  const [logs, setLogs] = useState<PacketLog[]>([]);

  const pushLog = useCallback((dir: PacketLog['dir'], text: string) => {
    const ts = new Date().toLocaleTimeString('tr-TR', { hour12: false });
    setLogs((prev) => [{ ts, dir, text }, ...prev].slice(0, 80));
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!usbApi) return;
    try {
      const list = await usbApi.getDevices();
      setDevices(list);
      onNodesChange(
        list.map((d, i) => ({
          id: `usb-${d.vendorId}-${d.productId}-${i}`,
          name: d.productName || lookupVendor(d.vendorId).name,
          kind: 'usb',
          detail: `${formatHex(d.vendorId)}:${formatHex(d.productId)}`,
          active: d.opened,
        })),
      );
    } catch (err) {
      pushLog('ERR', `List error: ${String(err)}`);
    }
  }, [usbApi, onNodesChange, pushLog]);

  useEffect(() => {
    refreshDevices();
    if (!usbApi) return;
    const onChange = () => refreshDevices();
    usbApi.addEventListener('connect', onChange);
    usbApi.addEventListener('disconnect', onChange);
    return () => {
      usbApi.removeEventListener('connect', onChange);
      usbApi.removeEventListener('disconnect', onChange);
    };
  }, [usbApi, refreshDevices]);

  const requestNewDevice = async () => {
    if (!usbApi) return;
    try {
      const dev = await usbApi.requestDevice({ filters: [] });
      pushLog(
        'INFO',
        `Paired: ${dev.productName || 'USB Device'} (${formatHex(dev.vendorId)}:${formatHex(dev.productId)})`,
      );
      await refreshDevices();
    } catch (err) {
      pushLog('ERR', `Pair cancelled or failed: ${String(err)}`);
    }
  };

  const selected = devices[selectedIdx] ?? null;

  const toggleOpen = async () => {
    if (!selected) return;
    try {
      if (selected.opened) {
        await selected.close();
        setClaimedIface(null);
        pushLog('INFO', `Closed ${selected.productName || 'device'}`);
      } else {
        await selected.open();
        if (!selected.configuration && selected.configurations.length > 0) {
          await selected.selectConfiguration(selected.configurations[0].configurationValue);
        }
        pushLog('INFO', `Opened ${selected.productName || 'device'} (USB ${selected.usbVersionMajor}.${selected.usbVersionMinor})`);
      }
      await refreshDevices();
    } catch (err) {
      pushLog('ERR', `Open/Close error: ${String(err)}`);
    }
  };

  const claimInterface = async (ifaceNum: number) => {
    if (!selected) return;
    try {
      if (!selected.opened) await selected.open();
      await selected.claimInterface(ifaceNum);
      setClaimedIface(ifaceNum);
      pushLog('INFO', `Claimed Interface #${ifaceNum}`);
      await refreshDevices();
    } catch (err) {
      pushLog('ERR', `Claim Interface #${ifaceNum} failed (kernel driver may hold it): ${String(err)}`);
    }
  };

  const sendTransferOut = async () => {
    if (!selected || !selected.opened) {
      pushLog('ERR', 'Open device and claim an interface first.');
      return;
    }
    try {
      const data = parseHexString(hexPayload);
      const res = await selected.transferOut(endpointNum, data as unknown as BufferSource);
      pushLog('TX', `EP ${endpointNum} -> [${res.bytesWritten}B] ${bytesToHex(data)} (${res.status})`);
    } catch (err) {
      pushLog('ERR', `transferOut failed: ${String(err)}`);
    }
  };

  const readTransferIn = async () => {
    if (!selected || !selected.opened) {
      pushLog('ERR', 'Open device and claim an interface first.');
      return;
    }
    try {
      const res = await selected.transferIn(endpointNum, readLen);
      if (res.data) {
        const bytes = new Uint8Array(res.data.buffer, res.data.byteOffset, res.data.byteLength);
        pushLog('RX', `EP ${endpointNum} <- [${bytes.length}B] ${bytesToHex(bytes)} | "${bytesToAscii(bytes)}"`);
      } else {
        pushLog('RX', `EP ${endpointNum} <- Empty (${res.status})`);
      }
    } catch (err) {
      pushLog('ERR', `transferIn failed: ${String(err)}`);
    }
  };

  if (!usbApi) {
    return (
      <div className="glass-panel rounded-2xl p-6 text-amber-300">
        <div className="flex items-center gap-3">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <div>
            <h3 className="font-semibold">WebUSB API is not supported in this browser</h3>
            <p className="mt-1 text-xs text-slate-400">
              Use a Chromium-based browser (Chrome, Brave, Edge, Opera) over HTTPS or localhost.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Usb className="h-5 w-5 text-cyan-400" /> WebUSB Inspector & Raw Endpoint Console
          </h2>
          <p className="text-xs text-slate-400">
            Pair USB devices, inspect descriptors/interfaces/endpoints, and send raw bulk/interrupt transfers.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={refreshDevices}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/40"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button
            onClick={requestNewDevice}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/40 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30"
          >
            <Plus className="h-4 w-4" /> Pair USB Device
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Paired Devices List */}
        <div className="glass-panel rounded-2xl p-4 lg:col-span-4 space-y-2.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Authorized Devices ({devices.length})
          </div>
          {devices.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
              No WebUSB devices paired yet. Click &ldquo;Pair USB Device&rdquo; to grant browser access.
            </div>
          ) : (
            devices.map((d, idx) => {
              const vendor = lookupVendor(d.vendorId);
              const isSel = idx === selectedIdx;
              return (
                <button
                  key={`${d.vendorId}-${d.productId}-${idx}`}
                  onClick={() => setSelectedIdx(idx)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    isSel
                      ? 'border-cyan-400/50 bg-cyan-500/10'
                      : 'border-slate-800/80 bg-slate-900/40 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white truncate">
                      {d.productName || vendor.name}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                        d.opened
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {d.opened ? 'OPEN' : 'IDLE'}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-400">
                    {formatHex(d.vendorId)}:{formatHex(d.productId)} · {vendor.category}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Selected Device Details & Transfer Console */}
        <div className="space-y-4 lg:col-span-8">
          {selected ? (
            <>
              <div className="glass-panel rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-white">
                      {selected.productName || 'Unnamed USB Device'}
                    </h3>
                    <p className="font-mono text-xs text-slate-400">
                      {selected.manufacturerName || lookupVendor(selected.vendorId).name} · VID{' '}
                      {formatHex(selected.vendorId)} · PID {formatHex(selected.productId)} ·{' '}
                      {lookupUsbClass(selected.deviceClass)}
                    </p>
                  </div>
                  <button
                    onClick={toggleOpen}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold border ${
                      selected.opened
                        ? 'border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                        : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                    }`}
                  >
                    {selected.opened ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5" />}
                    {selected.opened ? 'Close Device' : 'Open Device'}
                  </button>
                </div>

                {/* Interfaces & Endpoints */}
                <div className="space-y-2">
                  <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                    Interfaces & Endpoints
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {(selected.configuration?.interfaces ??
                      selected.configurations[0]?.interfaces ??
                      []
                    ).map((iface) => (
                      <div
                        key={iface.interfaceNumber}
                        className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-semibold text-cyan-300">
                            Interface #{iface.interfaceNumber}
                          </span>
                          <button
                            onClick={() => claimInterface(iface.interfaceNumber)}
                            className={`rounded-lg px-2 py-1 font-mono text-[10px] ${
                              claimedIface === iface.interfaceNumber || iface.claimed
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-slate-800 text-slate-300 hover:bg-cyan-500/20 hover:text-cyan-200'
                            }`}
                          >
                            {claimedIface === iface.interfaceNumber || iface.claimed ? 'CLAIMED' : 'Claim'}
                          </button>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400">
                          {lookupUsbClass(iface.alternate.interfaceClass)}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {iface.alternate.endpoints.map((ep, ei) => (
                            <button
                              key={ei}
                              onClick={() => setEndpointNum(ep.endpointNumber)}
                              className="rounded bg-slate-900 border border-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300 hover:border-cyan-500/50"
                            >
                              EP{ep.endpointNumber} {ep.direction.toUpperCase()} ({ep.type}, {ep.packetSize}B)
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Raw Transfer Controls */}
                <div className="grid grid-cols-1 gap-3 border-t border-slate-800/80 pt-4 sm:grid-cols-12">
                  <div className="sm:col-span-2">
                    <label className="block font-mono text-[10px] text-slate-400">ENDPOINT #</label>
                    <input
                      type="number"
                      min={1}
                      max={15}
                      value={endpointNum}
                      onChange={(e) => setEndpointNum(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-white"
                    />
                  </div>
                  <div className="sm:col-span-6">
                    <label className="block font-mono text-[10px] text-slate-400">HEX PAYLOAD (OUT)</label>
                    <input
                      type="text"
                      value={hexPayload}
                      onChange={(e) => setHexPayload(e.target.value)}
                      placeholder="00 01 FF A0"
                      className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-white"
                    />
                  </div>
                  <div className="sm:col-span-4 flex items-end gap-2">
                    <button
                      onClick={sendTransferOut}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-cyan-500/20 border border-cyan-500/40 px-3 py-1.5 font-mono text-xs text-cyan-200 hover:bg-cyan-500/30"
                    >
                      <Send className="h-3.5 w-3.5" /> TX
                    </button>
                    <button
                      onClick={readTransferIn}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-500/20 border border-emerald-500/40 px-3 py-1.5 font-mono text-xs text-emerald-200 hover:bg-emerald-500/30"
                    >
                      <Download className="h-3.5 w-3.5" /> RX ({readLen}B)
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="glass-panel rounded-2xl p-8 text-center text-xs text-slate-400">
              Select or pair a USB device to inspect descriptors and run raw endpoint transfers.
            </div>
          )}

          {/* Live Packet Log */}
          <div className="glass-panel rounded-2xl p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                USB Transfer & Event Log
              </span>
              <button
                onClick={() => setLogs([])}
                className="font-mono text-[10px] text-slate-500 hover:text-slate-300"
              >
                Clear
              </button>
            </div>
            <div className="h-44 overflow-y-auto rounded-xl bg-slate-950/80 p-3 font-mono text-[11px] space-y-1">
              {logs.length === 0 ? (
                <div className="text-slate-600">Waiting for USB activity...</div>
              ) : (
                logs.map((l, i) => (
                  <div key={i} className="flex gap-2">
                    <span className="text-slate-600 shrink-0">{l.ts}</span>
                    <span
                      className={`shrink-0 font-bold ${
                        l.dir === 'TX'
                          ? 'text-cyan-400'
                          : l.dir === 'RX'
                            ? 'text-emerald-400'
                            : l.dir === 'ERR'
                              ? 'text-rose-400'
                              : 'text-slate-400'
                      }`}
                    >
                      [{l.dir}]
                    </span>
                    <span className="text-slate-200 break-all">{l.text}</span>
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
