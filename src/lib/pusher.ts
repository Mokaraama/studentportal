import Pusher from "pusher"

const appId = process.env.PUSHER_APP_ID
const key = process.env.PUSHER_KEY
const secret = process.env.PUSHER_SECRET
const cluster = process.env.PUSHER_CLUSTER

const enabled = Boolean(appId && key && secret && cluster)

let client: Pusher | null = null
if (enabled) {
  client = new Pusher({
    appId: appId as string,
    key: key as string,
    secret: secret as string,
    cluster: cluster as string,
    useTLS: true,
  })
}

export const pusher = {
  async trigger(channel: string, event: string, data: unknown) {
    if (!client) return
    await client.trigger(channel, event, data as any)
  },
}
