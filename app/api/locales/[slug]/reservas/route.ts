import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { auth } from "@/auth"

export async function GET(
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

    const reservas = await prisma.reserva.findMany({
      where: {
        localId: local.id,
      },
      orderBy: {
        fecha: "desc",
      },
    })

    return NextResponse.json({ reservas })
  } catch (error) {
    console.error("Error al obtener reservas:", error)
    return NextResponse.json(
      { error: "Error al obtener reservas" },
      { status: 500 }
    )
  }
}
