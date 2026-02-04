"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import { format, subDays, startOfDay, endOfDay, eachDayOfInterval } from "date-fns"
import { es } from "date-fns/locale"

export default function EstadisticasPage() {
  const params = useParams()
  const slug = params.slug as string

  const [local, setLocal] = useState<any>(null)
  const [reservas, setReservas] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [periodo, setPeriodo] = useState<7 | 30>(7)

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

  const hoy = new Date()
  const inicio = startOfDay(subDays(hoy, periodo - 1))
  const diasPeriodo = eachDayOfInterval({ start: inicio, end: endOfDay(hoy) })

  // Agrupar reservas por día
  const reservasPorDia = diasPeriodo.map(dia => {
    const reservasDia = reservas.filter(r => {
      const fechaReserva = startOfDay(new Date(r.createdAt))
      return fechaReserva.getTime() === dia.getTime()
    })

    const confirmadas = reservasDia.filter(r => r.estado === "CONFIRMADA").length
    const canceladas = reservasDia.filter(r => r.estado === "CANCELADA").length
    const personas = reservasDia
      .filter(r => r.estado === "CONFIRMADA")
      .reduce((sum, r) => sum + r.personas, 0)

    return {
      fecha: dia,
      total: reservasDia.length,
      confirmadas,
      canceladas,
      personas,
    }
  })

  const maxReservas = Math.max(...reservasPorDia.map(d => d.total), 1)
  const maxPersonas = Math.max(...reservasPorDia.map(d => d.personas), 1)

  const totalReservas = reservas.length
  const totalConfirmadas = reservas.filter(r => r.estado === "CONFIRMADA").length
  const totalCanceladas = reservas.filter(r => r.estado === "CANCELADA").length
  const tasaCancelacion = totalReservas > 0 ? ((totalCanceladas / totalReservas) * 100).toFixed(1) : "0.0"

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
              <h1 className="text-3xl font-bold text-gray-900">Estadísticas y Tendencias</h1>
              <p className="text-gray-600 mt-1">{local.nombre}</p>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setPeriodo(7)}
                className={`px-4 py-2 rounded-lg font-medium transition ${
                  periodo === 7
                    ? "bg-blue-600 text-white"
                    : "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50"
                }`}
              >
                Últimos 7 días
              </button>
              <button
                onClick={() => setPeriodo(30)}
                className={`px-4 py-2 rounded-lg font-medium transition ${
                  periodo === 30
                    ? "bg-blue-600 text-white"
                    : "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50"
                }`}
              >
                Últimos 30 días
              </button>
            </div>
          </div>
        </div>

        {/* Métricas principales */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-blue-500">
            <p className="text-sm text-gray-600 mb-1">Total Reservas</p>
            <p className="text-3xl font-bold text-gray-900">{totalReservas}</p>
          </div>
          <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-green-500">
            <p className="text-sm text-gray-600 mb-1">Confirmadas</p>
            <p className="text-3xl font-bold text-green-600">{totalConfirmadas}</p>
          </div>
          <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-red-500">
            <p className="text-sm text-gray-600 mb-1">Canceladas</p>
            <p className="text-3xl font-bold text-red-600">{totalCanceladas}</p>
          </div>
          <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-orange-500">
            <p className="text-sm text-gray-600 mb-1">Tasa Cancelación</p>
            <p className="text-3xl font-bold text-orange-600">{tasaCancelacion}%</p>
          </div>
        </div>

        {/* Gráfica de reservas por día */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Reservas por Día</h2>
          <div className="relative h-64">
            <div className="absolute inset-0 flex items-end justify-between gap-1">
              {reservasPorDia.map((dia, index) => {
                const altura = (dia.total / maxReservas) * 100
                return (
                  <div key={index} className="flex-1 flex flex-col items-center group relative">
                    {/* Tooltip */}
                    <div className="opacity-0 group-hover:opacity-100 absolute bottom-full mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg whitespace-nowrap transition-opacity pointer-events-none z-10">
                      <div className="font-semibold">{format(dia.fecha, "d MMM", { locale: es })}</div>
                      <div>Total: {dia.total}</div>
                      <div className="text-green-400">Confirmadas: {dia.confirmadas}</div>
                      <div className="text-red-400">Canceladas: {dia.canceladas}</div>
                      <div className="text-purple-400">Personas: {dia.personas}</div>
                    </div>

                    {/* Barra */}
                    <div
                      className="w-full bg-gradient-to-t from-blue-600 to-blue-400 rounded-t-lg hover:from-blue-700 hover:to-blue-500 transition-colors"
                      style={{ height: `${altura}%`, minHeight: dia.total > 0 ? "4px" : "0px" }}
                    ></div>

                    {/* Label */}
                    <div className="mt-2 text-xs text-gray-600 text-center">
                      {format(dia.fecha, periodo === 7 ? "EEE" : "d", { locale: es })}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Gráfica de personas por día */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Personas por Día (Confirmadas)</h2>
          <div className="relative h-64">
            <div className="absolute inset-0 flex items-end justify-between gap-1">
              {reservasPorDia.map((dia, index) => {
                const altura = (dia.personas / maxPersonas) * 100
                return (
                  <div key={index} className="flex-1 flex flex-col items-center group relative">
                    {/* Tooltip */}
                    <div className="opacity-0 group-hover:opacity-100 absolute bottom-full mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg whitespace-nowrap transition-opacity pointer-events-none z-10">
                      <div className="font-semibold">{format(dia.fecha, "d MMM", { locale: es })}</div>
                      <div>Personas: {dia.personas}</div>
                    </div>

                    {/* Barra */}
                    <div
                      className="w-full bg-gradient-to-t from-purple-600 to-purple-400 rounded-t-lg hover:from-purple-700 hover:to-purple-500 transition-colors"
                      style={{ height: `${altura}%`, minHeight: dia.personas > 0 ? "4px" : "0px" }}
                    ></div>

                    {/* Label */}
                    <div className="mt-2 text-xs text-gray-600 text-center">
                      {format(dia.fecha, periodo === 7 ? "EEE" : "d", { locale: es })}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
