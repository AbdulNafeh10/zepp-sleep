# Development notes

## 2026-12-26 - Balance 2 XT build

The [device table](https://docs.zepp.com/docs/reference/related-resources/device-list/) omits the XT. The [Zeus catalog](https://upload-cdn.zepp.com/zeppos/devkit/zeus/v1/devices.json) lists 10486016, 10486017 and 10486019 for the 480 x 480 XT. The compiled manifest contains just those three sources. No watch or firmware tested.

The [Sleep API](https://docs.zepp.com/docs/reference/device-app-api/newAPI/sensor/Sleep/) describes a 30-minute default update interval. The SDK declares updateInfo() as void. It provides no completion signal. Stage start and stop are documented as minutes from midnight. Preserve the raw values until the firmware's units and day boundaries are known.

[Smart Wake](https://github.com/stefanopochet/amazfit-smart-alarm) reports provisional stages. [Another alarm](https://github.com/maxplyushko/amazfit-smartalarm) samples stages at checkpoints. [The Balance movement project](https://github.com/liukdv/amazfitBalance-smartAlarm) uses a different signal. The two-minute light-sleep hypothesis remains open on the XT.

[App Service](https://docs.zepp.com/docs/guides/framework/device/app-service/) supports minute events but excludes ordinary timers and the accelerometer. File writes are limited to screen-off or AOD. Check service survival and persistence while awake before trying sleep mode. The [Zepp sample](https://github.com/zepp-health/zeppos-samples/tree/main/application/3.0/3.0-feature) and SDK types use device:os.bg_service.
