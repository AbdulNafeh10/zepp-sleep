import { getSystemMode } from '@zos/settings'
import { Time, Sleep, Battery, Screen, HeartRate } from '@zos/sensor'
import { createSysTimer } from '@zos/timer'
import { exit } from '@zos/app-service'
import * as fs from '@zos/fs'
import { read } from '../probe/sensors.js'
import { header, load } from '../probe/files.js'
import { record } from '../probe/record.js'

let shutdown

AppService({
  onDestroy() {
    if (shutdown) shutdown()
  },
  onInit(param) {
    try {
      const prefix = param === 'night' ? 'n-' : param === 'check' ? 'c-' : param === 'second' ? 'b-' : ''
      const run = load(fs, prefix + header)
      if (!run || (run.prefix || '') !== prefix) return exit()
      const time = new Time()
      shutdown = record(run, {
        now: () => time.getTime(),
        time,
        systemMode: getSystemMode,
        screen: read(() => new Screen()),
        sleep: read(() => new Sleep()),
        hr: read(() => new HeartRate()),
        battery: read(() => new Battery())
      }, fs, createSysTimer, exit)
    } catch {
      exit()
    }
  }
})
