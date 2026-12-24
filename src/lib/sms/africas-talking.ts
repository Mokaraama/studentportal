export interface SmsResult {
  success: boolean
  error?: { code: string; message: string }
}

/**
 * Africa's Talking SMS sender using REST API to avoid SDK install.
 * If credentials are missing, logs the OTP to server console for development.
 *
 * Required env vars:
 * - AFRICAS_TALKING_USERNAME
 * - AFRICAS_TALKING_API_KEY
 * - AFRICAS_TALKING_SENDER_ID (optional, short code or alphanumeric sender)
 */
export async function sendSms(to: string, message: string): Promise<SmsResult> {
  const username = process.env.AFRICAS_TALKING_USERNAME
  const apiKey = process.env.AFRICAS_TALKING_API_KEY
  const from = process.env.AFRICAS_TALKING_SENDER_ID

  if (!username || !apiKey) {
    // Dev fallback: log to server console
    console.warn("[SMS:DEV] Missing Africa's Talking credentials. Logging SMS instead.")
    console.info(`[SMS:DEV] To: ${to} | Message: ${message}`)
    return { success: true }
  }

  try {
    const form = new URLSearchParams()
    form.append("username", username)
    form.append("to", to)
    form.append("message", message)
    if (from) form.append("from", from)

    const resp = await fetch("https://api.africastalking.com/version1/messaging", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "apiKey": apiKey,
        "Accept": "application/json",
      },
      body: form.toString(),
    })

    if (!resp.ok) {
      const text = await resp.text()
      return { success: false, error: { code: "SMS_HTTP_ERROR", message: text || `HTTP ${resp.status}` } }
    }

    const data = await resp.json()
    // Basic success check
    if (data && data.SMSMessageData && data.SMSMessageData.Recipients && data.SMSMessageData.Recipients.length > 0) {
      const recipient = data.SMSMessageData.Recipients[0]
      if (recipient.status === "Success") return { success: true }
      return { success: false, error: { code: "SMS_PROVIDER_ERROR", message: recipient.status || "Unknown SMS status" } }
    }

    return { success: true }
  } catch (err) {
    return { success: false, error: { code: "SMS_NETWORK_ERROR", message: (err as Error).message } }
  }
}
