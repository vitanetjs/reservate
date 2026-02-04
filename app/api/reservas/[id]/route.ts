import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { auth } from "@/auth"

// PATCH - Actualizar estado de reserva
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await auth()

    if (!session?.user?.email) {
      return NextResponse.json(
        { error: "No autorizado" },
        { status: 401 }
      )
    }

    const usuario = await prisma.usuario.findUnique({
      where: { email: session.user.email },
    })

    if (!usuario) {
      return NextResponse.json(
        { error: "Usuario no encontrado" },
        { status: 404 }
      )
    }

    const body = await request.json()
    const { estado, noShow } = body

    // Validar que al menos uno de los campos está presente
    if (estado === undefined && noShow === undefined) {
      return NextResponse.json(
        { error: "Debe proporcionar estado o noShow" },
        { status: 400 }
      )
    }

    // Validar estado si está presente
    if (estado !== undefined && !["CONFIRMADA", "CANCELADA"].includes(estado)) {
      return NextResponse.json(
        { error: "Estado invalido" },
        { status: 400 }
      )
    }

    // Validar noShow si está presente
    if (noShow !== undefined && typeof noShow !== "boolean") {
      return NextResponse.json(
        { error: "noShow debe ser booleano" },
        { status: 400 }
      )
    }

    // Verificar que la reserva pertenece a un local del usuario
    const reserva = await prisma.reserva.findUnique({
      where: { id },
      include: { local: true },
    })

    if (!reserva) {
      return NextResponse.json(
        { error: "Reserva no encontrada" },
        { status: 404 }
      )
    }

    if (reserva.local.usuarioId !== usuario.id) {
      return NextResponse.json(
        { error: "No autorizado" },
        { status: 403 }
      )
    }

    // Preparar datos para actualización
    const updateData: { estado?: string; noShow?: boolean } = {}
    if (estado !== undefined) updateData.estado = estado
    if (noShow !== undefined) updateData.noShow = noShow

    // Actualizar reserva
    const reservaActualizada = await prisma.reserva.update({
      where: { id },
      data: updateData,
    })

    return NextResponse.json({
      message: "Estado actualizado exitosamente",
      reserva: reservaActualizada,
    })
  } catch (error) {
    console.error("Error al actualizar reserva:", error)
    return NextResponse.json(
      { error: "Error al actualizar reserva" },
      { status: 500 }
    )
  }
}
