import { getAppWidgetSize } from '@zos/ui'
import { glance } from '../shared/glance.js'

let refresh
AppWidget({
  build() {
    refresh = glance('card', getAppWidgetSize())
    refresh()
  },
  onResume() {
    if (refresh) refresh()
  },
  onDestroy() {
    refresh = null
  }
})
