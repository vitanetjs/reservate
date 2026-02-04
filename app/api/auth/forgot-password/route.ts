import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { createId } from "@paralleldrive/cuid2"
import { enviarEmail } from "@/lib/email"

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { email } = body

    if (!email) {
      return NextResponse.json(
        { error: "El email es requerido" },
        { status: 400 }
      )
    }

    // Buscar usuario
    const usuario = await prisma.usuario.findUnique({
      where: { email: email.toLowerCase() },
    })

    // Siempre responder lo mismo para no revelar si el email existe
    const mensajeExito = {
      message: "Si el email existe, recibirás un enlace para restablecer tu contraseña",
    }

    if (!usuario) {
      // No revelar que el email no existe
      return NextResponse.json(mensajeExito)
    }

    // Generar token único
    const resetToken = createId()
    const resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000) // 1 hora

    // Guardar token en la BD
    await prisma.usuario.update({
      where: { id: usuario.id },
      data: {
        resetToken,
        resetTokenExpiry,
      },
    })

    // Generar URL de reset
    const baseUrl = process.env.NEXTAUTH_URL || "http://localhost:3006"
    const resetUrl = `${baseUrl}/auth/reset-password?token=${resetToken}`

    // Enviar email
    const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #3B82F6 0%, #6366F1 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
    <h1 style="color: white; margin: 0; font-size: 28px;">RESERVATE</h1>
    <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0;">Recuperación de Contraseña</p>
  </div>

  <div style="background: #f8fafc; padding: 30px; border: 1px solid #e2e8f0; border-top: none;">
    <p style="font-size: 16px; margin-bottom: 20px;">Hola <strong>${usuario.nombre}</strong>,</p>

    <p style="margin-bottom: 20px;">Recibimos una solicitud para restablecer la contraseña de tu cuenta. Si no realizaste esta solicitud, puedes ignorar este correo.</p>

    <div style="text-align: center; margin: 30px 0;">
      <a href="${resetUrl}" style="background: linear-gradient(135deg, #3B82F6 0%, #6366F1 100%); color: white; padding: 14px 30px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block; font-size: 16px;">
        Restablecer Contraseña
      </a>
    </div>

    <p style="color: #64748b; font-size: 14px; margin-top: 20px;">
      Este enlace expirará en <strong>1 hora</strong>.
    </p>

    <p style="color: #64748b; font-size: 14px;">
      Si el botón no funciona, copia y pega este enlace en tu navegador:
    </p>
    <p style="background: #e2e8f0; padding: 10px; border-radius: 4px; font-size: 12px; word-break: break-all;">
      ${resetUrl}
    </p>
  </div>

  <div style="background: #1e293b; padding: 20px; border-radius: 0 0 10px 10px; text-align: center;">
    <p style="color: #94a3b8; margin: 0; font-size: 12px;">
      © ${new Date().getFullYear()} RESERVATE - Sistema de Reservas
    </p>
  </div>
</body>
</html>
`

    await enviarEmail({
      to: usuario.email,
      toName: usuario.nombre,
      subject: "Recupera tu contraseña - RESERVATE",
      htmlContent: emailHtml,
    })

    console.log(`[RESET PASSWORD] Token generado para ${usuario.email}: ${resetUrl}`)

    return NextResponse.json(mensajeExito)
  } catch (error) {
    console.error("Error en forgot-password:", error)
    return NextResponse.json(
      { error: "Error al procesar la solicitud" },
      { status: 500 }
    )
  }
}
