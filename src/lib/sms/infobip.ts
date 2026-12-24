export interface SmsResult {
  success: boolean
  error?: { code: string; message: string }
}

export async function sendInfobipSms(to: string, text: string): Promise<SmsResult> {
  const apiKey = process.env.INFOBIP_API_KEY
  const baseUrl = process.env.INFOBIP_BASE_URL
  const sender = process.env.INFOBIP_SENDER

  if (!apiKey || !baseUrl || !sender) {
    console.warn("[SMS:DEV] Missing InfoBip credentials. Logging SMS instead.")
    console.info(`[SMS:DEV] To: ${to} | Message: ${text}`)
    return { success: true }
  }

  try {
    const resp = await fetch(`${baseUrl}/sms/2/text/advanced`, {
      method: "POST",
      headers: {
        Authorization: `App ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        messages: [
          {
            from: sender,
            destinations: [{ to }],
            text,
          },
        ],
      }),
    })

    if (!resp.ok) {
      const bodyText = await resp.text()
      return {
        success: false,
        error: { code: "INFOBIP_HTTP_ERROR", message: bodyText || `HTTP ${resp.status}` },
      }
    }

    const data = await resp.json()
    if (data && Array.isArray(data.messages) && data.messages.length > 0) {
      const m = data.messages[0]
      if (m.status && m.status.groupName && ["PENDING", "DELIVERED", "ACCEPTED"].includes(m.status.groupName)) {
        return { success: true }
      }
    }

    return { success: true }
  } catch (err) {
    return {
      success: false,
      error: { code: "INFOBIP_NETWORK_ERROR", message: (err as Error).message },
    }
  }
}
