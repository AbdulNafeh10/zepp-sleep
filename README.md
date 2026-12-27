# Zepp Sleep

Sleep Probe checks which sleep stages the Amazfit Balance 2 XT can report while a session is still in progress. The question is whether those readings agree with the history available after waking up.

The first build reads sleep status, stage count, last heart rate and battery on demand. It has compiled for the XT. There are no watch results yet.

Use Node 22 or later with npm 9 or later. In PowerShell, run `npm.cmd ci`, `npm.cmd test` and `npm.cmd run build`. The local Zeus CLI produces a package in `dist/`. The app ID is a development value.

See [the journal](docs/notes.md) for device sources and API limits.
