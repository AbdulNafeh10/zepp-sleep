# Zepp Sleep

Sleep Probe checks which sleep stages an Amazfit Balance 2 XT reports during sleep and how those readings change by morning.

The XT saved four of five scheduled samples in the first screen-off test. The next build keeps two tests and shows which callbacks and writes completed.

## Run it

Use Node 22 or later and npm 9 or later. On Windows, open PowerShell in this directory.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd run preview
```

The last command runs Zeus locally. Sign in if prompted. Keep the terminal open and the phone on the same trusted Wi-Fi as the computer. In the Zepp phone app, tap the Zepp logo seven times under Profile > Settings > About. Open Developer Mode and use Scan for the paired watch. Check that the installer says Sleep Probe before installing. Close the server with Ctrl+C after installation. The manifest uses an unregistered development ID.

## First test

1. While awake, open Sleep Probe. Allow sleep, heart rate and background access. Choose **Start with refresh**. Cancel if Zepp asks to replace a service you need.
2. Once recording starts, return to the watch face. Let the screen turn off. Wait six minutes without opening the app.
3. Reopen the app and check the saved and screen-off counts. Sleep status and HR count valid responses. History counts nonempty arrays. Open **Details** for timing and refresh results. A returned call does not establish that new data arrived.
4. In **Details > Minute slots**, a dash means a record is missing. Calls lists the slots that reached the sampler. I/O counts unsuccessful write attempts, including retries. Earlier builds have no end report.
5. **Saved tests** lets you choose either of two slots. Use a free one for the next test. **Start passive** reads on the same schedule without a manual update. Delete an individual session from **Details** after review.

The service cannot write while the screen is on. Unflushed readings can be lost. Stage history may be empty while awake. Sleep Probe uses no alarms, vibration, display wake or network calls. The app stores health records locally. Keep personal results out of issues and commits.

[Development notes](docs/notes.md) · [MIT license](LICENSE)
