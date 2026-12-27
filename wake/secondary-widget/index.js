import { glance } from '../shared/glance.js'

let refresh
SecondaryWidget({
  build() {
    refresh = glance('side', { w: 480, h: 480 })
    refresh()
  },
  onResume() {
    if (refresh) refresh()
  },
  onDestroy() {
    refresh = null
  }
})
