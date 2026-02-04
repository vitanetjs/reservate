"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, getDay } from "date-fns"
import { es } from "date-fns/locale"

export default function CalendarioPage() {
  const params = useParams()
  const slug = params.slug as string

  const [local, setLocal] = useState<any>(null)
  const [reservas, setReservas] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [mesActual, setMesActual] = useState(new Date())
  const [reservaSeleccionada, setReservaSeleccionada] = useState<any>(null)

  useEffect(() => {
    fetchData()
  }, [slug])

  const fetchData = async () => {
    try {
      const localRes = await fetch(`/api/locales/${slug}`)
      const localData = await localRes.json()
      setLocal(localData)

      const reservasRes = await fetch(`/api/locales/${slug}/reservas`)
      const reservasData = await reservasRes.json()
      setReservas(reservasData.reservas || [])
    } catch (error) {
      console.error("Error:", error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-xl text-gray-600">Cargando...</div>
      </div>
    )
  }

  if (!local) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Local no encontrado</h2>
          <Link href="/dashboard" className="text-blue-600 hover:text-blue-700 underline">
            Volver al dashboard
          </Link>
        </div>
      </div>
    )
  }

  const inicio = startOfMonth(mesActual)
  const fin = endOfMonth(mesActual)
  const dias = eachDayOfInterval({ start: inicio, end: fin })

  // Agregar días del mes anterior para completar la primera semana
  const primerDiaSemana = getDay(inicio)
  const diasAnteriores = []
  for (let i = primerDiaSemana - 1; i >= 0; i--) {
    const dia = new Date(inicio)
    dia.setDate(dia.getDate() - (i + 1))
    diasAnteriores.push(dia)
  }

  // Agregar días del mes siguiente para completar la última semana
  const ultimoDiaSemana = getDay(fin)
  const diasSiguientes = []
  for (let i = 1; i <= (6 - ultimoDiaSemana); i++) {
    const dia = new Date(fin)
    dia.setDate(dia.getDate() + i)
    diasSiguientes.push(dia)
  }

  const todosDias = [...diasAnteriores, ...dias, ...diasSiguientes]

  const getReservasPorDia = (dia: Date) => {
    return reservas.filter(r =>
      isSameDay(new Date(r.fecha), dia) && r.estado === "CONFIRMADA"
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <Link
            href={`/dashboard/locales/${slug}`}
            className="text-blue-600 hover:text-blue-700 mb-4 inline-block"
          >
            ← Volver al local
          </Link>
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Calendario de Reservas</h1>
              <p className="text-gray-600 mt-1">{local.nombre}</p>
            </div>
          </div>
        </div>

        {/* Controles del calendario */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setMesActual(subMonths(mesActual, 1))}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition"
            >
              ← Mes anterior
            </button>

            <h2 className="text-2xl font-bold text-gray-900">
              {format(mesActual, "MMMM yyyy", { locale: es })}
            </h2>

            <button
              onClick={() => setMesActual(addMonths(mesActual, 1))}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition"
            >
              Mes siguiente →
            </button>
          </div>

          <div className="mt-4 flex items-center justify-center space-x-4 text-sm">
            <button
              onClick={() => setMesActual(new Date())}
              className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition"
            >
              Hoy
            </button>
          </div>
        </div>

        {/* Calendario */}
        <div className="bg-white rounded-lg shadow-md overflow-hidden">
          {/* Días de la semana */}
          <div className="grid grid-cols-7 bg-gray-100 border-b">
            {["Dom", "Lun", "Mar", "Mie", "Jue", "Vie", "Sab"].map((dia) => (
              <div key={dia} className="py-3 text-center text-sm font-semibold text-gray-700">
                {dia}
              </div>
            ))}
          </div>

          {/* Días del mes */}
          <div className="grid grid-cols-7">
            {todosDias.map((dia, index) => {
              const reservasDia = getReservasPorDia(dia)
              const esHoy = isSameDay(dia, new Date())
              const esMesActual = isSameMonth(dia, mesActual)
              const personasTotal = reservasDia.reduce((sum, r) => sum + r.personas, 0)

              return (
                <div
                  key={index}
                  className={`min-h-[120px] border-b border-r p-2 ${
                    !esMesActual ? "bg-gray-50" : "bg-white"
                  } ${esHoy ? "bg-blue-50" : ""} hover:bg-gray-50 transition`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <span
                      className={`text-sm font-semibold ${
                        esHoy
                          ? "bg-blue-600 text-white px-2 py-1 rounded-full"
                          : esMesActual
                          ? "text-gray-900"
                          : "text-gray-400"
                      }`}
                    >
                      {format(dia, "d")}
                    </span>
                    {reservasDia.length > 0 && (
                      <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full font-medium">
                        {reservasDia.length}
                      </span>
                    )}
                  </div>

                  {reservasDia.length > 0 && (
                    <div className="space-y-1">
                      {reservasDia.slice(0, 2).map((reserva) => (
                        <button
                          key={reserva.id}
                          onClick={() => setReservaSeleccionada(reserva)}
                          className="w-full text-left px-2 py-1 bg-blue-100 text-blue-900 rounded text-xs hover:bg-blue-200 transition truncate"
                        >
                          👥 {reserva.personas} - {reserva.nombre}
                        </button>
                      ))}
                      {reservasDia.length > 2 && (
                        <div className="text-xs text-gray-600 text-center">
                          +{reservasDia.length - 2} más
                        </div>
                      )}
                      <div className="text-xs text-gray-600 mt-1 text-center font-medium">
                        Total: {personasTotal} personas
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Modal de detalles de reserva */}
        {reservaSeleccionada && (
          <div
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
            onClick={() => setReservaSeleccionada(null)}
          >
            <div
              className="bg-white rounded-lg p-6 max-w-md w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-start mb-4">
                <h3 className="text-xl font-bold text-gray-900">Detalles de Reserva</h3>
                <button
                  onClick={() => setReservaSeleccionada(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <p className="text-sm text-gray-600">Nombre</p>
                  <p className="font-semibold text-gray-900">{reservaSeleccionada.nombre}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Email</p>
                  <p className="font-semibold text-gray-900">{reservaSeleccionada.email}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Teléfono</p>
                  <p className="font-semibold text-gray-900">{reservaSeleccionada.telefono}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Fecha</p>
                  <p className="font-semibold text-gray-900">
                    {format(new Date(reservaSeleccionada.fecha), "EEEE d 'de' MMMM, yyyy", { locale: es })}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Personas</p>
                  <p className="font-semibold text-gray-900">{reservaSeleccionada.personas}</p>
                </div>
                {reservaSeleccionada.notas && (
                  <div>
                    <p className="text-sm text-gray-600">Notas</p>
                    <p className="font-semibold text-gray-900">{reservaSeleccionada.notas}</p>
                  </div>
                )}
              </div>

              <button
                onClick={() => setReservaSeleccionada(null)}
                className="mt-6 w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
