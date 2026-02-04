import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { z } from "zod"
import { startOfDay, endOfDay, parseISO } from "date-fns"
import { toZonedTime } from "date-fns-tz"
import { enviarWhatsApp, crearMensajeConfirmacion } from "@/lib/whatsapp"
import { enviarEmail, crearEmailConfirmacion, crearEmailNuevaReserva } from "@/lib/email"
import { createId } from "@paralleldrive/cuid2"

const reservaSchema = z.object({
  localSlug: z.string(),
  nombre: z.string().min(2, "El nombre debe tener al menos 2 caracteres"),
  email: z.string().email("Email invalido"),
  telefono: z.string().min(5, "Telefono invalido"),
  fecha: z.string(), // ISO string
  personas: z.number().min(1).max(50),
  notas: z.string().optional(),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const validacion = reservaSchema.safeParse(body)

    if (!validacion.success) {
      return NextResponse.json(
        { error: validacion.error.issues[0].message },
        { status: 400 }
      )
    }

    const { localSlug, nombre, email, telefono, fecha, personas, notas } = validacion.data

    // Obtener el local con datos del dueño
    const local = await prisma.local.findUnique({
      where: { slug: localSlug, activo: true },
      include: {
        usuario: {
          select: {
            email: true,
            nombre: true,
          },
        },
      },
    })

    if (!local) {
      return NextResponse.json(
        { error: "Local no encontrado" },
        { status: 404 }
      )
    }

    const config = local.configuracion as any

    // Parsear fecha
    const fechaReserva = parseISO(fecha)

    // Validar disponibilidad POR BLOQUE HORARIO
    // Extraer la hora de la reserva de las notas
    const horaReserva = notas?.split(" | ")[0]?.replace("Horario: ", "") || ""
    if (!horaReserva) {
      return NextResponse.json(
        { error: "No se pudo determinar el horario de la reserva" },
        { status: 400 }
      )
    }

    const [horaInicio, minInicio] = horaReserva.split(":").map(Number)

    // Calcular ventana de tiempo de esta reserva
    const duracionMinutos = config.duracionReservaMinutos || 120
    const inicioReservaMinutos = horaInicio * 60 + minInicio
    const finReservaMinutos = inicioReservaMinutos + duracionMinutos

    // Obtener todas las reservas confirmadas del mismo día
    const reservasExistentes = await prisma.reserva.findMany({
      where: {
        localId: local.id,
        fecha: fechaReserva,
        estado: "CONFIRMADA",
      },
    })

    // Filtrar solo las reservas que se superponen con este bloque horario
    const reservasSuperpuestas = reservasExistentes.filter((r) => {
      // Extraer hora de la reserva existente
      const notasExistente = r.notas || ""
      const horaMatch = notasExistente.match(/Horario: (\d{2}:\d{2})/)
      if (!horaMatch) return false

      const [hExist, mExist] = horaMatch[1].split(":").map(Number)
      const inicioExistenteMinutos = hExist * 60 + mExist
      const finExistenteMinutos = inicioExistenteMinutos + duracionMinutos

      // Verificar si hay superposición
      // Dos reservas se superponen si una empieza antes de que termine la otra
      return (
        (inicioReservaMinutos >= inicioExistenteMinutos &&
          inicioReservaMinutos < finExistenteMinutos) ||
        (inicioExistenteMinutos >= inicioReservaMinutos &&
          inicioExistenteMinutos < finReservaMinutos)
      )
    })

    // Calcular personas en este bloque específico
    const personasEnBloque = reservasSuperpuestas.reduce(
      (sum, r) => sum + r.personas,
      0
    )

    const capacidadMaxima = config.capacidadMaxima || 24
    const capacidadDisponible = capacidadMaxima - personasEnBloque

    if (capacidadDisponible < personas) {
      return NextResponse.json(
        {
          error: `No hay suficiente capacidad para el horario ${horaReserva}. Solo quedan ${capacidadDisponible} lugares disponibles en ese bloque.`,
        },
        { status: 400 }
      )
    }

    // Generar token único para cancelación
    const tokenCancelacion = createId()

    // Crear la reserva
    const reserva = await prisma.reserva.create({
      data: {
        localId: local.id,
        nombre,
        email,
        telefono,
        fecha: fechaReserva,
        personas,
        notas: notas || null,
        estado: "CONFIRMADA",
        tokenCancelacion,
      },
    })

    // Enviar notificaciones (WhatsApp + Email) - no bloqueante
    const fechaFormateada = new Date(reserva.fecha).toLocaleDateString("es-ES", {
      day: "numeric",
      month: "long",
      year: "numeric",
    })

    // WhatsApp
    try {
      const mensajeWA = crearMensajeConfirmacion({
        nombre: reserva.nombre,
        localNombre: local.nombre,
        fecha: fechaFormateada,
        hora: horaReserva,
        personas: reserva.personas,
        direccion: local.direccion || undefined,
      })

      await enviarWhatsApp({
        to: reserva.telefono,
        message: mensajeWA,
      })

      console.log(`✅ Confirmación WhatsApp enviada a ${reserva.telefono} (${reserva.nombre})`)
    } catch (whatsappError) {
      console.error("⚠️ Error enviando confirmación WhatsApp:", whatsappError)
    }

    // Email
    try {
      const { subject, html } = crearEmailConfirmacion({
        nombre: reserva.nombre,
        localNombre: local.nombre,
        fecha: fechaFormateada,
        hora: horaReserva,
        personas: reserva.personas,
        direccion: local.direccion || undefined,
        slug: local.slug,
        tokenCancelacion: reserva.tokenCancelacion || undefined,
      })

      await enviarEmail({
        to: reserva.email,
        toName: reserva.nombre,
        subject,
        htmlContent: html,
      })

      console.log(`✅ Confirmación Email enviada a ${reserva.email} (${reserva.nombre})`)
    } catch (emailError) {
      console.error("⚠️ Error enviando confirmación Email:", emailError)
    }

    // Notificación al dueño del local
    try {
      const { subject: subjectDueno, html: htmlDueno } = crearEmailNuevaReserva({
        nombreCliente: reserva.nombre,
        emailCliente: reserva.email,
        telefonoCliente: reserva.telefono,
        localNombre: local.nombre,
        fecha: fechaFormateada,
        hora: horaReserva,
        personas: reserva.personas,
        notas: reserva.notas?.replace(/Horario: \d{2}:\d{2} \| /, "") || undefined,
        slug: local.slug,
      })

      await enviarEmail({
        to: local.usuario.email,
        toName: local.usuario.nombre,
        subject: subjectDueno,
        htmlContent: htmlDueno,
      })

      console.log(`✅ Notificación enviada al dueño ${local.usuario.email}`)
    } catch (notifError) {
      console.error("⚠️ Error enviando notificación al dueño:", notifError)
    }

    return NextResponse.json(
      {
        message: "Reserva creada exitosamente",
        reserva: {
          id: reserva.id,
          nombre: reserva.nombre,
          fecha: reserva.fecha,
          personas: reserva.personas,
        },
      },
      { status: 201 }
    )
  } catch (error) {
    console.error("Error al crear reserva:", error)
    return NextResponse.json(
      { error: "Error al crear la reserva" },
      { status: 500 }
    )
  }
}

// GET - Obtener disponibilidad
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const localSlug = searchParams.get("local")
    const fechaParam = searchParams.get("fecha")
    const horaParam = searchParams.get("hora")

    if (!localSlug) {
      return NextResponse.json(
        { error: "Se requiere el parametro 'local'" },
        { status: 400 }
      )
    }

    const local = await prisma.local.findUnique({
      where: { slug: localSlug, activo: true },
    })

    if (!local) {
      return NextResponse.json(
        { error: "Local no encontrado" },
        { status: 404 }
      )
    }

    if (!fechaParam) {
      // Devolver configuracion del local sin fecha especifica
      return NextResponse.json({
        local: {
          nombre: local.nombre,
          slug: local.slug,
          configuracion: local.configuracion,
          timezone: local.timezone,
        },
      })
    }

    // Obtener disponibilidad para una fecha especifica
    const fecha = parseISO(fechaParam)
    const config = local.configuracion as any

    const reservasExistentes = await prisma.reserva.findMany({
      where: {
        localId: local.id,
        fecha,
        estado: "CONFIRMADA",
      },
    })

    // Si se especifica una hora, calcular disponibilidad para ese bloque
    if (horaParam) {
      const [horaInicio, minInicio] = horaParam.split(":").map(Number)
      const duracionMinutos = config.duracionReservaMinutos || 120
      const inicioReservaMinutos = horaInicio * 60 + minInicio
      const finReservaMinutos = inicioReservaMinutos + duracionMinutos

      // Filtrar reservas que se superponen con este bloque
      const reservasSuperpuestas = reservasExistentes.filter((r) => {
        const notasExistente = r.notas || ""
        const horaMatch = notasExistente.match(/Horario: (\d{2}:\d{2})/)
        if (!horaMatch) return false

        const [hExist, mExist] = horaMatch[1].split(":").map(Number)
        const inicioExistenteMinutos = hExist * 60 + mExist
        const finExistenteMinutos = inicioExistenteMinutos + duracionMinutos

        return (
          (inicioReservaMinutos >= inicioExistenteMinutos &&
            inicioReservaMinutos < finExistenteMinutos) ||
          (inicioExistenteMinutos >= inicioReservaMinutos &&
            inicioExistenteMinutos < finReservaMinutos)
        )
      })

      const personasEnBloque = reservasSuperpuestas.reduce(
        (sum, r) => sum + r.personas,
        0
      )

      return NextResponse.json({
        local: {
          nombre: local.nombre,
          slug: local.slug,
          configuracion: local.configuracion,
          timezone: local.timezone,
        },
        disponibilidad: {
          capacidadMaxima: config.capacidadMaxima,
          personasReservadas: personasEnBloque,
          personasDisponibles: config.capacidadMaxima - personasEnBloque,
          bloque: horaParam,
        },
      })
    }

    // Sin hora específica, devolver totales del día (legacy)
    const personasReservadas = reservasExistentes.reduce(
      (sum, r) => sum + r.personas,
      0
    )

    return NextResponse.json({
      local: {
        nombre: local.nombre,
        slug: local.slug,
        configuracion: local.configuracion,
        timezone: local.timezone,
      },
      disponibilidad: {
        capacidadMaxima: config.capacidadMaxima,
        personasReservadas,
        personasDisponibles: config.capacidadMaxima - personasReservadas,
      },
    })
  } catch (error) {
    console.error("Error al obtener disponibilidad:", error)
    return NextResponse.json(
      { error: "Error al obtener disponibilidad" },
      { status: 500 }
    )
  }
}
