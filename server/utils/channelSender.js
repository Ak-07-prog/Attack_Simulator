const twilio = require('twilio')
const axios = require('axios')
const { sendSimulationEmail } = require('./mailer')
const { buildContent, selectDelivery } = require('./contentGenerator')
const fs = require('fs/promises')
const path = require('path')

function getTwilioClient() {
  if (!process.env.TWILIO_SID || !process.env.TWILIO_TOKEN) return null
  return twilio(process.env.TWILIO_SID, process.env.TWILIO_TOKEN)
}

//
// ───────── SMS ─────────
//

async function sendSMS({ to, message }) {

  const client = getTwilioClient()

  if (!client) {
    console.warn('[SMS] Twilio not configured')
    return { sent: false, channel: 'sms' }
  }

  try {

    await client.messages.create({
      body: message,
      from: process.env.TWILIO_FROM_PHONE,
      to
    })

    return { sent: true, channel: 'sms' }

  } catch (err) {

    console.error('[SMS] Failed:', err.message)

    return { sent: false, channel: 'sms', error: err.message }

  }

}

//
// ───────── WHATSAPP TEXT ─────────
//

async function sendWhatsAppText({ to, message }) {

  const client = getTwilioClient()

  if (!client) {
    console.warn('[WHATSAPP] Twilio not configured')
    return { sent: false, channel: 'whatsapp' }
  }

  try {

    await client.messages.create({
      body: message,
      from: process.env.TWILIO_WHATSAPP_FROM,
      to: `whatsapp:${to}`
    })

    return { sent: true, channel: 'whatsapp' }

  } catch (err) {

    console.error('[WHATSAPP] Failed:', err.message)

    return { sent: false, channel: 'whatsapp', error: err.message }

  }

}

//
// ───────── WHATSAPP PDF ─────────
//

async function sendWhatsAppPDF({ to, pdfBuffer, filename, caption }) {

  const client = getTwilioClient()

  if (!client) {
    console.warn('[WHATSAPP PDF] Twilio not configured')
    return { sent: false, channel: 'whatsapp' }
  }

  try {

    const tmpPath = `/tmp/${Date.now()}_${filename}`

    await fs.writeFile(tmpPath, pdfBuffer)

    const publicUrl =
      `${process.env.PUBLIC_URL}/api/sim/media/${path.basename(tmpPath)}`

    await fs.copyFile(
      tmpPath,
      path.join(__dirname, '../uploads', path.basename(tmpPath))
    )

    await fs.unlink(tmpPath)

    await client.messages.create({
      body: caption || 'Please review the attached document.',
      from: process.env.TWILIO_WHATSAPP_FROM,
      to: `whatsapp:${to}`,
      mediaUrl: [publicUrl]
    })

    return { sent: true, channel: 'whatsapp', mediaUrl: publicUrl }

  } catch (err) {

    console.error('[WHATSAPP PDF] Failed:', err.message)

    return { sent: false, channel: 'whatsapp', error: err.message }

  }

}

//
// ───────── TELEGRAM ─────────
//

async function sendTelegram({ to, message }) {

  if (!process.env.TELEGRAM_BOT_TOKEN) {
    console.warn('[TELEGRAM] Not configured')
    return { sent: false, channel: 'telegram' }
  }

  try {

    const url =
      `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`

    await axios.post(url, {
      chat_id: to,
      text: message
    })

    return { sent: true, channel: 'telegram' }

  } catch (err) {

    console.error('[TELEGRAM] Failed:', err.message)

    return { sent: false, channel: 'telegram', error: err.message }

  }

}

//
// ───────── SLACK ─────────
//

async function sendSlack({ webhook, message }) {

  if (!webhook) {
    console.warn('[SLACK] Webhook missing')
    return { sent: false, channel: 'slack' }
  }

  try {

    await axios.post(webhook, {
      text: message
    })

    return { sent: true, channel: 'slack' }

  } catch (err) {

    console.error('[SLACK] Failed:', err.message)

    return { sent: false, channel: 'slack', error: err.message }

  }

}

//
// ───────── VOICE CALL ─────────
//

async function sendVoiceCall({ to, employeeName, managerName, orgName }) {

  const client = getTwilioClient()

  if (!client) {
    console.warn('[VOICE] Twilio not configured')
    return { sent: false, channel: 'voice' }
  }

  try {

    const twiml = `
<Response>
<Say voice="alice" language="en-IN">
Hello ${employeeName}. This is ${managerName} from ${orgName}.
Please verify your account immediately.
</Say>
</Response>
`

    await client.calls.create({
      twiml,
      from: process.env.TWILIO_FROM_PHONE,
      to
    })

    return { sent: true, channel: 'voice' }

  } catch (err) {

    console.error('[VOICE] Failed:', err.message)

    return { sent: false, channel: 'voice', error: err.message }

  }

}

//
// ───────── MASTER DISPATCHER ─────────
//

async function dispatchAttack({
  employee,
  attackType,
  template,
  trackingUrl,
  orgName,
  managerName = 'IT Security',
  aggressionLevel = 1
}) {

  const results = []

  const phone = employee.phone
  const email = employee.email

  const archetype = employee.behavioralArchetype || 'unknown'

  const { channel, contentType } =
    selectDelivery({ attackType, archetype, aggressionLevel })

  let content = null

  if (contentType === 'pdf') {

    content = await buildContent({
      attackType,
      contentType,
      employee,
      orgName,
      managerName,
      trackingUrl
    })

  }

  // EMAIL (SMTP using mailer.js)

  if (channel === 'email') {

    results.push(await sendSimulationEmail({
      to: email,
      templateName: template || 'security-alert',
      variables: {
        employeeName: employee.displayName,
        orgName,
        managerName,
        trackingUrl,
        senderName: managerName,
        subject: 'Security Verification Required'
      }
    }))

  }

  // SMS

  else if (channel === 'sms') {

    results.push(await sendSMS({
      to: phone,
      message: `Security verification required: ${trackingUrl}`
    }))

  }

  // WHATSAPP

  else if (channel === 'whatsapp') {

    if (contentType === 'pdf' && content?.buffer) {

      results.push(await sendWhatsAppPDF({
        to: phone,
        pdfBuffer: content.buffer,
        filename: content.filename,
        caption: `Please review this document`
      }))

    } else {

      results.push(await sendWhatsAppText({
        to: phone,
        message: `Security alert. Verify immediately: ${trackingUrl}`
      }))
    }

  }

  // VOICE

  else if (channel === 'voice') {

    results.push(await sendVoiceCall({
      to: phone,
      employeeName: employee.displayName,
      managerName,
      orgName
    }))

  }

  // TELEGRAM

  else if (channel === 'telegram') {

    results.push(await sendTelegram({
      to: employee.telegramId,
      message: `Security alert: verify immediately ${trackingUrl}`
    }))

  }

  // SLACK

  else if (channel === 'slack') {

    results.push(await sendSlack({
      webhook: employee.slackWebhook,
      message: `Security alert — verify your account ${trackingUrl}`
    }))

  }

  return results

}

module.exports = {
  dispatchAttack,
  sendSMS,
  sendWhatsAppText,
  sendWhatsAppPDF,
  sendVoiceCall,
  sendTelegram,
  sendSlack
}