import { createWidget, widget, align, prop } from '@zos/ui'
import { getDiskInfo } from '@zos/device'
import { Time } from '@zos/sensor'
import { queryPermission, requestPermission } from '@zos/app'
import { start, stop, getAllAppServices } from '@zos/app-service'
import * as fs from '@zos/fs'
import { authorize } from '../probe/access.js'
import { service, session, summarize, night, nightCounts, count } from '../probe/session.js'
import { clear, header, load, occupied, recover, save } from '../probe/files.js'

import { BasePage } from '@zeppos/zml/base-page'
import { sendTest } from '../probe/send.js'

Page(BasePage({
  build() {
    const request = (message, options) => this.request(message, options)
    let sending = false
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
        if (!actions[i] || sending) return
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

    let slot = ''

    function select(prefix) {
      slot = prefix
      home()
    }

    function sessions() {
      if (running()) return home()
      const first = occupied(fs)
      const second = occupied(fs, 'b-')
      show(['Saved tests', first && second ? 'Both slots in use' : 'One slot available'], [
        [first ? 'View test 1' : 'Start test 1', () => select('')],
        [second ? 'View test 2' : 'Start test 2', () => select('b-')],
        ['Night tests', evening]
      ])
    }

    let hour = 7
    let part = 0
    let lengthIndex = 2
    function clock(m) {
      return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2)
    }

    function evening() {
      if (running()) return home()
      show(['Night tests', 'Enable Sleep Mode yourself', 'Silent recording only'], [
        [occupied(fs, 'n-') ? 'View overnight' : 'Set overnight', () => select('n-')],
        [occupied(fs, 'c-') ? 'View 5 min check' : '5 min check', () => select('c-')],
        ['Back', sessions]
      ])
    }

    function setup() {
      show(['End time', clock(hour * 60 + part), '24-hour watch time', 'Use your usual alarm'], [
        ['Hour  +1', () => { hour = (hour + 1) % 24; setup() }],
        ['Minute  +5', () => { part = (part + 5) % 60; setup() }],
        ['Next', windowSize]
      ])
    }

    function windowSize() {
      const end = hour * 60 + part
      const length = nightCounts[lengthIndex]
      const range = clock((end - length + 1440) % 1440) + ' - ' + clock(end)
      show(['Overnight', range, 'One reading per minute', 'No alarm or vibration'], [
        ['Window: ' + length + ' min', () => { lengthIndex = (lengthIndex + 1) % nightCounts.length; windowSize() }],
        ['Choose mode', () => show(['Start tonight?', range, 'Usual alarm stays set', 'Let display sleep'], [
          ['Arm with refresh', () => begin(true)],
          ['Arm passive', () => begin(false)],
          ['Back', setup]
        ])],
        ['Back', setup]
      ])
    }

    function begin(manual) {
      const launch = () => {
        if (occupied(fs, slot) || running()) return home()
        const isNight = slot === 'n-'
        const config = isNight ? night(now(), time.getHours() * 60 + time.getMinutes(), hour * 60 + part, nightCounts[lengthIndex], manual) : session(now(), manual)
        if (!config) return show(['Check end time', 'Need the full window', 'End within 16 hours'], [['Set time', setup], ['Saved tests', sessions]])
        if (isNight && getDiskInfo().free < 4 * 1024 * 1024) return problem('Low disk space')
        const run = { ...config, prefix: slot, sleepMode: slot === 'c-' ? 'requested' : 'unknown' }
        if (!save(fs, slot + header, run)) return problem('Storage check failed')
        show(['Starting', 'Waiting for service'], [['Check status', home]])
        const code = start({
          file: service,
          param: slot === 'n-' ? 'night' : slot === 'c-' ? 'check' : slot ? 'second' : 'first',
          reload: false,
          complete_func: info => {
            if (!info.result) return problem('Start failed')
            show([isNight ? 'Armed' : 'Recording', 'Return to the watch face', 'Let the screen turn off', isNight ? 'Ends at ' + clock(hour * 60 + part) : 'Reopen after 6 min'], [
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
      show(['Delete this test?', 'Remove selected slot'], [
        ['Keep test', home],
        ['Delete', () => {
          if (running() || !clear(fs, slot)) return problem('Delete failed')
          sessions()
        }]
      ])
    }

    function home() {
      const run = load(fs, slot + header)
      const active = running()
      if (run && active && now() < run.first && run.minutes) {
        return show(['Armed', 'Silent sleep check', run.minutes + ' min to ' + clock(run.deadline), 'Let display sleep'],
          [['Check status', home], ['Stop test', cancel]])
      }
      if (!run) {
        if (active) return show(['Service active', 'Session unavailable'], [['Stop test', cancel]])
        if (occupied(fs, slot)) return show(['Interrupted write', 'Unreadable session'], [['Saved tests', sessions], ['Delete test', erase]])
        if (slot === 'n-') return setup()
        return show([slot === 'c-' ? 'Sleep Mode check' : 'Sleep Probe', '5 min  /  5 readings', 'Start while awake', 'Exit and let screen sleep'], [
          ['Start with refresh', () => begin(true)],
          ['Start passive', () => begin(false)],
          ['Night tests', evening]
        ])
      }
      const { ticks, later, report } = recover(fs, run, true)
      const s = summarize(ticks)
      const mode = run.manual ? 'Refresh' : 'Passive'
      const ended = report && (report.reason === 'deadline' || (!report.reason && report.ended >= run.end))
      const state = active ? now() < run.first ? 'Armed' : 'Recording' :
        ended ? report.waiting.length || report.skippedWrites ? 'Some writes missing' : 'End report saved' : now() < run.end ? 'Stopped early' : 'End unverified'
      const modes = ticks.filter(t => t && t.modes && typeof t.modes.sleep === 'boolean')
      const sleepMode = modes.filter(t => t.modes.sleep).length
      const summary = [
        state,
        s.saved + '/' + (run.minutes || count) + ' saved    ' + s.off + ' off',
        modes.length ? 'Sleep Mode on  ' + sleepMode + '/' + modes.length : 'Sleep status ' + s.status + '    HR ' + s.hr,
        run.minutes ? mode + ' to ' + clock(run.deadline) : mode + '   /   History ' + s.history
      ]
      if (active) return show(summary, [['Check status', home], ['Stop test', cancel]])
      const delay = s.maxDelay === null ? '--' : (s.maxDelay / 1000).toFixed(1) + 's'
      const order = list => list.map((item, i) => item ? i + 1 : '-').join(' ')
      const shutdown = () => show([
        'End diagnostics',
        report ? report.reason || 'Older report' : 'No end evidence',
        report ? 'Screen blocks ' + (report.blocked || 0) : 'Keep the saved files',
        report ? 'End write errors ' + (report.endFailures || 0) : ''
      ], [['Back', slots], ['Saved tests', sessions]])
      const slots = () => show([
        'Minute slots',
        run.minutes ? s.saved + ' of ' + run.minutes + ' saved' : 'Saved   ' + order(ticks),
        run.minutes ? (report ? report.reason : 'No checkpoint') : run.manual ? 'Later   ' + order(later) : 'Passive control',
        report ? 'Calls   ' + (run.minutes ? report.called.length : report.called.join(' ')) + '    I/O ' + report.failures : 'No service report'
      ], [['End diagnostics', shutdown], ['Back', details], ['Saved tests', sessions]])
      const details = () => show([
        'Service readings',
        'Max delay ' + delay,
        run.manual ? s.returned + ' refresh calls returned' : 'No manual requests',
        run.manual ? later.filter(Boolean).length + ' later   /   ' + s.changed + ' of ' + s.paired + ' changed' : 'Passive control'
      ], [['Minute slots', slots], ['Back', home], ['Delete test', erase]])
      const transfer = () => {
        sending = true
        show(['Sending to PC', 'Keep this page open', 'Checking phone link'], [])
        const progress = line => lines[2].setProperty(prop.TEXT, line)
        sendTest(request, fs, run, progress).then(status => {
          sending = false
          const ok = status === 'Saved on PC'
          show([ok ? 'Sent' : 'Transfer stopped', status, 'Watch copy kept'], [
            ['Back', home], [ok ? 'Details' : 'Try again', ok ? details : transfer]
          ])
        })
      }
      show(summary, [['Send to PC', transfer], ['Details', details], ['Saved tests', sessions]])
    }

    try {
      let latest = 0
      for (const prefix of ['', 'b-', 'c-', 'n-']) {
        const run = load(fs, prefix + header)
        if (run && run.start > latest) {
          slot = prefix
          latest = run.start
        }
      }
      home()
    } catch {
      problem('Cannot read session')
    }
  }
}))
