import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

const listaEsperaSchema = z.object({
  localSlug: z.string(),
  nombre: z.string().min(2, "El nombre debe tener al menos 2 caracteres"),
  email: z.string().email("Email inválido"),
  telefono: z.string().min(6, "Teléfono inválido"),
  personas: z.number().min(1, "Mínimo 1 persona"),
  fechaDeseada: z.string(),
  notas: z.string().optional(),
})

// POST - Agregar a lista de espera
export async function POST(request: Request) {
  try {
    const body = await request.json()
    const validacion = listaEsperaSchema.safeParse(body)

    if (!validacion.success) {
      return NextResponse.json(
        { error: validacion.error.issues[0].message },
        { status: 400 }
      )
    }

    const { localSlug, nombre, email, telefono, personas, fechaDeseada, notas } = validacion.data

    // Buscar el local
    const local = await prisma.local.findUnique({
      where: { slug: localSlug, activo: true },
    })

    if (!local) {
      return NextResponse.json(
        { error: "Local no encontrado" },
        { status: 404 }
      )
    }

    // Verificar si ya está en lista de espera para la misma fecha
    const yaExiste = await prisma.listaEspera.findFirst({
      where: {
        localId: local.id,
        email: email.toLowerCase(),
        fechaDeseada: new Date(fechaDeseada),
        estado: "ESPERANDO",
      },
    })

    if (yaExiste) {
      return NextResponse.json(
        { error: "Ya estás en la lista de espera para esta fecha" },
        { status: 400 }
      )
    }

    // Crear entrada en lista de espera
    const entrada = await prisma.listaEspera.create({
      data: {
        localId: local.id,
        nombre,
        email: email.toLowerCase(),
        telefono,
        personas,
        fechaDeseada: new Date(fechaDeseada),
        notas,
      },
    })

    console.log(`[LISTA ESPERA] ${nombre} agregado para ${fechaDeseada} en ${local.nombre}`)

    return NextResponse.json({
      success: true,
      message: "Te hemos agregado a la lista de espera. Te notificaremos si hay disponibilidad.",
      id: entrada.id,
    })
  } catch (error) {
    console.error("Error en lista de espera:", error)
    return NextResponse.json(
      { error: "Error al procesar la solicitud" },
      { status: 500 }
    )
  }
}
