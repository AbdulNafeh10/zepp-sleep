import { createWidget, widget, align, prop } from '@zos/ui'
import { Time } from '@zos/sensor'
import { queryPermission, requestPermission } from '@zos/app'
import { start, stop, getAllAppServices } from '@zos/app-service'
import * as fs from '@zos/fs'
import { authorize } from '../probe/access.js'
import { service, session, summarize } from '../probe/session.js'
import { clear, header, load, occupied, recover, save } from '../probe/files.js'

Page({
  build() {
    const time = new Time()
    const now = () => time.getTime()
    const lines = [53, 111, 154, 197].map((y, i) => createWidget(widget.TEXT, {
      x: 38, y, w: 404, h: 48,
      color: [0x79dec7, 0xffffff, 0xffffff, 0xb5c4ce][i],
      text_size: [32, 28, 26, 24][i], text: '',
      align_h: align.CENTER_H, align_v: align.CENTER_V
    }))
    let actions = []
    const buttons = [246, 312, 378].map((y, i) => createWidget(widget.BUTTON, {
      x: i === 2 ? 125 : 95, y, w: i === 2 ? 230 : 290, h: 58, radius: 29,
      normal_color: i ? 0x18282e : 0x79dec7, press_color: i ? 0x29454b : 0x53b6a2,
      color: i ? 0xe4eff5 : 0x041918, text_size: 25, text: '',
      click_func: () => {
        if (!actions[i]) return
        try {
          actions[i][1]()
        } catch {
          problem('Watch API error')
        }
      }
    }))

    function show(text, choices) {
      actions = choices
      lines.forEach((line, i) => line.setProperty(prop.TEXT, text[i] || ''))
      buttons.forEach((button, i) => {
        if (choices[i]) button.setProperty(prop.TEXT, choices[i][0])
        button.visible = !!choices[i]
      })
    }

    function problem(message) {
      show(['Sleep Probe', message, 'Check app permissions'], [['Check again', home]])
    }

    function running() {
      return getAllAppServices().length > 0
    }

    function begin(manual) {
      const launch = () => {
        if (occupied(fs) || running()) return home()
        if (!save(fs, header, session(now(), manual))) return problem('Storage check failed')
        show(['Starting', 'Waiting for service'], [['Check status', home]])
        const code = start({
          file: service,
          reload: false,
          complete_func: info => {
            if (!info.result) return problem('Start failed')
            show(['Recording', 'Return to the watch face', 'Let the screen turn off', 'Reopen after 5 min'], [
              ['Check status', home], ['Stop test', cancel]
            ])
          }
        })
        if (typeof code === 'number' && code !== 0) problem('Start error ' + code)
      }
      show(['Background access', 'Allow the service to run'], [['Back', home]])
      authorize(queryPermission, requestPermission, granted => {
        if (granted) launch()
        else problem('Background denied')
      })
    }

    function cancel() {
      stop({
        file: service,
        complete_func: info => {
          if (info.result) home()
          else problem('Stop failed')
        }
      })
    }

    function erase() {
      if (running()) return home()
      show(['Delete this test?', 'Remove all local readings'], [
        ['Keep test', home],
        ['Delete', () => {
          if (running() || !clear(fs)) return problem('Delete failed')
          home()
        }]
      ])
    }

    function home() {
      const run = load(fs, header)
      const active = running()
      if (!run) {
        if (active) return show(['Service active', 'Session unavailable'], [['Stop test', cancel]])
        if (occupied(fs)) return show(['Interrupted write', 'Unreadable session'], [['Delete test', erase]])
        return show(['Sleep Probe', '5 min  /  5 readings', 'Start while awake', 'Exit and let screen sleep'], [
          ['Start with refresh', () => begin(true)],
          ['Start passive', () => begin(false)]
        ])
      }
      const { ticks, later } = recover(fs, run)
      const s = summarize(ticks)
      const mode = run.manual ? 'Refresh' : 'Passive'
      const state = active ? 'Recording' : now() < run.end ? 'Stopped early' : 'Test ended'
      const summary = [
        state,
        s.saved + '/5 saved    ' + s.off + ' off',
        'Sleep status ' + s.status + '    HR ' + s.hr,
        mode + '   /   History ' + s.history
      ]
      if (active) return show(summary, [['Check status', home], ['Stop test', cancel]])
      const delay = s.maxDelay === null ? '--' : (s.maxDelay / 1000).toFixed(1) + 's'
      const details = () => show([
        'Service readings',
        'Max delay ' + delay,
        run.manual ? s.returned + ' refresh calls returned' : 'No manual requests',
        run.manual ? later.filter(Boolean).length + ' later   /   ' + s.changed + ' of ' + s.paired + ' changed' : 'Passive control'
      ], [['Back', home], ['Check again', home]])
      show(summary, [['Details', details], ['Check again', home], ['Delete test', erase]])
    }

    try {
      home()
    } catch {
      problem('Cannot read session')
    }
  }
})
