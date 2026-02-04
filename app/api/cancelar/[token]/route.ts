import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// GET - Obtener información de la reserva por token
export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params

    const reserva = await prisma.reserva.findUnique({
      where: { tokenCancelacion: token },
      include: {
        local: {
          select: {
            nombre: true,
            slug: true,
          },
        },
      },
    })

    if (!reserva) {
      return NextResponse.json(
        { error: "Reserva no encontrada" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      reserva: {
        id: reserva.id,
        nombre: reserva.nombre,
        email: reserva.email,
        fecha: reserva.fecha,
        personas: reserva.personas,
        estado: reserva.estado,
        notas: reserva.notas,
        local: reserva.local,
      },
    })
  } catch (error) {
    console.error("Error al obtener reserva:", error)
    return NextResponse.json(
      { error: "Error al obtener la reserva" },
      { status: 500 }
    )
  }
}

// POST - Cancelar la reserva
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params

    const reserva = await prisma.reserva.findUnique({
      where: { tokenCancelacion: token },
      include: {
        local: {
          select: {
            nombre: true,
            slug: true,
          },
        },
      },
    })

    if (!reserva) {
      return NextResponse.json(
        { error: "Reserva no encontrada" },
        { status: 404 }
      )
    }

    if (reserva.estado === "CANCELADA") {
      return NextResponse.json(
        { error: "Esta reserva ya fue cancelada" },
        { status: 400 }
      )
    }

    // Verificar que la fecha no haya pasado
    if (new Date(reserva.fecha) < new Date()) {
      return NextResponse.json(
        { error: "No se puede cancelar una reserva pasada" },
        { status: 400 }
      )
    }

    // Cancelar la reserva
    await prisma.reserva.update({
      where: { id: reserva.id },
      data: { estado: "CANCELADA" },
    })

    console.log(`✅ Reserva ${reserva.id} cancelada por el cliente ${reserva.nombre}`)

    return NextResponse.json({
      message: "Reserva cancelada exitosamente",
      reserva: {
        id: reserva.id,
        nombre: reserva.nombre,
        estado: "CANCELADA",
      },
    })
  } catch (error) {
    console.error("Error al cancelar reserva:", error)
    return NextResponse.json(
      { error: "Error al cancelar la reserva" },
      { status: 500 }
    )
  }
}
