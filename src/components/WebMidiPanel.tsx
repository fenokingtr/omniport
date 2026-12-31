import React, { useCallback, useEffect, useState } from 'react';
import { Music, Radio, AlertTriangle } from 'lucide-react';
import type { TopologyNode } from '../types/hardware';

interface WebMidiPanelProps {
  onNodesChange: (nodes: TopologyNode[]) => void;
}

interface MidiEventLog {
  ts: string;
  port: string;
  type: string;
  channel: number;
  data1: number;
  data2: number;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
function noteName(n: number): string {
  return `${NOTE_NAMES[n % 12]}${Math.floor(n / 12) - 1}`;
}

export const WebMidiPanel: React.FC<WebMidiPanelProps> = ({ onNodesChange }) => {
  const supported = 'requestMIDIAccess' in navigator;
  const [inputs, setInputs] = useState<string[]>([]);
  const [outputs, setOutputs] = useState<MIDIOutput[]>([]);
  const [activeNotes, setActiveNotes] = useState<Set<number>>(new Set());
  const [events, setEvents] = useState<MidiEventLog[]>([]);
  const [error, setError] = useState<string | null>(null);

  const connectMidi = useCallback(async () => {
    if (!supported) return;
    try {
      const access = await navigator.requestMIDIAccess();

      const syncPorts = () => {
        const inList: string[] = [];
        const outList: MIDIOutput[] = [];
        const nodes: TopologyNode[] = [];

        access.inputs.forEach((input) => {
          const name = input.name || 'MIDI Input';
          inList.push(name);
          nodes.push({
            id: `midi-in-${input.id}`,
            name,
            kind: 'midi',
            detail: `MIDI IN · ${input.manufacturer || 'Generic'}`,
            active: input.state === 'connected',
          });

          input.onmidimessage = (msg) => {
            if (!msg.data || msg.data.length < 2) return;
            const status = msg.data[0];
            const cmd = status & 0xf0;
            const channel = (status & 0x0f) + 1;
            const d1 = msg.data[1];
            const d2 = msg.data[2] ?? 0;

            let type = `0x${status.toString(16).toUpperCase()}`;
            if (cmd === 0x90 && d2 > 0) {
              type = `NOTE ON (${noteName(d1)})`;
              setActiveNotes((prev) => new Set(prev).add(d1));
            } else if (cmd === 0x80 || (cmd === 0x90 && d2 === 0)) {
              type = `NOTE OFF (${noteName(d1)})`;
              setActiveNotes((prev) => {
                const next = new Set(prev);
                next.delete(d1);
                return next;
              });
            } else if (cmd === 0xb0) {
              type = `CC #${d1}`;
            } else if (cmd === 0xe0) {
              type = 'PITCH BEND';
            }

            const ts = new Date().toLocaleTimeString('tr-TR', { hour12: false });
            setEvents((prev) =>
              [{ ts, port: name, type, channel, data1: d1, data2: d2 }, ...prev].slice(0, 60),
            );
          };
        });

        access.outputs.forEach((output) => {
          outList.push(output);
        });

        setInputs(inList);
        setOutputs(outList);
        onNodesChange(nodes);
      };

      syncPorts();
      access.onstatechange = syncPorts;
    } catch (err) {
      setError(String(err));
    }
  }, [supported, onNodesChange]);

  useEffect(() => {
    connectMidi();
  }, [connectMidi]);

  const sendTestNote = (note: number) => {
    outputs.forEach((out) => {
      out.send([0x90, note, 100]);
      setTimeout(() => out.send([0x80, note, 0]), 220);
    });
  };

  if (!supported) {
    return (
      <div className="glass-panel rounded-2xl p-6 text-amber-300 flex items-center gap-3">
        <AlertTriangle className="h-5 w-5 shrink-0" />
        <div>
          <h3 className="font-semibold">WebMIDI API is not supported in this browser</h3>
          <p className="mt-1 text-xs text-slate-400">
            Open in Chrome, Edge, Opera, or Firefox (with permission) to monitor MIDI keyboards, pads, and synthesizers.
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
            <Music className="h-5 w-5 text-pink-400" /> WebMIDI Live Monitor & Pad Trigger
          </h2>
          <p className="text-xs text-slate-400">
            Automatically detects connected USB/Bluetooth MIDI keyboards, drum pads, and synth outputs.
          </p>
        </div>
        <button
          onClick={connectMidi}
          className="inline-flex items-center gap-1.5 rounded-xl bg-pink-500/20 border border-pink-400/40 px-4 py-2 text-xs font-semibold text-pink-200 hover:bg-pink-500/30"
        >
          <Radio className="h-4 w-4" /> Rescan MIDI Bus
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="glass-panel rounded-2xl p-4 space-y-2">
          <div className="font-mono text-[11px] uppercase text-slate-400">
            MIDI Inputs ({inputs.length})
          </div>
          {inputs.length === 0 ? (
            <p className="text-xs text-slate-500">No MIDI input devices connected.</p>
          ) : (
            inputs.map((name, i) => (
              <div key={i} className="rounded-lg bg-slate-950/70 px-3 py-2 font-mono text-xs text-pink-300">
                {name}
              </div>
            ))
          )}
        </div>

        <div className="glass-panel rounded-2xl p-4 space-y-2">
          <div className="font-mono text-[11px] uppercase text-slate-400">
            MIDI Outputs ({outputs.length}) · Test Pads
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {[60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79].map((note) => {
              const isLit = activeNotes.has(note);
              return (
                <button
                  key={note}
                  onClick={() => sendTestNote(note)}
                  className={`rounded-lg border py-2.5 font-mono text-xs transition ${
                    isLit
                      ? 'border-pink-400 bg-pink-500/35 text-white shadow-[0_0_12px_#f472b6]'
                      : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-pink-500/40'
                  }`}
                >
                  {noteName(note)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-4">
        <div className="font-mono text-[11px] uppercase text-slate-400 mb-2">
          Real-Time MIDI Message Stream
        </div>
        <div className="h-52 overflow-y-auto rounded-xl bg-slate-950/85 p-3 font-mono text-xs space-y-1">
          {events.length === 0 ? (
            <div className="text-slate-600">Play a note or turn a knob on a MIDI controller...</div>
          ) : (
            events.map((ev, idx) => (
              <div key={idx} className="flex flex-wrap gap-3 text-[11px]">
                <span className="text-slate-600">{ev.ts}</span>
                <span className="text-pink-400 font-semibold">{ev.type}</span>
                <span className="text-slate-400">CH {ev.channel}</span>
                <span className="text-cyan-300">
                  D1:{ev.data1} D2:{ev.data2}
                </span>
                <span className="text-slate-500 truncate">{ev.port}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
