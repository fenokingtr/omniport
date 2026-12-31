# OmniPort // Universal Web Hardware Cockpit

**Zero-install, 100% client-side browser hardware laboratory & 3D WebGL device cockpit.**  
Built to deploy straight to **GitHub Pages**, **Cloudflare Pages**, or **Vercel** with no backend or local daemon required.

## Capabilities

| Module | Browser API | What You Can Do |
| :--- | :--- | :--- |
| **3D Hardware Topology** | `WebGL 2.0` + `Three.js` | Real-time interactive 3D bus map visualizing all paired USB, HID, Serial, BLE, Gamepad, MIDI & Media nodes |
| **GPU & Shader Lab** | `WebGL 2.0` / `WebGPU` | Inspect unmasked GPU renderer, texture/buffer limits, WebGPU adapter, and run a live GLSL fragment shader stress benchmark |
| **WebUSB Inspector** | `navigator.usb` | Auto-identify VID/PID vendors, inspect interfaces/endpoints, claim interfaces, and send/receive raw Bulk/Interrupt Hex packets |
| **WebHID Controller** | `navigator.hid` | Stream live HID input reports (keyboards, mice, RGB controllers, tablets) and send Output/Feature reports |
| **WebSerial IoT Terminal** | `navigator.serial` | Full UART terminal (9600–921600 baud), ASCII/HEX view, DTR/RTS pin toggles, and one-click MCU Reset pulse (ESP32/Arduino/STM32) |
| **WebBluetooth GATT** | `navigator.bluetooth` | Scan BLE peripherals, read battery percentage, and inspect all GATT Services & Characteristics |
| **Gamepad & Haptics** | `navigator.getGamepads()` | Live analog stick XY drift tester, analog trigger pressure matrix, and dual-rumble vibration actuator tuning |
| **WebMIDI Studio** | `navigator.requestMIDIAccess()` | Monitor MIDI keyboards/pads in real time and trigger test MIDI notes to connected synth outputs |
| **Media & Audio FFT** | `WebRTC` + `Web Audio API` | Live camera feed diagnostics, real-time microphone FFT frequency spectrum analyzer, and Left/Right stereo speaker tone tester |

## Browser Requirements

Modern hardware Web APIs (**WebUSB, WebHID, WebSerial, WebBluetooth**) require:
- A Chromium-based browser (**Chrome, Edge, Brave, Opera**)
- A **Secure Context** (`https://` — automatically provided by GitHub Pages — or `http://localhost`)

## Local Development

```bash
npm install
npm run dev
```

## Production Build & GitHub Pages Deploy

This repository includes `.github/workflows/deploy.yml` configured for automatic deployment on push to `main`:

1. Push this folder to a new GitHub repository (`main` branch).
2. Open **Settings → Pages → Source** and select **GitHub Actions**.
3. Your live HTTPS cockpit will be published automatically at `https://<username>.github.io/<repo>/`.

## License

MIT
