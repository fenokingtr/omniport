// Curated USB Vendor ID, USB Device Class, HID Usage Page & Bluetooth GATT Service lookup tables
// Enables instant human-readable hardware identification with zero backend dependency.

export const USB_VENDORS: Record<number, { name: string; category?: string }> = {
  0x0403: { name: 'FTDI (Future Technology Devices)', category: 'Serial / UART Bridge' },
  0x045e: { name: 'Microsoft Corp.', category: 'Peripherals / Xbox' },
  0x046d: { name: 'Logitech Inc.', category: 'HID / Peripherals' },
  0x0483: { name: 'STMicroelectronics', category: 'MCU / Embedded' },
  0x04d8: { name: 'Microchip Technology', category: 'MCU / Embedded' },
  0x04e8: { name: 'Samsung Electronics', category: 'Mobile / Storage' },
  0x054c: { name: 'Sony Corp.', category: 'Audio / PlayStation' },
  0x057e: { name: 'Nintendo Co., Ltd.', category: 'Gaming Controller' },
  0x05ac: { name: 'Apple Inc.', category: 'Mobile / Peripherals' },
  0x0781: { name: 'SanDisk Corp.', category: 'Mass Storage' },
  0x0951: { name: 'Kingston Technology', category: 'Storage / HyperX' },
  0x0b05: { name: 'ASUSTek Computer', category: 'PC Hardware / ROG' },
  0x0bda: { name: 'Realtek Semiconductor', category: 'Audio / Network' },
  0x0cf3: { name: 'Qualcomm Atheros', category: 'Wireless / Mobile' },
  0x0e8d: { name: 'MediaTek Inc.', category: 'Mobile / BROM / IoT' },
  0x1050: { name: 'Yubico AB', category: 'Security Key / FIDO2' },
  0x10c4: { name: 'Silicon Labs (CP210x)', category: 'USB-UART Bridge' },
  0x1209: { name: 'pid.codes (Open Hardware)', category: 'Open Source Hardware' },
  0x1532: { name: 'Razer USA, Ltd.', category: 'Gaming / RGB HID' },
  0x16c0: { name: 'Van Ooijen Technische (V-USB / Teensy / Digispark)', category: 'DIY / Embedded' },
  0x18d1: { name: 'Google Inc.', category: 'Android / ADB / Pixel' },
  0x1a86: { name: 'QinHeng Electronics (CH340/CH341)', category: 'USB-Serial Bridge' },
  0x1b1c: { name: 'Corsair Memory, Inc.', category: 'Gaming / RGB / Cooling' },
  0x1d6b: { name: 'Linux Foundation', category: 'USB Root Hub' },
  0x2341: { name: 'Arduino SA', category: 'Microcontroller' },
  0x239a: { name: 'Adafruit Industries', category: 'Maker / CircuitPython' },
  0x2717: { name: 'Xiaomi Inc.', category: 'Android / Smart Device' },
  0x28de: { name: 'Valve Software', category: 'Steam Controller / Deck' },
  0x2e8a: { name: 'Raspberry Pi', category: 'RP2040 / Pico' },
  0x303a: { name: 'Espressif Systems (ESP32-S2/S3/C3)', category: 'IoT / Wi-Fi MCU' },
  0x8087: { name: 'Intel Corp.', category: 'Chipset / Wireless' },
};

export const USB_CLASSES: Record<number, string> = {
  0x00: 'Defined at Interface Level',
  0x01: 'Audio',
  0x02: 'Communications & CDC Control',
  0x03: 'Human Interface Device (HID)',
  0x05: 'Physical',
  0x06: 'Still Imaging (PTP/MTP)',
  0x07: 'Printer',
  0x08: 'Mass Storage',
  0x09: 'USB Hub',
  0x0a: 'CDC-Data',
  0x0b: 'Smart Card',
  0x0d: 'Content Security',
  0x0e: 'Video (UVC)',
  0x0f: 'Personal Healthcare',
  0x10: 'Audio/Video Devices',
  0xdc: 'Diagnostic Device',
  0xe0: 'Wireless Controller (Bluetooth)',
  0xef: 'Miscellaneous',
  0xfe: 'Application Specific (DFU / IrDA)',
  0xff: 'Vendor Specific (ADB / Custom)',
};

export const HID_USAGE_PAGES: Record<number, string> = {
  0x01: 'Generic Desktop (Mouse / Keyboard / Gamepad)',
  0x02: 'Simulation Controls',
  0x03: 'VR Controls',
  0x04: 'Sport Controls',
  0x05: 'Game Controls',
  0x06: 'Generic Device Controls',
  0x07: 'Keyboard / Keypad',
  0x08: 'LEDs',
  0x09: 'Button',
  0x0c: 'Consumer (Media Keys)',
  0x0d: 'Digitizer (Pen / Touch)',
  0x0f: 'PID Page (Force Feedback)',
  0x14: 'Alphanumeric Display',
  0x59: 'Lighting & Illumination (RGB)',
  0xf1d0: 'FIDO Alliance (U2F / Passkey)',
};

export const BLE_SERVICES: Record<string, string> = {
  '00001800-0000-1000-8000-00805f9b34fb': 'Generic Access',
  '00001801-0000-1000-8000-00805f9b34fb': 'Generic Attribute',
  '0000180a-0000-1000-8000-00805f9b34fb': 'Device Information',
  '0000180d-0000-1000-8000-00805f9b34fb': 'Heart Rate',
  '0000180f-0000-1000-8000-00805f9b34fb': 'Battery Service',
  '00001812-0000-1000-8000-00805f9b34fb': 'Human Interface Device',
  '0000181a-0000-1000-8000-00805f9b34fb': 'Environmental Sensing',
  '0000181c-0000-1000-8000-00805f9b34fb': 'User Data',
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e': 'Nordic UART Service (NUS)',
};

export function formatHex(value: number, pad = 4): string {
  return '0x' + value.toString(16).toUpperCase().padStart(pad, '0');
}

export function lookupVendor(vendorId?: number): { name: string; category: string } {
  if (vendorId === undefined) return { name: 'Unknown Vendor', category: 'Generic' };
  const found = USB_VENDORS[vendorId];
  if (found) return { name: found.name, category: found.category ?? 'Hardware' };
  return { name: `Vendor ${formatHex(vendorId)}`, category: 'Unlisted VID' };
}

export function lookupUsbClass(classCode: number): string {
  return USB_CLASSES[classCode] ?? `Class ${formatHex(classCode, 2)}`;
}

export function lookupHidUsagePage(page: number): string {
  if (page >= 0xff00) return `Vendor-Defined (${formatHex(page)})`;
  return HID_USAGE_PAGES[page] ?? `Usage Page ${formatHex(page)}`;
}

export function parseHexString(input: string): Uint8Array {
  const cleaned = input.replace(/0x/gi, '').replace(/[^0-9a-fA-F]/g, '');
  if (cleaned.length === 0) return new Uint8Array(0);
  const even = cleaned.length % 2 === 1 ? '0' + cleaned : cleaned;
  const bytes = new Uint8Array(even.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(even.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
    .join(' ');
}

export function bytesToAscii(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.'))
    .join('');
}
