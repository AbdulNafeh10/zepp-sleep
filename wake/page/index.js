import { Time } from '@zos/sensor'
import { onDigitalCrown, offDigitalCrown, onGesture, offGesture,
  GESTURE_UP, GESTURE_DOWN, GESTURE_RIGHT } from '@zos/interaction'
import { setScrollLock } from '@zos/page'
import { change, openPlan, crown } from '../plan.js'
import { readPlan, savePlan } from '../shared/store.js'
import { renderer } from '../shared/draw.js'

Page({
  build() {
    let state = openPlan(readPlan())
    const clock = new Time()
    const rotate = crown()
    let lastSwipe = -1000

    function send(action) {
      const next = change(state, action, savePlan)
      if (next === state) return
      state = next
      render(state)
    }
    const render = renderer(action => {
      // A swipe ending over a digit can also generate a release event.
      if (clock.getTime() - lastSwipe > 180) send(action)
    })
    render(state)
    setScrollLock({ lock: true })
    onDigitalCrown({
      callback: (_key, degree) => {
        const steps = rotate(degree, clock.getTime(), state.editing !== null)
        if (steps) send(steps)
      }
    })
    onGesture({
      callback: direction => {
        if (direction === GESTURE_RIGHT && state.editing) {
          send('back')
          return true
        }
        if (direction !== GESTURE_UP && direction !== GESTURE_DOWN) return false
        lastSwipe = clock.getTime()
        send(direction === GESTURE_UP ? 1 : -1)
        return true
      }
    })
  },
  onDestroy() {
    offDigitalCrown()
    offGesture()
  }
})
