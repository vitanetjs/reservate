import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { addDays, subHours, startOfDay, endOfDay } from "date-fns"
import { enviarWhatsApp, crearMensajeRecordatorio } from "@/lib/whatsapp"
import { enviarEmail, crearEmailRecordatorio } from "@/lib/email"

// Esta función debe ser llamada por un cron job cada hora
// Por ahora, se puede llamar manualmente o configurar con Vercel Cron
export async function GET(request: Request) {
  try {
    // Verificar token de seguridad (recomendado para producción)
    const authHeader = request.headers.get("authorization")
    const cronSecret = process.env.CRON_SECRET || "dev-secret-123"

    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { error: "No autorizado" },
        { status: 401 }
      )
    }

    // Buscar reservas confirmadas para mañana que no han recibido recordatorio
    const manana = addDays(new Date(), 1)
    const inicioManana = startOfDay(manana)
    const finManana = endOfDay(manana)

    const reservasParaRecordar = await prisma.reserva.findMany({
      where: {
        fecha: {
          gte: inicioManana,
          lte: finManana,
        },
        estado: "CONFIRMADA",
        recordatorioEnviado: false,
      },
      include: {
        local: true,
      },
    })

    console.log(`Encontradas ${reservasParaRecordar.length} reservas para enviar recordatorio`)

    const resultados = []

    for (const reserva of reservasParaRecordar) {
      try {
        // Extraer la hora de las notas
        const hora = reserva.notas?.split(" | ")[0]?.replace("Horario: ", "")

        // Crear mensaje usando la plantilla
        const mensaje = crearMensajeRecordatorio({
          nombre: reserva.nombre,
          localNombre: reserva.local.nombre,
          fecha: new Date(reserva.fecha).toLocaleDateString("es-ES", {
            day: "numeric",
            month: "long",
            year: "numeric",
          }),
          hora,
          personas: reserva.personas,
        })

        // Enviar WhatsApp
        const resultadoWhatsApp = await enviarWhatsApp({
          to: reserva.telefono,
          message: mensaje,
        })

        // Enviar Email
        const { subject, html } = crearEmailRecordatorio({
          nombre: reserva.nombre,
          localNombre: reserva.local.nombre,
          fecha: new Date(reserva.fecha).toLocaleDateString("es-ES", {
            day: "numeric",
            month: "long",
            year: "numeric",
          }),
          hora,
          personas: reserva.personas,
        })

        const resultadoEmail = await enviarEmail({
          to: reserva.email,
          toName: reserva.nombre,
          subject,
          htmlContent: html,
        })

        console.log(`✅ Recordatorio WhatsApp: ${resultadoWhatsApp.success ? 'enviado' : 'falló'} - Email: ${resultadoEmail.success ? 'enviado' : 'falló'} (${reserva.nombre})`)

        // Marcar como enviado
        await prisma.reserva.update({
          where: { id: reserva.id },
          data: {
            recordatorioEnviado: true,
            recordatorioEnviadoAt: new Date(),
          },
        })

        resultados.push({
          id: reserva.id,
          nombre: reserva.nombre,
          telefono: reserva.telefono,
          email: reserva.email,
          local: reserva.local.nombre,
          status: "enviado",
          messageId: resultadoWhatsApp.messageId,
        })
      } catch (error) {
        console.error(`❌ Error enviando recordatorio a ${reserva.email}:`, error)
        resultados.push({
          id: reserva.id,
          nombre: reserva.nombre,
          telefono: reserva.telefono,
          email: reserva.email,
          status: "error",
          error: error instanceof Error ? error.message : "Error desconocido",
        })
      }
    }

    return NextResponse.json({
      message: `Procesadas ${reservasParaRecordar.length} reservas`,
      resultados,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("Error procesando recordatorios:", error)
    return NextResponse.json(
      { error: "Error procesando recordatorios" },
      { status: 500 }
    )
  }
}

// POST - Enviar recordatorio manual para una reserva específica
export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { reservaId } = body

    if (!reservaId) {
      return NextResponse.json(
        { error: "Se requiere reservaId" },
        { status: 400 }
      )
    }

    const reserva = await prisma.reserva.findUnique({
      where: { id: reservaId },
      include: { local: true },
    })

    if (!reserva) {
      return NextResponse.json(
        { error: "Reserva no encontrada" },
        { status: 404 }
      )
    }

    if (reserva.estado !== "CONFIRMADA") {
      return NextResponse.json(
        { error: "Solo se pueden enviar recordatorios a reservas confirmadas" },
        { status: 400 }
      )
    }

    // Extraer la hora de las notas
    const hora = reserva.notas?.split(" | ")[0]?.replace("Horario: ", "")

    // Crear mensaje usando la plantilla
    const mensaje = crearMensajeRecordatorio({
      nombre: reserva.nombre,
      localNombre: reserva.local.nombre,
      fecha: new Date(reserva.fecha).toLocaleDateString("es-ES", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
      hora,
      personas: reserva.personas,
    })

    // Enviar WhatsApp
    const resultadoWhatsApp = await enviarWhatsApp({
      to: reserva.telefono,
      message: mensaje,
    })

    if (!resultadoWhatsApp.success) {
      throw new Error(resultadoWhatsApp.error || "Error enviando WhatsApp")
    }

    console.log(`✅ Recordatorio manual enviado a ${reserva.telefono} (${reserva.nombre})`)

    // Marcar como enviado
    await prisma.reserva.update({
      where: { id: reservaId },
      data: {
        recordatorioEnviado: true,
        recordatorioEnviadoAt: new Date(),
      },
    })

    return NextResponse.json({
      message: "Recordatorio enviado exitosamente por WhatsApp",
      reserva: {
        id: reserva.id,
        nombre: reserva.nombre,
        telefono: reserva.telefono,
        email: reserva.email,
      },
      whatsapp: {
        messageId: resultadoWhatsApp.messageId,
      },
    })
  } catch (error) {
    console.error("Error enviando recordatorio:", error)
    return NextResponse.json(
      { error: "Error enviando recordatorio" },
      { status: 500 }
    )
  }
}
