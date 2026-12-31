import React, { useCallback, useRef, useState } from 'react';
import { Terminal, Plug, Unplug, Send, RotateCcw, AlertTriangle, Trash2 } from 'lucide-react';
import type { SerialPortLike, TopologyNode } from '../types/hardware';
import { bytesToHex, formatHex, lookupVendor } from '../data/usbDatabase';

interface WebSerialPanelProps {
  onNodesChange: (nodes: TopologyNode[]) => void;
}

const BAUD_RATES = [9600, 19200, 38400, 57600, 115200, 230400, 460800, 921600];

export const WebSerialPanel: React.FC<WebSerialPanelProps> = ({ onNodesChange }) => {
  const serialApi = (navigator as unknown as {
    serial?: {
      requestPort(): Promise<SerialPortLike>;
      getPorts(): Promise<SerialPortLike[]>;
    };
  }).serial;

  const [port, setPort] = useState<SerialPortLike | null>(null);
  const [connected, setConnected] = useState(false);
  const [baudRate, setBaudRate] = useState(115200);
  const [hexView, setHexView] = useState(false);
  const [lineEnding, setLineEnding] = useState<'crlf' | 'lf' | 'none'>('crlf');
  const [command, setCommand] = useState('');
  const [dtr, setDtr] = useState(false);
  const [rts, setRts] = useState(false);
  const [terminalLines, setTerminalLines] = useState<string[]>([]);

  const readerRef = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null);
  const keepReadingRef = useRef(false);

  const appendLine = useCallback((line: string) => {
    setTerminalLines((prev) => [...prev.slice(-240), line]);
  }, []);

  const connectPort = async () => {
    if (!serialApi) return;
    try {
      const selectedPort = await serialApi.requestPort();
      await selectedPort.open({ baudRate });
      const info = selectedPort.getInfo();
      const vendor = lookupVendor(info.usbVendorId);

      setPort(selectedPort);
      setConnected(true);
      keepReadingRef.current = true;

      onNodesChange([
        {
          id: `serial-${info.usbVendorId ?? 'uart'}-${info.usbProductId ?? 0}`,
          name: `${vendor.name} (${baudRate} bps)`,
          kind: 'serial',
          detail: info.usbVendorId
            ? `${formatHex(info.usbVendorId)}:${formatHex(info.usbProductId ?? 0)}`
            : 'UART / COM',
          active: true,
        },
      ]);

      appendLine(`[INFO] Connected @ ${baudRate} baud · ${vendor.name}`);

      const decoder = new TextDecoder();
      while (selectedPort.readable && keepReadingRef.current) {
        const reader = selectedPort.readable.getReader();
        readerRef.current = reader;
        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            if (value) {
              const formatted = hexView ? bytesToHex(value) : decoder.decode(value, { stream: true });
              appendLine(formatted);
            }
          }
        } catch (err) {
          appendLine(`[ERR] Read loop: ${String(err)}`);
        } finally {
          reader.releaseLock();
          readerRef.current = null;
        }
      }
    } catch (err) {
      appendLine(`[ERR] Connection failed: ${String(err)}`);
    }
  };

  const disconnectPort = async () => {
    keepReadingRef.current = false;
    try {
      if (readerRef.current) {
        await readerRef.current.cancel();
      }
      if (port) {
        await port.close();
      }
    } catch {
      // Ignore close race errors
    } finally {
      setConnected(false);
      setPort(null);
      onNodesChange([]);
      appendLine('[INFO] Disconnected');
    }
  };

  const sendCommand = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!port || !port.writable || !command.trim()) return;
    try {
      const suffix = lineEnding === 'crlf' ? '\r\n' : lineEnding === 'lf' ? '\n' : '';
      const writer = port.writable.getWriter();
      await writer.write(new TextEncoder().encode(command + suffix));
      writer.releaseLock();
      appendLine(`> ${command}`);
      setCommand('');
    } catch (err) {
      appendLine(`[ERR] Write failed: ${String(err)}`);
    }
  };

  const toggleSignal = async (kind: 'dtr' | 'rts') => {
    if (!port || !connected) return;
    const nextDtr = kind === 'dtr' ? !dtr : dtr;
    const nextRts = kind === 'rts' ? !rts : rts;
    try {
      await port.setSignals({ dataTerminalReady: nextDtr, requestToSend: nextRts });
      setDtr(nextDtr);
      setRts(nextRts);
      appendLine(`[PIN] DTR=${nextDtr ? 1 : 0} RTS=${nextRts ? 1 : 0}`);
    } catch (err) {
      appendLine(`[ERR] setSignals: ${String(err)}`);
    }
  };

  const pulseReset = async () => {
    if (!port || !connected) return;
    try {
      await port.setSignals({ dataTerminalReady: false, requestToSend: true });
      await new Promise((r) => setTimeout(r, 120));
      await port.setSignals({ dataTerminalReady: false, requestToSend: false });
      appendLine('[PIN] Hardware Reset Pulse (RTS Toggle) sent — ESP32/Arduino rebooted');
    } catch (err) {
      appendLine(`[ERR] Reset pulse failed: ${String(err)}`);
    }
  };

  if (!serialApi) {
    return (
      <div className="glass-panel rounded-2xl p-6 text-amber-300 flex items-center gap-3">
        <AlertTriangle className="h-5 w-5 shrink-0" />
        <div>
          <h3 className="font-semibold">WebSerial API is not supported in this browser</h3>
          <p className="mt-1 text-xs text-slate-400">
            Use Chrome, Edge, or Brave to communicate with ESP32, Arduino, STM32, Raspberry Pi Pico, and UART adapters.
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
            <Terminal className="h-5 w-5 text-amber-400" /> WebSerial IoT Terminal & Pin Control
          </h2>
          <p className="text-xs text-slate-400">
            Connect to ESP32, Arduino, STM32, FTDI, CH340, CP210x over USB-Serial with DTR/RTS hardware reset.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={baudRate}
            disabled={connected}
            onChange={(e) => setBaudRate(Number(e.target.value))}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white disabled:opacity-50"
          >
            {BAUD_RATES.map((b) => (
              <option key={b} value={b}>
                {b} baud
              </option>
            ))}
          </select>

          {!connected ? (
            <button
              onClick={connectPort}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 px-4 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/30"
            >
              <Plug className="h-4 w-4" /> Connect Serial Port
            </button>
          ) : (
            <button
              onClick={disconnectPort}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/20 border border-rose-400/40 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/30"
            >
              <Unplug className="h-4 w-4" /> Disconnect
            </button>
          )}
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => toggleSignal('dtr')}
              disabled={!connected}
              className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] disabled:opacity-40 ${
                dtr
                  ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              DTR: {dtr ? 'HIGH' : 'LOW'}
            </button>
            <button
              onClick={() => toggleSignal('rts')}
              disabled={!connected}
              className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] disabled:opacity-40 ${
                rts
                  ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              RTS: {rts ? 'HIGH' : 'LOW'}
            </button>
            <button
              onClick={pulseReset}
              disabled={!connected}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-[11px] text-slate-200 hover:border-amber-400/50 disabled:opacity-40"
            >
              <RotateCcw className="h-3 w-3" /> Reset MCU
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setHexView((h) => !h)}
              className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] ${
                hexView
                  ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              {hexView ? 'HEX Mode' : 'ASCII Mode'}
            </button>
            <button
              onClick={() => setTerminalLines([])}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-800 px-2.5 py-1 font-mono text-[11px] text-slate-400 hover:text-white"
            >
              <Trash2 className="h-3 w-3" /> Clear
            </button>
          </div>
        </div>

        <pre className="h-72 overflow-y-auto rounded-xl bg-slate-950/90 p-4 font-mono text-xs text-emerald-300/90 whitespace-pre-wrap break-words">
          {terminalLines.length === 0
            ? '// Ready. Select baud rate and click "Connect Serial Port" to stream UART output...'
            : terminalLines.join('\n')}
        </pre>

        <form onSubmit={sendCommand} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="Type AT command or serial payload (e.g. AT+GMR, help, status)..."
            disabled={!connected}
            className="flex-1 min-w-[200px] rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 font-mono text-xs text-white placeholder:text-slate-600 disabled:opacity-40"
          />
          <select
            value={lineEnding}
            onChange={(e) => setLineEnding(e.target.value as 'crlf' | 'lf' | 'none')}
            className="rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-2 font-mono text-xs text-slate-300"
          >
            <option value="crlf">\r\n (CRLF)</option>
            <option value="lf">\n (LF)</option>
            <option value="none">No EOL</option>
          </select>
          <button
            type="submit"
            disabled={!connected}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 px-4 py-2 font-mono text-xs font-semibold text-amber-200 hover:bg-amber-500/30 disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" /> Send
          </button>
        </form>
      </div>
    </div>
  );
};
