import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

const localSchema = z.object({
  nombre: z.string().min(3, "El nombre debe tener al menos 3 caracteres"),
  slug: z
    .string()
    .min(3)
    .regex(/^[a-z0-9-]+$/, "El slug solo puede contener letras minusculas, numeros y guiones"),
  timezone: z.string(),
  pais: z.string().length(2, "El codigo del pais debe tener 2 caracteres"),
  moneda: z.string().length(3, "El codigo de moneda debe tener 3 caracteres"),
  direccion: z.string().optional(),
  telefono: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  configuracion: z.object({
    dias: z.array(z.number().min(0).max(6)),
    horarioInicio: z.string(),
    horarioFin: z.string(),
    capacidadMaxima: z.number().min(1),
    duracionSlot: z.number().min(1),
  }),
})

export async function POST(request: Request) {
  try {
    const session = await auth()

    if (!session?.user) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 })
    }

    const body = await request.json()
    const validacion = localSchema.safeParse(body)

    if (!validacion.success) {
      return NextResponse.json(
        { error: validacion.error.issues[0].message },
        { status: 400 }
      )
    }

    const data = validacion.data

    // Verificar si el slug ya existe
    const slugExistente = await prisma.local.findUnique({
      where: { slug: data.slug },
    })

    if (slugExistente) {
      return NextResponse.json(
        { error: "Este slug ya esta en uso" },
        { status: 400 }
      )
    }

    // Crear el local
    const local = await prisma.local.create({
      data: {
        nombre: data.nombre,
        slug: data.slug,
        usuarioId: session.user.id,
        timezone: data.timezone,
        pais: data.pais,
        moneda: data.moneda,
        direccion: data.direccion || null,
        telefono: data.telefono || null,
        email: data.email || null,
        configuracion: data.configuracion,
      },
    })

    return NextResponse.json(local, { status: 201 })
  } catch (error) {
    console.error("Error al crear local:", error)
    return NextResponse.json(
      { error: "Error al crear el local" },
      { status: 500 }
    )
  }
}
