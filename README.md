# Zepp Sleep

Sleep Probe checks which sleep stages the Amazfit Balance 2 XT can report during sleep and how those readings change by morning.

The XT saved four of five scheduled samples in the first screen-off test. The partial test reached Windows through the Zepp phone app. The watch keeps two short tests, a Sleep Mode check and one overnight window in separate slots.

## Zepp Sleep planner

Run `npm.cmd run demo:wake` after installing dependencies. Open `private/Zepp-Sleep.html` to try the crown controls, side widget and shortcut card. The [design and watch guide](wake/README.md) covers the separate XT build. This preview stores a local plan and cannot sound an alarm.

## Install Sleep Probe

Use Node 22+ and npm 9+ on Windows. Run these commands in PowerShell from this folder.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd run preview
```

Preview pairs Sleep Probe with this PC and starts Zeus locally. Sign in if prompted. Use the same trusted Wi-Fi on your phone and computer. If needed, set `PROBE_HOST` to your PC's Wi-Fi IPv4 address before preview.

In Zepp tap the logo seven times under Profile > Settings > About. Open Device > Balance 2 XT > General > Developer Mode. Under Mini Program tap + and Scan. Check for Sleep Probe. Close Zeus with Ctrl+C after installation.

Keep the preview package and QR private. The phone component contains a local pairing key. Each preview replaces the prior pairing. A regular build disables the PC link. The manifest uses a development ID.

## Five-minute test

1. While awake, allow sleep, heart rate and background access. Choose **Start with refresh**. Cancel if Zepp asks to replace a service you need.
2. When Recording appears, return to the watch face. Let the screen sleep. Wait six minutes without reopening the app.
3. Open **Details > Minute slots**. A dash marks a missing file. Calls lists callbacks that reached the sampler. I/O counts failed write attempts including retries. End diagnostics shows the last saved service marker. Screen-on writes wait in memory. A missing end report leaves the cause of a gap uncertain.
4. For a second test, use **Saved tests** and choose a free slot. **Start passive** reads without manual refresh requests. **Details > Delete test** removes a local session after confirmation.

## Sleep Mode and overnight recording

1. In **Saved tests > Night tests**, choose **5 min check**. Enable the watch's Sleep Mode manually and choose **Start with refresh**. If the mode blocks launch, switch it on immediately after starting. Leave the screen off for six minutes. Check for five saved slots and **End report saved**. Send the result even if incomplete. On 0.4.1, Sleep Mode on counts minutes with the system setting enabled among those with a known setting.
2. At bedtime, open **Night tests > Set overnight**. Set the end in 24-hour local watch time with the hour and five-minute buttons. Tap **Next**. Select 30, 60, 90 (default) or 120 minutes. Check the displayed window. Allow the whole window before the chosen end, up to 16 hours ahead.
3. Choose **Choose mode > Arm with refresh** for the first experiment. **Arm passive** omits requests and follow-ups. Verify **Armed**, return to the watch face, and let the display sleep. Keep the normal watch alarm enabled. The app sends no wake-up request. The PC and phone are only needed for transfer.
4. In the morning, wait a minute past the deadline and reopen the test. A saved deadline report and complete sample coverage are separate checks. **Details > Minute slots > End diagnostics** shows the last evidence on disk. Keep partial tests until a PC receipt arrives.

The service waits until the chosen window. It reads 30 seconds into each minute and targets the preceding complete minute. In refresh mode it reads again immediately and about five seconds later. The app keeps raw histories and references identical ones. The PC resolves those references on receipt. Firmware battery restrictions, service termination or a reboot may leave gaps. Check the end time again if you change time zones.

## Send a test to Windows

Double-click **Receive.cmd** or run `npm.cmd run receive`. Keep Zepp open on the paired phone and both devices on the same Wi-Fi. Open the saved test, tap **Send to PC** and wait for **Saved on PC**. The receiver closes after one test or 15 minutes. It saves identical uploads once.

The phone encrypts the selected session before sending it over the LAN. Windows stores the JSON under `%LOCALAPPDATA%\zepp-sleep\inbox` outside the checkout. Run `npm.cmd run summary` to see counts from the latest file. Delete unwanted JSON in that folder. Watch deletion is separate. Keep health data, keys and preview packages private.

[Development notes](docs/notes.md) | [MIT license](LICENSE)
