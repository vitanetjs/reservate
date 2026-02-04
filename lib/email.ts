/**
 * Integración con Mailjet para envío de emails
 * Docs: https://dev.mailjet.com/email/guides/
 */

interface EmailParams {
  to: string
  toName: string
  subject: string
  htmlContent: string
  textContent?: string
}

interface EmailResponse {
  success: boolean
  messageId?: string
  error?: string
}

export async function enviarEmail(params: EmailParams): Promise<EmailResponse> {
  try {
    const apiKey = process.env.MAILJET_API_KEY
    const secretKey = process.env.MAILJET_SECRET_KEY
    const fromEmail = process.env.MAILJET_FROM_EMAIL || 'noreply@reservate.app'
    const fromName = process.env.MAILJET_FROM_NAME || 'RESERVATE'

    // Si no hay credenciales, simular envío
    if (!apiKey || !secretKey) {
      return await simularEnvioEmail(params)
    }

    // Enviar con Mailjet
    const response = await fetch('https://api.mailjet.com/v3.1/send', {
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + Buffer.from(`${apiKey}:${secretKey}`).toString('base64'),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        Messages: [
          {
            From: {
              Email: fromEmail,
              Name: fromName,
            },
            To: [
              {
                Email: params.to,
                Name: params.toName,
              },
            ],
            Subject: params.subject,
            TextPart: params.textContent || params.htmlContent.replace(/<[^>]*>/g, ''),
            HTMLPart: params.htmlContent,
          },
        ],
      }),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.ErrorMessage || 'Error al enviar email')
    }

    const data = await response.json()
    const messageId = data.Messages[0]?.To[0]?.MessageID

    console.log(`✅ Email enviado a ${params.to}`)

    return {
      success: true,
      messageId: messageId?.toString(),
    }
  } catch (error) {
    console.error('Error enviando email:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error desconocido',
    }
  }
}

/**
 * Simular envío para desarrollo
 */
async function simularEnvioEmail(params: EmailParams): Promise<EmailResponse> {
  console.log('\n📧 SIMULACIÓN EMAIL 📧')
  console.log('═══════════════════════════')
  console.log(`Para: ${params.to} (${params.toName})`)
  console.log(`Asunto: ${params.subject}`)
  console.log('Contenido HTML:')
  console.log('───────────────────────────')
  console.log(params.htmlContent)
  console.log('═══════════════════════════\n')

  return {
    success: true,
    messageId: `sim_email_${Date.now()}`,
  }
}

/**
 * Plantilla HTML para email de confirmación
 */
export function crearEmailConfirmacion(params: {
  nombre: string
  localNombre: string
  fecha: string
  hora?: string
  personas: number
  direccion?: string
  slug: string
  tokenCancelacion?: string
}): { subject: string; html: string } {
  const subject = `✅ Confirmación de Reserva - ${params.localNombre}`

  // URL base para el link de cancelación
  const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3006'
  const cancelacionUrl = params.tokenCancelacion
    ? `${baseUrl}/cancelar/${params.tokenCancelacion}`
    : null

  const html = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Confirmación de Reserva</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
    <h1 style="color: white; margin: 0; font-size: 28px;">🍽️ RESERVATE</h1>
    <p style="color: white; margin: 10px 0 0 0; font-size: 16px;">Tu reserva ha sido confirmada</p>
  </div>

  <div style="background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px;">
    <h2 style="color: #667eea; margin-top: 0;">¡Hola ${params.nombre}! 👋</h2>

    <p style="font-size: 16px;">Tu reserva en <strong>${params.localNombre}</strong> ha sido confirmada exitosamente.</p>

    <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea;">
      <h3 style="margin-top: 0; color: #667eea;">📋 Detalles de tu Reserva</h3>

      <table style="width: 100%; border-collapse: collapse;">
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #e9ecef;">
            <strong>📅 Fecha:</strong>
          </td>
          <td style="padding: 10px 0; border-bottom: 1px solid #e9ecef; text-align: right;">
            ${params.fecha}
          </td>
        </tr>
        ${params.hora ? `
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #e9ecef;">
            <strong>⏰ Hora:</strong>
          </td>
          <td style="padding: 10px 0; border-bottom: 1px solid #e9ecef; text-align: right;">
            ${params.hora}
          </td>
        </tr>
        ` : ''}
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #e9ecef;">
            <strong>👥 Personas:</strong>
          </td>
          <td style="padding: 10px 0; border-bottom: 1px solid #e9ecef; text-align: right;">
            ${params.personas}
          </td>
        </tr>
        ${params.direccion ? `
        <tr>
          <td style="padding: 10px 0;">
            <strong>📍 Dirección:</strong>
          </td>
          <td style="padding: 10px 0; text-align: right;">
            ${params.direccion}
          </td>
        </tr>
        ` : ''}
      </table>
    </div>

    <div style="background: #e7f3ff; padding: 15px; border-radius: 8px; margin: 20px 0;">
      <p style="margin: 0; font-size: 14px; color: #0066cc;">
        <strong>💡 Recordatorio:</strong> Te enviaremos un recordatorio 24 horas antes de tu reserva.
      </p>
    </div>

    ${cancelacionUrl ? `
    <div style="background: #fff8e7; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #ffc107;">
      <p style="margin: 0 0 10px 0; font-size: 14px; color: #856404;">
        <strong>¿Necesitas cancelar?</strong>
      </p>
      <a href="${cancelacionUrl}" style="display: inline-block; background: #dc3545; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; font-size: 14px;">
        Cancelar mi reserva
      </a>
    </div>
    ` : `
    <p style="font-size: 14px; color: #666; margin-top: 30px;">
      Si necesitas cancelar o modificar tu reserva, por favor contáctanos lo antes posible.
    </p>
    `}

    <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #dee2e6;">
      <p style="color: #888; font-size: 12px; margin: 5px 0;">
        Este email fue enviado por <strong>RESERVATE</strong>
      </p>
      <p style="color: #888; font-size: 12px; margin: 5px 0;">
        Sistema de gestión de reservas profesional
      </p>
    </div>
  </div>
</body>
</html>
  `.trim()

  return { subject, html }
}

/**
 * Plantilla HTML para email de notificación al dueño (nueva reserva)
 */
export function crearEmailNuevaReserva(params: {
  nombreCliente: string
  emailCliente: string
  telefonoCliente: string
  localNombre: string
  fecha: string
  hora?: string
  personas: number
  notas?: string
  slug: string
}): { subject: string; html: string } {
  const subject = `🆕 Nueva Reserva - ${params.localNombre}`

  const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3006'
  const dashboardUrl = `${baseUrl}/dashboard/locales/${params.slug}`

  const html = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Nueva Reserva</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
    <h1 style="color: white; margin: 0; font-size: 28px;">🎉 Nueva Reserva!</h1>
    <p style="color: white; margin: 10px 0 0 0; font-size: 16px;">Tienes una nueva reserva en ${params.localNombre}</p>
  </div>

  <div style="background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px;">
    <div style="background: white; padding: 20px; border-radius: 8px; margin: 0 0 20px 0; border-left: 4px solid #11998e;">
      <h3 style="margin-top: 0; color: #11998e;">📋 Datos del Cliente</h3>

      <table style="width: 100%; border-collapse: collapse;">
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #e9ecef;">
            <strong>👤 Nombre:</strong>
          </td>
          <td style="padding: 10px 0; border-bottom: 1px solid #e9ecef; text-align: right;">
            ${params.nombreCliente}
          </td>
        </tr>
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #e9ecef;">
            <strong>📧 Email:</strong>
          </td>
          <td style="padding: 10px 0; border-bottom: 1px solid #e9ecef; text-align: right;">
            <a href="mailto:${params.emailCliente}" style="color: #11998e;">${params.emailCliente}</a>
          </td>
        </tr>
        <tr>
          <td style="padding: 10px 0;">
            <strong>📱 Teléfono:</strong>
          </td>
          <td style="padding: 10px 0; text-align: right;">
            <a href="tel:${params.telefonoCliente}" style="color: #11998e;">${params.telefonoCliente}</a>
          </td>
        </tr>
      </table>
    </div>

    <div style="background: white; padding: 20px; border-radius: 8px; margin: 0 0 20px 0; border-left: 4px solid #667eea;">
      <h3 style="margin-top: 0; color: #667eea;">📅 Detalles de la Reserva</h3>

      <table style="width: 100%; border-collapse: collapse;">
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #e9ecef;">
            <strong>📅 Fecha:</strong>
          </td>
          <td style="padding: 10px 0; border-bottom: 1px solid #e9ecef; text-align: right;">
            ${params.fecha}
          </td>
        </tr>
        ${params.hora ? `
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #e9ecef;">
            <strong>⏰ Hora:</strong>
          </td>
          <td style="padding: 10px 0; border-bottom: 1px solid #e9ecef; text-align: right;">
            ${params.hora}
          </td>
        </tr>
        ` : ''}
        <tr>
          <td style="padding: 10px 0;">
            <strong>👥 Personas:</strong>
          </td>
          <td style="padding: 10px 0; text-align: right;">
            ${params.personas}
          </td>
        </tr>
      </table>
    </div>

    <div style="text-align: center; margin-top: 20px;">
      <a href="${dashboardUrl}" style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px;">
        Ver en Dashboard
      </a>
    </div>

    <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #dee2e6;">
      <p style="color: #888; font-size: 12px; margin: 5px 0;">
        Este email fue enviado por <strong>RESERVATE</strong>
      </p>
    </div>
  </div>
</body>
</html>
  `.trim()

  return { subject, html }
}

/**
 * Plantilla HTML para email de recordatorio
 */
export function crearEmailRecordatorio(params: {
  nombre: string
  localNombre: string
  fecha: string
  hora?: string
  personas: number
}): { subject: string; html: string } {
  const subject = `⏰ Recordatorio: Tu reserva es mañana - ${params.localNombre}`

  const html = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Recordatorio de Reserva</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
    <h1 style="color: white; margin: 0; font-size: 28px;">⏰ Recordatorio</h1>
    <p style="color: white; margin: 10px 0 0 0; font-size: 16px;">Tu reserva es mañana</p>
  </div>

  <div style="background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px;">
    <h2 style="color: #f5576c; margin-top: 0;">¡Hola ${params.nombre}! 👋</h2>

    <p style="font-size: 16px;">Te recordamos que tienes una reserva <strong>mañana</strong> en <strong>${params.localNombre}</strong>.</p>

    <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #f5576c;">
      <h3 style="margin-top: 0; color: #f5576c;">📋 Detalles de tu Reserva</h3>

      <table style="width: 100%; border-collapse: collapse;">
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #e9ecef;">
            <strong>📅 Fecha:</strong>
          </td>
          <td style="padding: 10px 0; border-bottom: 1px solid #e9ecef; text-align: right;">
            Mañana, ${params.fecha}
          </td>
        </tr>
        ${params.hora ? `
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #e9ecef;">
            <strong>⏰ Hora:</strong>
          </td>
          <td style="padding: 10px 0; border-bottom: 1px solid #e9ecef; text-align: right;">
            ${params.hora}
          </td>
        </tr>
        ` : ''}
        <tr>
          <td style="padding: 10px 0;">
            <strong>👥 Personas:</strong>
          </td>
          <td style="padding: 10px 0; text-align: right;">
            ${params.personas}
          </td>
        </tr>
      </table>
    </div>

    <div style="background: #fff3cd; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #ffc107;">
      <p style="margin: 0; font-size: 14px; color: #856404;">
        <strong>⚠️ Importante:</strong> Si necesitas cancelar, por favor avísanos cuanto antes.
      </p>
    </div>

    <div style="text-align: center; margin-top: 30px;">
      <p style="font-size: 18px; margin: 0;">
        ¡Nos vemos mañana! 🎉
      </p>
    </div>

    <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #dee2e6;">
      <p style="color: #888; font-size: 12px; margin: 5px 0;">
        Este email fue enviado por <strong>RESERVATE</strong>
      </p>
      <p style="color: #888; font-size: 12px; margin: 5px 0;">
        Sistema de gestión de reservas profesional
      </p>
    </div>
  </div>
</body>
</html>
  `.trim()

  return { subject, html }
}
