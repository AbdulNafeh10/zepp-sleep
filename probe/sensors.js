export function read(get, errors, field) {
  try {
    const value = get()
    if (value != null) return value
    if (errors) errors[field] = 'missing'
  } catch (error) {
    if (errors) errors[field] = String(error).slice(0, 80)
  }
  return null
}

export function snapshot(sleep, at) {
  const errors = {}
  const status = read(() => sleep.getSleepingStatus(), errors, 'status')
  const stages = read(() => sleep.getStage(), errors, 'stages')
  if (status !== 0 && status !== 1) errors.status = errors.status || 'unknown'
  if (!Array.isArray(stages)) errors.stages = errors.stages || 'invalid'
  return {
    at,
    status: errors.status ? null : status,
    stages: errors.stages ? null : stages.map(item => {
      const s = item || {}
      return {
        model: s.model == null ? null : s.model,
        start: s.start == null ? null : s.start,
        stop: s.stop == null ? null : s.stop
      }
    }),
    errors
  }
}
