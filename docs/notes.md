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
