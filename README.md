# Zepp Sleep

Sleep Probe checks which sleep stages the Amazfit Balance 2 XT can report during sleep and how those readings change by morning.

The XT saved four of five scheduled samples in the first screen-off test. The partial test reached Windows through the Zepp phone app. The current build keeps two five-minute tests and shows which minute slots were saved.

## Install

Use Node 22+ and npm 9+ on Windows. Run these commands in PowerShell from this folder.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd run preview
```

Preview pairs the app with this PC and starts Zeus locally. Sign in if prompted. Use the same trusted Wi-Fi on your phone and computer. If needed, set `PROBE_HOST` to your PC's Wi-Fi IPv4 address before preview.

In Zepp tap the logo seven times under Profile > Settings > About. Open Device > Balance 2 XT > General > Developer Mode. Under Mini Program tap + and Scan. Check for Sleep Probe. Close Zeus with Ctrl+C after installation.

Keep the preview package and QR private. The phone component contains a local pairing key. Each preview replaces the prior pairing. A regular build disables the PC link. The manifest uses a development ID.

## Five-minute test

1. While awake, allow sleep, heart rate and background access. Choose **Start with refresh**. Cancel if Zepp asks to replace a service you need.
2. When Recording appears, return to the watch face. Let the screen sleep. Wait six minutes without reopening the app.
3. Open **Details > Minute slots**. A dash marks a missing file. Calls lists callbacks that reached the sampler. I/O counts failed write attempts including retries. Screen-on writes wait in memory. A missing end report leaves the cause of a gap uncertain.
4. For a second test, use **Saved tests** and choose a free slot. **Start passive** reads without manual refresh requests. **Details > Delete test** removes a local session after confirmation.

## Send a test to Windows

Double-click **Receive.cmd** or run `npm.cmd run receive`. Keep Zepp open on the paired phone and both devices on the same Wi-Fi. Open the saved test, tap **Send to PC** and wait for **Saved on PC**. The receiver closes after one test or 15 minutes. It saves identical uploads once.

The phone encrypts the selected session before sending it over the LAN. Windows stores the JSON under `%LOCALAPPDATA%\zepp-sleep\inbox` outside the checkout. Run `npm.cmd run summary` to see counts from the latest file. Delete unwanted JSON in that folder. Watch deletion is separate. Keep health data, keys and preview packages private.

[Development notes](docs/notes.md) | [MIT license](LICENSE)
