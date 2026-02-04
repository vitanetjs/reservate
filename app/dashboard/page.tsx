import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import Link from "next/link"
import { redirect } from "next/navigation"
import { startOfDay, endOfDay } from "date-fns"

export default async function DashboardPage() {
  const session = await auth()

  if (!session?.user) {
    redirect("/auth/login")
  }

  // Fecha de hoy (inicio y fin del día)
  const hoy = new Date()
  const inicioHoy = startOfDay(hoy)
  const finHoy = endOfDay(hoy)

  // Obtener los locales del usuario
  const locales = await prisma.local.findMany({
    where: {
      usuarioId: session.user.id,
      activo: true,
    },
    include: {
      _count: {
        select: {
          reservas: {
            where: {
              fecha: {
                gte: new Date(),
              },
              estado: "CONFIRMADA",
            },
          },
        },
      },
      reservas: {
        where: {
          createdAt: {
            gte: new Date(new Date().setDate(new Date().getDate() - 30)), // Últimos 30 días
          },
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  })

  // Obtener IDs de los locales del usuario
  const localIds = locales.map(l => l.id)

  // Obtener reservas de HOY de todos los locales del usuario
  const reservasHoy = localIds.length > 0 ? await prisma.reserva.findMany({
    where: {
      localId: { in: localIds },
      fecha: {
        gte: inicioHoy,
        lte: finHoy,
      },
      estado: "CONFIRMADA",
    },
    include: {
      local: {
        select: {
          nombre: true,
          slug: true,
        },
      },
    },
    orderBy: {
      notas: "asc", // Ordenar por horario (está en notas)
    },
  }) : []

  // Extraer horario de las notas y ordenar
  const reservasHoyOrdenadas = reservasHoy
    .map(r => {
      const horaMatch = r.notas?.match(/Horario: (\d{2}:\d{2})/)
      return {
        ...r,
        horario: horaMatch ? horaMatch[1] : "00:00",
      }
    })
    .sort((a, b) => a.horario.localeCompare(b.horario))

  // Calcular estadísticas globales
  const estadisticasGlobales = {
    totalLocales: locales.length,
    totalReservasActivas: locales.reduce((sum, local) => sum + local._count.reservas, 0),
    totalReservasUltimo30Dias: locales.reduce((sum, local) => sum + local.reservas.length, 0),
    totalPersonasConfirmadas: locales.reduce((sum, local) => {
      return sum + local.reservas
        .filter(r => r.estado === "CONFIRMADA")
        .reduce((s, r) => s + r.personas, 0)
    }, 0),
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Bienvenido, {session.user.name || session.user.email}
          </p>
        </div>
        <Link
          href="/dashboard/locales/nuevo"
          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-3 rounded-lg transition"
        >
          + Crear Local
        </Link>
      </div>

      {/* Estadísticas Globales */}
      {locales.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 border-l-4 border-blue-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Locales Activos</p>
                <p className="text-3xl font-bold text-gray-900 dark:text-white">{estadisticasGlobales.totalLocales}</p>
              </div>
              <div className="text-4xl">🏪</div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 border-l-4 border-green-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Reservas Futuras</p>
                <p className="text-3xl font-bold text-green-600 dark:text-green-400">{estadisticasGlobales.totalReservasActivas}</p>
              </div>
              <div className="text-4xl">📅</div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 border-l-4 border-purple-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Últimos 30 días</p>
                <p className="text-3xl font-bold text-purple-600 dark:text-purple-400">{estadisticasGlobales.totalReservasUltimo30Dias}</p>
              </div>
              <div className="text-4xl">📊</div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 border-l-4 border-orange-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Total Personas</p>
                <p className="text-3xl font-bold text-orange-600 dark:text-orange-400">{estadisticasGlobales.totalPersonasConfirmadas}</p>
              </div>
              <div className="text-4xl">👥</div>
            </div>
          </div>
        </div>
      )}

      {/* Sección RESERVAS DE HOY */}
      {locales.length > 0 && (
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <span className="text-3xl">📅</span> Reservas de Hoy
              <span className="ml-2 px-3 py-1 bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 text-sm font-semibold rounded-full">
                {reservasHoyOrdenadas.length}
              </span>
            </h2>
            <div className="text-sm text-gray-500 dark:text-gray-400">
              {hoy.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}
            </div>
          </div>

          {reservasHoyOrdenadas.length === 0 ? (
            <div className="bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-800 dark:to-gray-700 rounded-xl p-8 text-center border border-gray-200 dark:border-gray-700">
              <div className="text-5xl mb-3">😴</div>
              <p className="text-gray-600 dark:text-gray-300 font-medium">No hay reservas para hoy</p>
              <p className="text-gray-400 dark:text-gray-500 text-sm mt-1">Las reservas aparecerán aquí cuando lleguen</p>
            </div>
          ) : (
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-md border border-gray-200 dark:border-gray-700 overflow-hidden">
              {/* Resumen rápido */}
              <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-4 flex items-center justify-between">
                <div className="flex items-center gap-6">
                  <div>
                    <p className="text-blue-100 text-xs uppercase tracking-wide">Total Personas</p>
                    <p className="text-3xl font-bold">
                      {reservasHoyOrdenadas.reduce((sum, r) => sum + r.personas, 0)}
                    </p>
                  </div>
                  <div className="h-10 w-px bg-blue-400"></div>
                  <div>
                    <p className="text-blue-100 text-xs uppercase tracking-wide">Reservas</p>
                    <p className="text-3xl font-bold">{reservasHoyOrdenadas.length}</p>
                  </div>
                </div>
                <div className="text-5xl opacity-20">👥</div>
              </div>

              {/* Lista de reservas */}
              <div className="divide-y divide-gray-100 dark:divide-gray-700">
                {reservasHoyOrdenadas.map((reserva) => (
                  <div key={reserva.id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-700 transition flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      {/* Horario */}
                      <div className="bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 px-3 py-2 rounded-lg text-center min-w-[70px]">
                        <p className="text-lg font-bold">{reserva.horario}</p>
                      </div>

                      {/* Info */}
                      <div>
                        <p className="font-semibold text-gray-900 dark:text-white">{reserva.nombre}</p>
                        <div className="flex items-center gap-3 text-sm text-gray-500 dark:text-gray-400 mt-1">
                          <span className="flex items-center gap-1">
                            <span>👥</span> {reserva.personas} {reserva.personas === 1 ? "niño" : "niños"}
                          </span>
                          <span className="text-gray-300 dark:text-gray-600">|</span>
                          <span className="text-blue-600 dark:text-blue-400">{reserva.local.nombre}</span>
                        </div>
                      </div>
                    </div>

                    {/* Acciones rápidas */}
                    <div className="flex items-center gap-2">
                      <a
                        href={`https://wa.me/${reserva.telefono.replace(/[^0-9]/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 bg-green-100 dark:bg-green-900 text-green-600 dark:text-green-400 rounded-lg hover:bg-green-200 dark:hover:bg-green-800 transition"
                        title="WhatsApp"
                      >
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                        </svg>
                      </a>
                      <a
                        href={`tel:${reserva.telefono}`}
                        className="p-2 bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400 rounded-lg hover:bg-blue-200 dark:hover:bg-blue-800 transition"
                        title="Llamar"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                        </svg>
                      </a>
                      <Link
                        href={`/dashboard/locales/${reserva.local.slug}`}
                        className="p-2 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition"
                        title="Ver local"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">Mis Locales</h2>

      {locales.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-12 text-center">
          <div className="max-w-md mx-auto">
            <div className="text-6xl mb-4">🏪</div>
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-2">
              No tienes locales aun
            </h2>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              Crea tu primer local para empezar a recibir reservas
            </p>
            <Link
              href="/dashboard/locales/nuevo"
              className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-3 rounded-lg transition"
            >
              Crear mi primer local
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {locales.map((local) => (
            <Link
              key={local.id}
              href={`/dashboard/locales/${local.slug}`}
              className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 hover:shadow-md transition group"
            >
              <div className="flex justify-between items-start mb-4">
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition">
                  {local.nombre}
                </h3>
                <span className="px-3 py-1 bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-400 text-xs font-medium rounded-full">
                  Activo
                </span>
              </div>

              <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                <p>
                  <span className="font-medium">Slug:</span> /{local.slug}
                </p>
                <p>
                  <span className="font-medium">Pais:</span> {local.pais}
                </p>
                <p>
                  <span className="font-medium">Reservas activas:</span>{" "}
                  {local._count.reservas}
                </p>
              </div>

              <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
                <span className="text-sm text-blue-600 dark:text-blue-400 group-hover:text-blue-700 dark:group-hover:text-blue-300 font-medium">
                  Ver detalles →
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
