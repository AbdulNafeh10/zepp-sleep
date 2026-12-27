import { BaseSideService } from '@zeppos/zml/base-side'
import { receiver } from './local.js'
import { receiveBlocks } from './relay.js'

const receive = receiveBlocks(receiver, options => fetch(options))

AppSideService(BaseSideService({
  onRequest(message, reply) {
    receive(message).then(result => reply(null, result), () => reply(null, { error: 'Transfer failed' }))
  }
}))
