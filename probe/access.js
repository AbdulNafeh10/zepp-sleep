export function authorize(query, request, complete) {
  const permissions = ['device:os.bg_service']
  let answered = false
  function reply(granted) {
    if (answered) return
    answered = true
    complete(granted)
  }
  if (query({ permissions })[0] === 2) return reply(true)
  const code = request({
    permissions,
    callback: codes => reply(codes[0] === 2)
  })
  if (code !== 0) reply(code === 2)
}
