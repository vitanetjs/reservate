import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { auth } from "@/auth"

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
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

    const local = await prisma.local.findFirst({
      where: {
        slug,
        usuarioId: usuario.id,
      },
    })

    if (!local) {
      return NextResponse.json(
        { error: "Local no encontrado" },
        { status: 404 }
      )
    }

    const body = await request.json()
    const { configuracion } = body

    if (!configuracion) {
      return NextResponse.json(
        { error: "Se requiere configuracion" },
        { status: 400 }
      )
    }

    // Actualizar configuracion
    const localActualizado = await prisma.local.update({
      where: { id: local.id },
      data: {
        configuracion: configuracion
      }
    })

    return NextResponse.json({
      message: "Configuracion actualizada exitosamente",
      local: localActualizado
    })
  } catch (error) {
    console.error("Error al actualizar configuracion:", error)
    return NextResponse.json(
      { error: "Error al actualizar configuracion" },
      { status: 500 }
    )
  }
}
