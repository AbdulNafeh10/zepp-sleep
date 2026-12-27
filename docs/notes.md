# Development notes

## 2026-12-26 - Balance 2 XT build

The [device table](https://docs.zepp.com/docs/reference/related-resources/device-list/) omits the XT. The [Zeus catalog](https://upload-cdn.zepp.com/zeppos/devkit/zeus/v1/devices.json) lists 10486016, 10486017 and 10486019 for the 480 x 480 XT. The compiled manifest contains just those three sources. No watch or firmware tested.

The [Sleep API](https://docs.zepp.com/docs/reference/device-app-api/newAPI/sensor/Sleep/) describes a 30-minute default update interval. The SDK declares updateInfo() as void. It provides no completion signal. Stage start and stop are documented as minutes from midnight. Preserve the raw values until the firmware's units and day boundaries are known.

[Smart Wake](https://github.com/stefanopochet/amazfit-smart-alarm) reports provisional stages. [Another alarm](https://github.com/maxplyushko/amazfit-smartalarm) samples stages at checkpoints. [The Balance movement project](https://github.com/liukdv/amazfitBalance-smartAlarm) uses a different signal. The two-minute light-sleep hypothesis remains open on the XT.

[App Service](https://docs.zepp.com/docs/guides/framework/device/app-service/) supports minute events but excludes ordinary timers and the accelerometer. File writes are limited to screen-off or AOD. Check service survival and persistence while awake before trying sleep mode. The [Zepp sample](https://github.com/zepp-health/zeppos-samples/tree/main/application/3.0/3.0-feature) and SDK types use device:os.bg_service.

## 2026-12-26 - Five-minute service

The [system timer](https://docs.zepp.com/docs/reference/device-app-api/newAPI/timer/createSysTimer/) requires API 4.0. Each callback uses the next minute boundary and saves the previous minute's UTC start as the target. The refresh run reads before the request, on return and about five seconds later if time permits. Each next pre-request read also preserves history. The passive run only reads. The watch counts immediate array differences, including changes outside the target minute. It does not assign these changes to a particular minute.

Screen-on writes wait in memory. Each file gets a read-back check. A torn file leaves a gap. The service exits after five minutes and disables automatic restart. The page keeps partial sessions for inspection. Heart rate is a cached value of unknown age. No continuous sensor subscriptions. The SDK provides no documented completion callback for a sleep update. The service avoids the accelerometer, and no watch behavior under DND or Sleep Mode has been measured.

Synthetic tests covered missing permissions and sensors, revised stages, timer delays, interrupted writes, a restarted service and midnight. Zeus compiled the page and service and generated a local preview QR code. No simulator or hardware test yet. Next, check whether leaving the page yields five saved samples with the screen off. If data is missing, check screen state, callback delivery and persistence independently.

[Zepp file transfer](https://docs.zepp.com/docs/reference/side-service-api/transfer-file/) would require a phone-side receiver. Check a local export after the service test. Keep raw records private.

## 2026-12-26 - First screen-off test

Amazfit Balance 2 XT, firmware 6.5.13.5, Sleep Probe 0.1.0. The tester started with refresh, left the watch alone and saw Test ended. Four of five scheduled samples persisted, all with screen status off. The sensor methods returned sleep status, a heart rate value and nonempty stage history in all four. Four update requests returned. Four delayed reads were present. No immediate history differences in four comparable pairs.

The displayed maximum delay of 0.0 s covers saved samples only. Test ended checks elapsed time and service absence. It cannot confirm that the last timer ran. The old screen does not show which slot is missing or compare delayed stage values. No conclusion about live stage latency yet.

Version 0.2.0 schedules at 30, 90, 150, 210 and 270 seconds. The previous schedule could leave less than five seconds at the end. Test that possibility with the same refresh mode. Compare minute slots with the callback list and failed writes. A missing end report leaves shutdown uncertain. Check installation retention before relying on updates to preserve sessions.

## 2026-12-26 - Watch to PC

Sleep Probe 0.3.0 updated the XT in place on firmware 6.5.13.5. The first run survived. Zepp on Android relayed the saved session to the paired Windows receiver. Slot 5 was missing from both the primary and delayed files. No end report exists in that version. The first run had enough time for the fifth delayed read on paper. Check shutdown with the newer report.

All four saved refresh cycles had identical stage arrays before the request, immediately after it and about five seconds later. The next available pre-request snapshots also matched. An unchanged array while awake cannot establish sleep-stage latency. The raw stage boundaries exceed the documented minutes-from-midnight range. Their units and day remain unconfirmed. Keep the original numbers.

Zeus rejected ZML 0.0.50 in the preview watch compiler at app.js:1. The [official fetch example](https://github.com/zepp-health/zeppos-samples/tree/main/application/4.0/fetch-api) uses the 0.0.38 line. Pinning 0.0.38 compiled in preview mode and worked for the transfer. [Messaging](https://docs.zepp.com/docs/reference/side-service-api/messaging/) moves blocks to the phone. [Side Service fetch](https://docs.zepp.com/docs/reference/side-service-api/fetch/) posts the encrypted package to the PC.

A registered app ID was unnecessary for this local install. File retention on other firmware and larger transfers still need checks.

## 2026-12-27 - Service exit and overnight window

The second awake refresh test on the XT completed all five primary and delayed slots. Sleep Mode was off for both awake checks. The session had no finish file in the received package. The old service sampled screen state during each observation and made one conditional report write at shutdown. Its summary inferred completion from elapsed time. That left no evidence of a rejected write, screen-on deadline or unexpected teardown.

Reproduced the missing report with a simulated screen-on deadline. The [service write restriction](https://docs.zepp.com/docs/guides/framework/device/app-service/) applies independently of [system timer delivery](https://docs.zepp.com/docs/reference/device-app-api/newAPI/timer/createSysTimer/). Version 0.4.0 adds a separate checkpoint, six retries at five-second intervals and a teardown marker when possible. A checkpoint alone leaves completion unverified. The original failure remains unassigned.

Synthetic runs crossed midnight with the service waiting to collect 30 to 120 minutes before a selected end time. An encrypted local round trip covered a 90-minute fixture with repeated history and a torn end file. The watch has separate storage for a manual Sleep Mode check and tonight's window. The check label records intent only. Version 0.4.1 uses [getSystemMode](https://docs.zepp.com/docs/reference/device-app-api/newAPI/settings/getSystemMode/) for Sleep Mode, DND and power saving on every observation and shutdown attempt. A missing flag stays unknown. Screen state and sleep status alone cannot identify the system mode. Test on the XT before drawing a conclusion about firmware.

## 2026-12-27 - XT shutdown checkpoint

Amazfit Balance 2 XT, last reported firmware 6.5.13.5, Sleep Probe 0.4.1. The tester left the device alone for five minutes with Sleep Mode enabled. All five main callbacks were saved. The fifth follow-up was missing. The service wrote its destruction marker about 0.1 seconds after the last primary observation and nearly 30 seconds before the deadline. No queued writes or failed saves were recorded.

The teardown callback ran before normal shutdown could save the report. Its API supplies no cause. The earlier awake check also lacked the end file, with less diagnostic coverage. Preserve the same setup tonight. Check for service survival through the idle interval, minute coverage and end evidence independently. The system mode reading indicates a setting, not the wearer's sleep stage.

## 2026-12-27 - Separate XT planner

Added a local-only plan editor, side widget and shortcut card with a separate app ID. The three screens share the same layout in Zepp OS and the offline demo. The default example is synthetic. No background service runs in the planner.

Unit tests cover draft recovery, midnight, signed crown input, limits and canvas bounds. Desktop Chrome checks covered font loading, editing, cancel, reload, card launch and unit spacing. Inspected both desktop and phone layouts. Zeus compiled both apps. The planner package includes its page, both widgets and two font subsets.

No Zepp simulator or XT planner run yet. Check crown timing, text rendering and widget availability on the XT after recording. The overnight service question is still open.
