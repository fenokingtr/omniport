import React, { useState } from 'react';
import { Bluetooth, Search, Unplug, Battery, RefreshCw, AlertTriangle } from 'lucide-react';
import type {
  BluetoothDeviceLike,
  BluetoothRemoteGATTCharacteristicLike,
  TopologyNode,
} from '../types/hardware';
import { BLE_SERVICES, bytesToAscii, bytesToHex } from '../data/usbDatabase';

interface WebBluetoothPanelProps {
  onNodesChange: (nodes: TopologyNode[]) => void;
}

interface DiscoveredService {
  uuid: string;
  label: string;
  characteristics: {
    uuid: string;
    ref: BluetoothRemoteGATTCharacteristicLike;
    valueText?: string;
    props: string[];
  }[];
}

export const WebBluetoothPanel: React.FC<WebBluetoothPanelProps> = ({ onNodesChange }) => {
  const btApi = (navigator as unknown as {
    bluetooth?: {
      requestDevice(opts: {
        acceptAllDevices: boolean;
        optionalServices: string[];
      }): Promise<BluetoothDeviceLike>;
    };
  }).bluetooth;

  const [device, setDevice] = useState<BluetoothDeviceLike | null>(null);
  const [services, setServices] = useState<DiscoveredService[]>([]);
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [status, setStatus] = useState<string>('Idle');
  const [loading, setLoading] = useState(false);

  const scanAndConnect = async () => {
    if (!btApi) return;
    setLoading(true);
    setStatus('Scanning nearby BLE peripherals...');
    try {
      const dev = await btApi.requestDevice({
        acceptAllDevices: true,
        optionalServices: [
          'battery_service',
          'device_information',
          'generic_access',
          'heart_rate',
          'environmental_sensing',
          '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
        ],
      });

      setDevice(dev);
      setStatus(`Connecting GATT to ${dev.name || dev.id}...`);

      if (!dev.gatt) {
        setStatus('Device has no GATT server.');
        setLoading(false);
        return;
      }

      const server = await dev.gatt.connect();
      onNodesChange([
        {
          id: `ble-${dev.id}`,
          name: dev.name || 'BLE Peripheral',
          kind: 'bluetooth',
          detail: 'GATT Connected',
          active: true,
        },
      ]);

      const primaryServices = await server.getPrimaryServices();
      const mapped: DiscoveredService[] = [];

      for (const svc of primaryServices) {
        const chars = await svc.getCharacteristics();
        const charList = [];
        for (const ch of chars) {
          const props: string[] = [];
          if (ch.properties.read) props.push('READ');
          if (ch.properties.write || ch.properties.writeWithoutResponse) props.push('WRITE');
          if (ch.properties.notify) props.push('NOTIFY');

          let valueText: string | undefined;
          if (ch.properties.read) {
            try {
              const dv = await ch.readValue();
              const bytes = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
              if (ch.uuid.includes('2a19') && bytes.length > 0) {
                setBatteryLevel(bytes[0]);
                valueText = `${bytes[0]}%`;
              } else {
                valueText = `${bytesToHex(bytes)} ("${bytesToAscii(bytes)}")`;
              }
            } catch {
              valueText = 'Read restricted';
            }
          }
          charList.push({ uuid: ch.uuid, ref: ch, valueText, props });
        }
        mapped.push({
          uuid: svc.uuid,
          label: BLE_SERVICES[svc.uuid.toLowerCase()] || svc.uuid,
          characteristics: charList,
        });
      }

      setServices(mapped);
      setStatus(`Connected to ${dev.name || 'BLE Device'} · ${mapped.length} GATT service(s)`);
    } catch (err) {
      setStatus(`Scan/Connect error: ${String(err)}`);
    } finally {
      setLoading(false);
    }
  };

  const disconnect = () => {
    if (device?.gatt?.connected) {
      device.gatt.disconnect();
    }
    setDevice(null);
    setServices([]);
    setBatteryLevel(null);
    setStatus('Disconnected');
    onNodesChange([]);
  };

  const readChar = async (svcIdx: number, charIdx: number) => {
    const target = services[svcIdx]?.characteristics[charIdx];
    if (!target) return;
    try {
      const dv = await target.ref.readValue();
      const bytes = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
      const val = `${bytesToHex(bytes)} ("${bytesToAscii(bytes)}")`;
      setServices((prev) =>
        prev.map((s, si) =>
          si !== svcIdx
            ? s
            : {
                ...s,
                characteristics: s.characteristics.map((c, ci) =>
                  ci !== charIdx ? c : { ...c, valueText: val },
                ),
              },
        ),
      );
    } catch (err) {
      setStatus(`Read error: ${String(err)}`);
    }
  };

  if (!btApi) {
    return (
      <div className="glass-panel rounded-2xl p-6 text-amber-300 flex items-center gap-3">
        <AlertTriangle className="h-5 w-5 shrink-0" />
        <div>
          <h3 className="font-semibold">WebBluetooth API is not supported in this browser</h3>
          <p className="mt-1 text-xs text-slate-400">
            Enable Web Bluetooth in Chrome/Brave/Edge (on Linux: chrome://flags/#enable-experimental-web-platform-features).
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
            <Bluetooth className="h-5 w-5 text-blue-400" /> WebBluetooth GATT Explorer
          </h2>
          <p className="text-xs text-slate-400">
            Discover BLE sensors, smartwatches, ESP32 nodes, headphones, and inspect live GATT services & battery.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {device && (
            <button
              onClick={disconnect}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/20 border border-rose-400/40 px-3.5 py-2 text-xs font-semibold text-rose-200"
            >
              <Unplug className="h-4 w-4" /> Disconnect
            </button>
          )}
          <button
            onClick={scanAndConnect}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-500/20 border border-blue-400/40 px-4 py-2 text-xs font-semibold text-blue-200 hover:bg-blue-500/30 disabled:opacity-50"
          >
            <Search className="h-4 w-4" /> {loading ? 'Scanning...' : 'Scan BLE Devices'}
          </button>
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="font-mono text-xs text-slate-300">{status}</div>
        {batteryLevel !== null && (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 font-mono text-xs text-emerald-300">
            <Battery className="h-4 w-4" /> Battery: {batteryLevel}%
          </div>
        )}
      </div>

      {services.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {services.map((svc, si) => (
            <div key={svc.uuid} className="glass-panel rounded-2xl p-4 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-blue-300">{svc.label}</h3>
                <p className="font-mono text-[10px] text-slate-500 break-all">{svc.uuid}</p>
              </div>
              <div className="space-y-2">
                {svc.characteristics.map((ch, ci) => (
                  <div
                    key={ch.uuid}
                    className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-slate-300 truncate">{ch.uuid}</span>
                      <div className="flex items-center gap-1">
                        {ch.props.map((p) => (
                          <span
                            key={p}
                            className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] text-cyan-300"
                          >
                            {p}
                          </span>
                        ))}
                        {ch.ref.properties.read && (
                          <button
                            onClick={() => readChar(si, ci)}
                            className="rounded bg-blue-500/20 p-1 text-blue-300 hover:bg-blue-500/30"
                            title="Re-read characteristic"
                          >
                            <RefreshCw className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    {ch.valueText && (
                      <div className="font-mono text-[11px] text-emerald-300 break-all">
                        {ch.valueText}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
