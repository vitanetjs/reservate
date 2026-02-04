import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { auth } from "@/auth"
import { enviarEmail } from "@/lib/email"

// GET - Obtener lista de espera del local
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 })
    }

    const { slug } = await params
    const { searchParams } = new URL(request.url)
    const estado = searchParams.get("estado") || "ESPERANDO"

    const local = await prisma.local.findFirst({
      where: { slug, usuarioId: session.user.id },
    })

    if (!local) {
      return NextResponse.json({ error: "Local no encontrado" }, { status: 404 })
    }

    const listaEspera = await prisma.listaEspera.findMany({
      where: {
        localId: local.id,
        estado: estado === "TODOS" ? undefined : estado,
      },
      orderBy: { fechaDeseada: "asc" },
    })

    // Estadísticas
    const stats = await prisma.listaEspera.groupBy({
      by: ["estado"],
      where: { localId: local.id },
      _count: true,
    })

    return NextResponse.json({
      listaEspera,
      stats: stats.reduce((acc, s) => ({ ...acc, [s.estado]: s._count }), {}),
    })
  } catch (error) {
    console.error("Error obteniendo lista de espera:", error)
    return NextResponse.json({ error: "Error al obtener datos" }, { status: 500 })
  }
}

// POST - Notificar a alguien de la lista de espera
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 })
    }

    const { slug } = await params
    const body = await request.json()
    const { entradaId, accion } = body

    const local = await prisma.local.findFirst({
      where: { slug, usuarioId: session.user.id },
    })

    if (!local) {
      return NextResponse.json({ error: "Local no encontrado" }, { status: 404 })
    }

    const entrada = await prisma.listaEspera.findFirst({
      where: { id: entradaId, localId: local.id },
    })

    if (!entrada) {
      return NextResponse.json({ error: "Entrada no encontrada" }, { status: 404 })
    }

    if (accion === "notificar") {
      // Enviar email de notificación
      const baseUrl = process.env.NEXTAUTH_URL || "http://localhost:3006"
      const reservaUrl = `${baseUrl}/${local.slug}`

      const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #10B981 0%, #059669 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
    <h1 style="color: white; margin: 0;">¡Hay disponibilidad!</h1>
  </div>

  <div style="background: #f8fafc; padding: 30px; border: 1px solid #e2e8f0; border-top: none;">
    <p>Hola <strong>${entrada.nombre}</strong>,</p>

    <p>¡Buenas noticias! Ha habido una cancelación y ahora hay disponibilidad para la fecha que solicitaste en <strong>${local.nombre}</strong>.</p>

    <div style="background: #ecfdf5; border: 2px solid #10B981; border-radius: 8px; padding: 15px; margin: 20px 0;">
      <p style="margin: 0; font-size: 16px;">
        📅 <strong>Fecha:</strong> ${entrada.fechaDeseada.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}<br>
        👥 <strong>Personas:</strong> ${entrada.personas}
      </p>
    </div>

    <p><strong>¡Actúa rápido!</strong> Los espacios se llenan rápidamente.</p>

    <div style="text-align: center; margin: 30px 0;">
      <a href="${reservaUrl}" style="background: linear-gradient(135deg, #10B981 0%, #059669 100%); color: white; padding: 14px 30px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
        Reservar Ahora
      </a>
    </div>

    <p style="color: #64748b; font-size: 14px;">
      Si ya no necesitas la reserva, puedes ignorar este mensaje.
    </p>
  </div>

  <div style="background: #1e293b; padding: 15px; border-radius: 0 0 10px 10px; text-align: center;">
    <p style="color: #94a3b8; margin: 0; font-size: 12px;">
      ${local.nombre} - RESERVATE
    </p>
  </div>
</body>
</html>
`

      await enviarEmail({
        to: entrada.email,
        toName: entrada.nombre,
        subject: `¡Hay disponibilidad en ${local.nombre}!`,
        htmlContent: emailHtml,
      })

      // Actualizar estado
      await prisma.listaEspera.update({
        where: { id: entradaId },
        data: {
          estado: "NOTIFICADO",
          notificadoAt: new Date(),
        },
      })

      console.log(`[LISTA ESPERA] Notificado: ${entrada.email} para ${local.nombre}`)

      return NextResponse.json({
        success: true,
        message: "Notificación enviada correctamente",
      })
    }

    if (accion === "expirar") {
      await prisma.listaEspera.update({
        where: { id: entradaId },
        data: { estado: "EXPIRADO" },
      })

      return NextResponse.json({
        success: true,
        message: "Entrada marcada como expirada",
      })
    }

    if (accion === "convertir") {
      await prisma.listaEspera.update({
        where: { id: entradaId },
        data: { estado: "CONVERTIDO" },
      })

      return NextResponse.json({
        success: true,
        message: "Entrada marcada como convertida",
      })
    }

    return NextResponse.json({ error: "Acción no válida" }, { status: 400 })
  } catch (error) {
    console.error("Error en acción de lista de espera:", error)
    return NextResponse.json({ error: "Error al procesar" }, { status: 500 })
  }
}

// DELETE - Eliminar entrada de lista de espera
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 })
    }

    const { slug } = await params
    const { searchParams } = new URL(request.url)
    const entradaId = searchParams.get("id")

    if (!entradaId) {
      return NextResponse.json({ error: "ID requerido" }, { status: 400 })
    }

    const local = await prisma.local.findFirst({
      where: { slug, usuarioId: session.user.id },
    })

    if (!local) {
      return NextResponse.json({ error: "Local no encontrado" }, { status: 404 })
    }

    await prisma.listaEspera.deleteMany({
      where: { id: entradaId, localId: local.id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error eliminando de lista de espera:", error)
    return NextResponse.json({ error: "Error al eliminar" }, { status: 500 })
  }
}
