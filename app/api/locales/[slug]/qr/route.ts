import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import QRCode from "qrcode"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
    const { searchParams } = new URL(request.url)
    const format = searchParams.get("format") || "png" // png o svg
    const size = parseInt(searchParams.get("size") || "300")

    // Verificar que el local existe
    const local = await prisma.local.findUnique({
      where: { slug, activo: true },
      select: { id: true, nombre: true, slug: true },
    })

    if (!local) {
      return NextResponse.json(
        { error: "Local no encontrado" },
        { status: 404 }
      )
    }

    // Generar la URL del local
    const baseUrl = process.env.NEXTAUTH_URL || "http://localhost:3006"
    const localUrl = `${baseUrl}/${local.slug}`

    if (format === "svg") {
      // Generar SVG
      const svg = await QRCode.toString(localUrl, {
        type: "svg",
        width: size,
        margin: 2,
        color: {
          dark: "#000000",
          light: "#ffffff",
        },
      })

      return new NextResponse(svg, {
        headers: {
          "Content-Type": "image/svg+xml",
          "Content-Disposition": `inline; filename="qr-${local.slug}.svg"`,
        },
      })
    } else {
      // Generar PNG como buffer
      const pngBuffer = await QRCode.toBuffer(localUrl, {
        type: "png",
        width: size,
        margin: 2,
        color: {
          dark: "#000000",
          light: "#ffffff",
        },
      })

      return new NextResponse(new Uint8Array(pngBuffer), {
        headers: {
          "Content-Type": "image/png",
          "Content-Disposition": `inline; filename="qr-${local.slug}.png"`,
        },
      })
    }
  } catch (error) {
    console.error("Error generando QR:", error)
    return NextResponse.json(
      { error: "Error al generar el código QR" },
      { status: 500 }
    )
  }
}
