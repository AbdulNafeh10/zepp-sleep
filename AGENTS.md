# zepp-sleep

Read this file, docs/notes.md and recent commits before starting work.

Phase 1 is Sleep Probe on the 480 x 480 Amazfit Balance 2 XT. Measure how live sleep data changes. Run the five-minute awake test on hardware before overnight work. The separate wake/ UI prototype is approved for silent planning, crown navigation and widgets. Use npm.cmd run build:wake and npm.cmd run demo:wake for it. No alarm, vibration, display wake, wake algorithm or later phases without evidence and a user decision.

- Use Node 22+, npm 9+ and the locked Zeus CLI. Run npm ci, npm test and npm run build. Use npm run preview for local watch installation. In PowerShell use npm.cmd.
- Keep watch JavaScript small. Check @zeppos/device-types and the current reference. Preserve raw times, missing values, errors and previous snapshots. Compare the same physical minute across delays.
- Use synthetic tests. Report unit tests, simulated services, builds, simulator runs, watch checks and overnight results separately. Record model, firmware and conditions for actual tests. Later Zepp stages are a consistency reference.
- Write short, dated technical notes in docs/notes.md. Keep the README current. Explain unusual choices in comments. Use plain English and ASCII punctuation.
- Keep all real records, exports, analysis, personal details, screenshots, tokens and identifiers out of Git. Keep health data local. Use private/ or storage outside the checkout.
- For hardware reports start npm run receive when needed. It accepts one selected test for 15 minutes. Prefer npm run summary to reading individual health measurements. Never commit app-side/local.js, local QR codes, receiver configuration or preview builds. Use npm run build for unpaired packages. A new preview rotates the local key.
- For each working milestone review the diff, test, build and inspect staged paths and contents. Stage named files only. Use the existing Git identity. Commit the actual change, push to the verified public zepp-sleep origin and check its SHA. If offline preserve commits in order. Never rewrite published history or discard unrelated edits.
