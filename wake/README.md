# Zepp Sleep for the Balance 2 XT

This is a silent, editable wake planner. "Wake by" means the latest time in a proposed window. A 30-minute window ending at 07:00 starts at 06:30. The watch saves a preference. It has no alarm or background service. Keep your normal alarm enabled.

## Try it

From the repository root, install the locked tools with `npm.cmd ci` using Node 22+ and npm 9+. Choose a command in PowerShell.

| Command | Result |
| --- | --- |
| `npm.cmd run demo:wake` | Open the generated `private/Zepp-Sleep.html` in a browser. It works offline. |
| `npm.cmd run build:wake` | Build the XT package under `wake/dist/`. |
| `npm.cmd run preview:wake` | Start the separate local Zeus preview. Scan its QR code in Zepp developer mode on the same Wi-Fi. |
| `npm.cmd test` | Run the synthetic planner and Sleep Probe tests. |

The root preview command pairs Sleep Probe. The wake commands work from this folder with a different development app ID. The planner has only local storage access. It cannot read the probe's recordings. The browser stores its own copy in local storage. Reset restores the sample plan in that browser.

## Try a morning routine

1. Start on **Wake by**. Tap the time or **Edit time**. The colored field is active. Turn the crown or swipe up to increase it. Tap the minutes, choose a value and tap **Save**.
2. Turn clockwise one page to **Wake window**. Choose **Edit window**. Check the proposed start and end as you adjust the length. Save the choice.
3. Turn again to **Repeat**. Choose **Edit days** and select Weekdays, Every day or Weekends. Save, then turn back to verify the overview.
4. Choose **Cancel** or swipe right in any editor to discard its draft. Leaving the editor without saving also discards changes. A failed write keeps the draft on screen.

Clockwise and swipe up move forward. Counterclockwise and swipe down move back. Page turns stop at the ends. Hours and minutes wrap separately. Window lengths run from 5 through 60 minutes in five-minute increments, then 75 and 90. Start times wrap across midnight. Days refer to the wake date. All times use a 24-hour clock.

In the browser use the wheel, drag the crown vertically, swipe, click the chevrons or use the up and down keys. Escape cancels. Try the **Side widget** and **Shortcut** tabs, then tap the dial to return. The watch case and shortcut tray illustrate the surrounding system UI.

## On the watch face

After installation, look for **Zepp Sleep** in the watch's widget management list. Add it to the side pages if offered. The side widget shows the saved range. The compact card goes in the shortcut list if the firmware offers it. Tap either to open the main app. The watch system controls scrolling on these surfaces. They reload the saved plan when they regain focus.

- [Secondary widgets and shortcut cards](https://docs.zepp.com/docs/guides/framework/device/secondary-widget/)
- [Crown rotation and signed angles](https://docs.zepp.com/docs/reference/device-app-api/newAPI/interaction/onDigitalCrown/)
- [Card dimensions](https://docs.zepp.com/docs/reference/device-app-api/newAPI/ui/getAppWidgetSize/)

## Visual system

Design coordinates use a 480 x 480 circle centered at (240, 240). The same heading, value, supporting line and action stay on the same horizontal axes as the crown turns. The horizon occupies the middle strip so small text sits over shadow. The icon, page dot and words identify each page even without color.

| Page | Main value | Supporting line | Accent |
| --- | --- | --- | --- |
| Wake by | Local end time | Days and duration | Sunrise #FFC294 |
| Wake window | Duration in minutes | Calculated local interval | Moon #C6C8FF |
| Repeat | Day group | Full names of days | Aurora #93EAD6 |

| Role | Watch pixels | Placement |
| --- | --- | --- |
| Heading | Inter 27 | Center y 68, 36px icon with 9px gap |
| Time or duration | Manrope 126, tracking -3 | Center y 147, smaller 49px unit on the baseline |
| Days | Manrope 72 | Center y 144 |
| Context | Inter 24 or 29 | Center y 226, 400px maximum width |
| Edit | Inter 26 | 230 x 68 pill centered at y 387 |
| Alarm status | Inter 20 | Center y 442 |
| Picker | Manrope 97, 79 or 60 | Selection centered at y 198 with adjacent values 80px away |
| Save | Inter 28 | 192 x 66 pill centered at y 374 |

The editor replaces the landscape with a dark tinted surface so the selected value and Save are easy to distinguish. The card scales a 480 x 240 scene uniformly inside the system bounds. A separate off-center crop keeps the sun clear of the text.

The bundled Latin subsets are Manrope at weight 545 for display and Inter at weight 530 for controls and smaller type. Include the [Manrope license](assets/xt/fonts/Manrope-OFL.txt) and [Inter license](assets/xt/fonts/Inter-OFL.txt) when redistributing them. Both use SIL OFL 1.1. The offline demo embeds both licenses and fonts. The mountain scenes use generated artwork.

## Implementation and verification

- [plan.js](plan.js) validates saved values and handles crown filtering, drafts and time arithmetic. Clockwise degrees are negative. A same-direction burst is grouped for 165 ms while browsing and 34 ms while editing. A rotation of 45 degrees or more changes an edit by three steps. These thresholds need XT tuning.
- [face.js](face.js) defines the watch layers and tap targets. [draw.js](shared/draw.js) renders them using Zepp widgets. The [offline renderer](../tools/preview/desktop.js) uses the same values, scene and fonts. [Text](https://docs.zepp.com/docs/reference/device-app-api/newAPI/ui/widget/TEXT/) and [button](https://docs.zepp.com/docs/reference/device-app-api/newAPI/ui/widget/BUTTON/) rasterization can vary by firmware.
- [store.js](shared/store.js) saves one JSON value and checks the readback. Starting values are 07:00, 30 minutes and weekdays. The [tests](../test/wake.test.js) cover timing, limits, failed saves, assets, both glance surfaces and isolation from Sleep Probe.

### XT acceptance checks

Record model, firmware and conditions for each run. Run outside an active recording.

1. Check both crown directions at slow and fast speeds. Verify one deliberate page turn moves once and a swipe ending on a control does not also edit.
2. Check 00:00, 11:11, 23:59, 5 min, 90 min and Weekends. Look for clipped digits, missing characters, misaligned button icons and edge collisions.
3. Save 00:15 with a 30-minute window. Check 23:45 - 00:15 after relaunch. Cancel a second edit and verify that both surfaces show the saved time.
4. Check whether each surface appears in the XT selection lists, launches on tap and refreshes after returning. Verify clipping and scale at the actual shortcut width.
