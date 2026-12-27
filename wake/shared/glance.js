import { push } from '@zos/router'
import { openPlan } from '../plan.js'
import { readPlan } from './store.js'
import { renderer } from './draw.js'

export function glance(surface, size) {
  const launch = () => push({ url: 'page/index' })
  const render = renderer(launch, size.w, size.h)
  return () => render(openPlan(readPlan()), surface)
}
