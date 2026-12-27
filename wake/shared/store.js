import { LocalStorage } from '@zos/storage'
import { parsePlan } from '../plan.js'

const key = 'wake-plan-v1'

export function readPlan() {
  try {
    return parsePlan(new LocalStorage().getItem(key))
  } catch {
    return parsePlan(null)
  }
}

export function savePlan(plan) {
  try {
    const json = JSON.stringify(plan)
    new LocalStorage().setItem(key, json)
    return String(new LocalStorage().getItem(key)) === json
  } catch {
    return false
  }
}
