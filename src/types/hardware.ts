export type ModuleTab =
  | 'overview'
  | 'usb'
  | 'hid'
  | 'serial'
  | 'bluetooth'
  | 'gamepad'
  | 'midi'
  | 'media'
  | 'gpu';

export type TopologyDeviceKind =
  | 'usb'
  | 'hid'
  | 'serial'
  | 'bluetooth'
  | 'gamepad'
  | 'midi'
  | 'media';

export interface TopologyNode {
  id: string;
  name: string;
  kind: TopologyDeviceKind;
  detail: string;
  active: boolean;
  lastPulse?: number;
}

export interface ApiCapability {
  id: string;
  name: string;
  supported: boolean;
  secureContextRequired: boolean;
  note: string;
}

// Browser experimental Web API type augmentations
export interface USBEndpointLike {
  endpointNumber: number;
  direction: 'in' | 'out';
  type: 'bulk' | 'interrupt' | 'isochronous';
  packetSize: number;
}

export interface USBAlternateInterfaceLike {
  alternateSetting: number;
  interfaceClass: number;
  interfaceSubclass: number;
  interfaceProtocol: number;
  interfaceName?: string;
  endpoints: USBEndpointLike[];
}

export interface USBInterfaceLike {
  interfaceNumber: number;
  alternate: USBAlternateInterfaceLike;
  alternates: USBAlternateInterfaceLike[];
  claimed: boolean;
}

export interface USBConfigurationLike {
  configurationValue: number;
  configurationName?: string;
  interfaces: USBInterfaceLike[];
}

export interface USBDeviceLike {
  vendorId: number;
  productId: number;
  manufacturerName?: string;
  productName?: string;
  serialNumber?: string;
  deviceClass: number;
  deviceSubclass: number;
  deviceProtocol: number;
  usbVersionMajor: number;
  usbVersionMinor: number;
  opened: boolean;
  configuration?: USBConfigurationLike;
  configurations: USBConfigurationLike[];
  open(): Promise<void>;
  close(): Promise<void>;
  selectConfiguration(configurationValue: number): Promise<void>;
  claimInterface(interfaceNumber: number): Promise<void>;
  releaseInterface(interfaceNumber: number): Promise<void>;
  transferIn(
    endpointNumber: number,
    length: number,
  ): Promise<{ data?: DataView; status: string }>;
  transferOut(
    endpointNumber: number,
    data: BufferSource,
  ): Promise<{ bytesWritten: number; status: string }>;
}

export interface HIDCollectionLike {
  usagePage: number;
  usage: number;
  type: number;
  inputReports?: { reportId: number }[];
  outputReports?: { reportId: number }[];
  featureReports?: { reportId: number }[];
}

export interface HIDDeviceLike extends EventTarget {
  vendorId: number;
  productId: number;
  productName: string;
  opened: boolean;
  collections: HIDCollectionLike[];
  open(): Promise<void>;
  close(): Promise<void>;
  sendReport(reportId: number, data: BufferSource): Promise<void>;
  sendFeatureReport(reportId: number, data: BufferSource): Promise<void>;
}

export interface SerialPortLike {
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
  getInfo(): { usbVendorId?: number; usbProductId?: number };
  open(options: {
    baudRate: number;
    dataBits?: 7 | 8;
    stopBits?: 1 | 2;
    parity?: 'none' | 'even' | 'odd';
    flowControl?: 'none' | 'hardware';
  }): Promise<void>;
  close(): Promise<void>;
  setSignals(signals: {
    dataTerminalReady?: boolean;
    requestToSend?: boolean;
    break?: boolean;
  }): Promise<void>;
  getSignals(): Promise<{
    clearToSend: boolean;
    dataCarrierDetect: boolean;
    dataSetReady: boolean;
    ringIndicator: boolean;
  }>;
}

export interface BluetoothRemoteGATTCharacteristicLike extends EventTarget {
  uuid: string;
  properties: {
    broadcast: boolean;
    read: boolean;
    writeWithoutResponse: boolean;
    write: boolean;
    notify: boolean;
    indicate: boolean;
  };
  value?: DataView;
  readValue(): Promise<DataView>;
  writeValue(value: BufferSource): Promise<void>;
  startNotifications(): Promise<BluetoothRemoteGATTCharacteristicLike>;
  stopNotifications(): Promise<BluetoothRemoteGATTCharacteristicLike>;
}

export interface BluetoothRemoteGATTServiceLike {
  uuid: string;
  isPrimary: boolean;
  getCharacteristics(): Promise<BluetoothRemoteGATTCharacteristicLike[]>;
}

export interface BluetoothRemoteGATTServerLike {
  connected: boolean;
  connect(): Promise<BluetoothRemoteGATTServerLike>;
  disconnect(): void;
  getPrimaryServices(): Promise<BluetoothRemoteGATTServiceLike[]>;
}

export interface BluetoothDeviceLike extends EventTarget {
  id: string;
  name?: string;
  gatt?: BluetoothRemoteGATTServerLike;
}
