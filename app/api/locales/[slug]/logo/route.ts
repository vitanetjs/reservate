import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { auth } from "@/auth"
import { writeFile, unlink } from "fs/promises"
import { join } from "path"
import { existsSync } from "fs"

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"]
const MAX_SIZE = 5 * 1024 * 1024 // 5MB

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "No autorizado" },
        { status: 401 }
      )
    }

    const { slug } = await params

    // Verificar que el local pertenece al usuario
    const local = await prisma.local.findFirst({
      where: {
        slug,
        usuarioId: session.user.id,
      },
    })

    if (!local) {
      return NextResponse.json(
        { error: "Local no encontrado" },
        { status: 404 }
      )
    }

    const formData = await request.formData()
    const file = formData.get("logo") as File | null

    if (!file) {
      return NextResponse.json(
        { error: "No se proporcionó archivo" },
        { status: 400 }
      )
    }

    // Validar tipo de archivo
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Tipo de archivo no permitido. Use JPG, PNG, WebP o SVG" },
        { status: 400 }
      )
    }

    // Validar tamaño
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: "El archivo es muy grande. Máximo 5MB" },
        { status: 400 }
      )
    }

    // Generar nombre único
    const extension = file.name.split(".").pop() || "png"
    const fileName = `${local.slug}-${Date.now()}.${extension}`
    const filePath = join(process.cwd(), "public", "logos", fileName)

    // Leer el archivo como buffer
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    // Guardar archivo
    await writeFile(filePath, buffer)

    // Actualizar la configuración del local con la URL del logo
    const config = (local.configuracion as any) || {}
    const oldLogo = config.logo

    // Si había un logo anterior, intentar eliminarlo
    if (oldLogo) {
      const oldPath = join(process.cwd(), "public", oldLogo)
      if (existsSync(oldPath)) {
        try {
          await unlink(oldPath)
        } catch (e) {
          console.log("No se pudo eliminar logo anterior:", e)
        }
      }
    }

    // Actualizar configuración
    await prisma.local.update({
      where: { id: local.id },
      data: {
        configuracion: {
          ...config,
          logo: `/logos/${fileName}`,
        },
      },
    })

    return NextResponse.json({
      success: true,
      logo: `/logos/${fileName}`,
      message: "Logo actualizado correctamente",
    })
  } catch (error) {
    console.error("Error subiendo logo:", error)
    return NextResponse.json(
      { error: "Error al subir el logo" },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "No autorizado" },
        { status: 401 }
      )
    }

    const { slug } = await params

    // Verificar que el local pertenece al usuario
    const local = await prisma.local.findFirst({
      where: {
        slug,
        usuarioId: session.user.id,
      },
    })

    if (!local) {
      return NextResponse.json(
        { error: "Local no encontrado" },
        { status: 404 }
      )
    }

    const config = (local.configuracion as any) || {}

    if (config.logo) {
      // Eliminar archivo
      const logoPath = join(process.cwd(), "public", config.logo)
      if (existsSync(logoPath)) {
        await unlink(logoPath)
      }

      // Actualizar configuración
      const { logo, ...restConfig } = config
      await prisma.local.update({
        where: { id: local.id },
        data: { configuracion: restConfig },
      })
    }

    return NextResponse.json({
      success: true,
      message: "Logo eliminado correctamente",
    })
  } catch (error) {
    console.error("Error eliminando logo:", error)
    return NextResponse.json(
      { error: "Error al eliminar el logo" },
      { status: 500 }
    )
  }
}
