import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import bcrypt from "bcryptjs"
import { z } from "zod"

const resetSchema = z.object({
  token: z.string().min(1, "Token requerido"),
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres"),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const validacion = resetSchema.safeParse(body)

    if (!validacion.success) {
      return NextResponse.json(
        { error: validacion.error.issues[0].message },
        { status: 400 }
      )
    }

    const { token, password } = validacion.data

    // Buscar usuario con el token válido y no expirado
    const usuario = await prisma.usuario.findFirst({
      where: {
        resetToken: token,
        resetTokenExpiry: {
          gt: new Date(),
        },
      },
    })

    if (!usuario) {
      return NextResponse.json(
        { error: "El enlace ha expirado o no es válido. Solicita uno nuevo." },
        { status: 400 }
      )
    }

    // Hashear la nueva contraseña
    const hashedPassword = await bcrypt.hash(password, 10)

    // Actualizar contraseña y limpiar token
    await prisma.usuario.update({
      where: { id: usuario.id },
      data: {
        password: hashedPassword,
        resetToken: null,
        resetTokenExpiry: null,
      },
    })

    console.log(`[RESET PASSWORD] Contraseña actualizada para ${usuario.email}`)

    return NextResponse.json({
      message: "Contraseña actualizada exitosamente. Ya puedes iniciar sesión.",
    })
  } catch (error) {
    console.error("Error en reset-password:", error)
    return NextResponse.json(
      { error: "Error al actualizar la contraseña" },
      { status: 500 }
    )
  }
}

// GET para validar si el token es válido
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const token = searchParams.get("token")

    if (!token) {
      return NextResponse.json(
        { valid: false, error: "Token no proporcionado" },
        { status: 400 }
      )
    }

    const usuario = await prisma.usuario.findFirst({
      where: {
        resetToken: token,
        resetTokenExpiry: {
          gt: new Date(),
        },
      },
      select: {
        email: true,
        nombre: true,
      },
    })

    if (!usuario) {
      return NextResponse.json(
        { valid: false, error: "El enlace ha expirado o no es válido" },
        { status: 400 }
      )
    }

    return NextResponse.json({
      valid: true,
      email: usuario.email,
      nombre: usuario.nombre,
    })
  } catch (error) {
    console.error("Error validando token:", error)
    return NextResponse.json(
      { valid: false, error: "Error al validar el token" },
      { status: 500 }
    )
  }
}
