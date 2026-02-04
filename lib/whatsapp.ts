/**
 * Integración con WhatsApp Business API
 *
 * Puedes usar diferentes proveedores:
 * 1. WhatsApp Business API oficial (Meta)
 * 2. Twilio WhatsApp API
 * 3. Vonage WhatsApp API
 * 4. Infobip
 *
 * Este ejemplo usa la estructura para Twilio, pero se puede adaptar fácilmente
 */

interface WhatsAppMessage {
  to: string // Número de teléfono en formato internacional: +51999999999
  message: string
  mediaUrl?: string // Opcional: URL de imagen o archivo
}

interface WhatsAppResponse {
  success: boolean
  messageId?: string
  error?: string
}

export async function enviarWhatsApp(params: WhatsAppMessage): Promise<WhatsAppResponse> {
  try {
    // Validar número de teléfono
    if (!params.to.startsWith('+')) {
      throw new Error('El número de teléfono debe estar en formato internacional (+51999999999)')
    }

    // Configuración de WhatsApp Business API
    const provider = process.env.WHATSAPP_PROVIDER || 'twilio'

    switch (provider) {
      case 'twilio':
        return await enviarConTwilio(params)
      case 'meta':
        return await enviarConMeta(params)
      case 'vonage':
        return await enviarConVonage(params)
      default:
        // Modo simulación para desarrollo
        return await simularEnvio(params)
    }
  } catch (error) {
    console.error('Error enviando WhatsApp:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error desconocido'
    }
  }
}

/**
 * Enviar con Twilio WhatsApp API
 * Docs: https://www.twilio.com/docs/whatsapp/api
 */
async function enviarConTwilio(params: WhatsAppMessage): Promise<WhatsAppResponse> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const fromNumber = process.env.TWILIO_WHATSAPP_FROM // ej: whatsapp:+14155238886

  if (!accountSid || !authToken || !fromNumber) {
    throw new Error('Faltan credenciales de Twilio')
  }

  try {
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          'Authorization': 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64'),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          From: fromNumber,
          To: `whatsapp:${params.to}`,
          Body: params.message,
          ...(params.mediaUrl && { MediaUrl: params.mediaUrl }),
        }),
      }
    )

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.message || 'Error al enviar mensaje')
    }

    const data = await response.json()

    return {
      success: true,
      messageId: data.sid,
    }
  } catch (error) {
    console.error('Error Twilio:', error)
    throw error
  }
}

/**
 * Enviar con Meta WhatsApp Business API
 * Docs: https://developers.facebook.com/docs/whatsapp/cloud-api
 */
async function enviarConMeta(params: WhatsAppMessage): Promise<WhatsAppResponse> {
  const accessToken = process.env.META_WHATSAPP_TOKEN
  const phoneNumberId = process.env.META_WHATSAPP_PHONE_ID

  if (!accessToken || !phoneNumberId) {
    throw new Error('Faltan credenciales de Meta WhatsApp')
  }

  try {
    const response = await fetch(
      `https://graph.facebook.com/v18.0/${phoneNumberId}/messages`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: params.to.replace('+', ''),
          type: 'text',
          text: {
            body: params.message,
          },
        }),
      }
    )

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error?.message || 'Error al enviar mensaje')
    }

    const data = await response.json()

    return {
      success: true,
      messageId: data.messages[0].id,
    }
  } catch (error) {
    console.error('Error Meta:', error)
    throw error
  }
}

/**
 * Enviar con Vonage WhatsApp API
 * Docs: https://developer.vonage.com/en/messages/whatsapp/overview
 */
async function enviarConVonage(params: WhatsAppMessage): Promise<WhatsAppResponse> {
  const apiKey = process.env.VONAGE_API_KEY
  const apiSecret = process.env.VONAGE_API_SECRET
  const fromNumber = process.env.VONAGE_WHATSAPP_FROM

  if (!apiKey || !apiSecret || !fromNumber) {
    throw new Error('Faltan credenciales de Vonage')
  }

  try {
    const response = await fetch('https://messages-sandbox.nexmo.com/v1/messages', {
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + Buffer.from(`${apiKey}:${apiSecret}`).toString('base64'),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: {
          type: 'whatsapp',
          number: fromNumber,
        },
        to: {
          type: 'whatsapp',
          number: params.to,
        },
        message: {
          content: {
            type: 'text',
            text: params.message,
          },
        },
      }),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.title || 'Error al enviar mensaje')
    }

    const data = await response.json()

    return {
      success: true,
      messageId: data.message_uuid,
    }
  } catch (error) {
    console.error('Error Vonage:', error)
    throw error
  }
}

/**
 * Simular envío para desarrollo
 */
async function simularEnvio(params: WhatsAppMessage): Promise<WhatsAppResponse> {
  console.log('\n📱 SIMULACIÓN WhatsApp 📱')
  console.log('═══════════════════════════')
  console.log(`Para: ${params.to}`)
  console.log('Mensaje:')
  console.log('───────────────────────────')
  console.log(params.message)
  console.log('═══════════════════════════\n')

  // Simular delay de red
  await new Promise(resolve => setTimeout(resolve, 500))

  return {
    success: true,
    messageId: `sim_${Date.now()}`,
  }
}

/**
 * Plantilla de mensaje de confirmación
 */
export function crearMensajeConfirmacion(params: {
  nombre: string
  localNombre: string
  fecha: string
  hora?: string
  personas: number
  direccion?: string
}): string {
  return `
¡Hola ${params.nombre}! 👋

Tu reserva en *${params.localNombre}* ha sido confirmada ✅

📅 Fecha: ${params.fecha}
${params.hora ? `⏰ Hora: ${params.hora}` : ''}
👥 Personas: ${params.personas}
${params.direccion ? `📍 Dirección: ${params.direccion}` : ''}

¡Te esperamos!

_Si necesitas cancelar o modificar tu reserva, por favor contáctanos._
  `.trim()
}

/**
 * Plantilla de mensaje de recordatorio
 */
export function crearMensajeRecordatorio(params: {
  nombre: string
  localNombre: string
  fecha: string
  hora?: string
  personas: number
}): string {
  return `
Hola ${params.nombre}! 👋

Te recordamos tu reserva en *${params.localNombre}*:

📅 Mañana: ${params.fecha}
${params.hora ? `⏰ Hora: ${params.hora}` : ''}
👥 Personas: ${params.personas}

¡Nos vemos pronto! 🎉

_Si necesitas cancelar, por favor avísanos cuanto antes._
  `.trim()
}

/**
 * Plantilla de mensaje de cancelación
 */
export function crearMensajeCancelacion(params: {
  nombre: string
  localNombre: string
  fecha: string
}): string {
  return `
Hola ${params.nombre},

Tu reserva en *${params.localNombre}* para el ${params.fecha} ha sido cancelada.

Esperamos verte pronto! 😊

_Puedes hacer una nueva reserva cuando quieras._
  `.trim()
}
