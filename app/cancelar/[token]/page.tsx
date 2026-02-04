"use client"

import { useState, useEffect } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"

export default function CancelarReservaPage() {
  const params = useParams()
  const token = params.token as string

  const [loading, setLoading] = useState(true)
  const [reserva, setReserva] = useState<any>(null)
  const [error, setError] = useState("")
  const [cancelando, setCancelando] = useState(false)
  const [cancelada, setCancelada] = useState(false)

  useEffect(() => {
    const fetchReserva = async () => {
      try {
        const response = await fetch(`/api/cancelar/${token}`)
        const data = await response.json()

        if (!response.ok) {
          setError(data.error || "Reserva no encontrada")
          setLoading(false)
          return
        }

        setReserva(data.reserva)
        setLoading(false)
      } catch (err) {
        setError("Error al cargar la reserva")
        setLoading(false)
      }
    }

    fetchReserva()
  }, [token])

  const handleCancelar = async () => {
    if (!confirm("¿Estás seguro de que deseas cancelar esta reserva? Esta acción no se puede deshacer.")) {
      return
    }

    setCancelando(true)
    try {
      const response = await fetch(`/api/cancelar/${token}`, {
        method: "POST",
      })
      const data = await response.json()

      if (!response.ok) {
        setError(data.error || "Error al cancelar")
        setCancelando(false)
        return
      }

      setCancelada(true)
    } catch (err) {
      setError("Error al cancelar la reserva")
      setCancelando(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="text-6xl mb-4 animate-pulse">⏳</div>
          <p className="text-gray-600">Cargando reserva...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full text-center">
          <div className="text-6xl mb-4">❌</div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Error</h1>
          <p className="text-gray-600 mb-6">{error}</p>
          <Link
            href="/"
            className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-3 rounded-lg transition"
          >
            Volver al inicio
          </Link>
        </div>
      </div>
    )
  }

  if (cancelada) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 to-emerald-50 px-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Reserva Cancelada</h1>
          <p className="text-gray-600 mb-6">
            Tu reserva ha sido cancelada exitosamente. Hemos enviado una confirmación a tu correo.
          </p>
          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <p className="text-sm text-gray-500">
              Si deseas hacer una nueva reserva, puedes hacerlo en cualquier momento.
            </p>
          </div>
          <Link
            href={`/${reserva.local.slug}`}
            className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-3 rounded-lg transition"
          >
            Hacer nueva reserva
          </Link>
        </div>
      </div>
    )
  }

  // Verificar si la reserva ya está cancelada
  if (reserva.estado === "CANCELADA") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full text-center">
          <div className="text-6xl mb-4">ℹ️</div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Reserva ya cancelada</h1>
          <p className="text-gray-600 mb-6">
            Esta reserva ya fue cancelada anteriormente.
          </p>
          <Link
            href={`/${reserva.local.slug}`}
            className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-3 rounded-lg transition"
          >
            Hacer nueva reserva
          </Link>
        </div>
      </div>
    )
  }

  // Verificar si la fecha ya pasó
  const fechaReserva = new Date(reserva.fecha)
  const ahora = new Date()
  if (fechaReserva < ahora) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full text-center">
          <div className="text-6xl mb-4">⏰</div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Reserva pasada</h1>
          <p className="text-gray-600 mb-6">
            Esta reserva ya pasó y no puede ser cancelada.
          </p>
          <Link
            href={`/${reserva.local.slug}`}
            className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-3 rounded-lg transition"
          >
            Hacer nueva reserva
          </Link>
        </div>
      </div>
    )
  }

  // Extraer horario de las notas
  const horaMatch = reserva.notas?.match(/Horario: (\d{2}:\d{2})/)
  const horario = horaMatch ? horaMatch[1] : "No especificado"

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 to-orange-50 px-4 py-8">
      <div className="bg-white rounded-2xl shadow-xl p-8 max-w-lg w-full">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="text-5xl mb-4">🗓️</div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Cancelar Reserva</h1>
          <p className="text-gray-600">
            ¿Estás seguro de que deseas cancelar esta reserva?
          </p>
        </div>

        {/* Detalles de la reserva */}
        <div className="bg-gray-50 rounded-xl p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 text-center">
            Detalles de tu Reserva
          </h2>

          <div className="space-y-3">
            <div className="flex items-start space-x-3">
              <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <span className="text-lg">🏪</span>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">Local</p>
                <p className="font-semibold text-gray-900">{reserva.local.nombre}</p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <span className="text-lg">📅</span>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">Fecha</p>
                <p className="font-semibold text-gray-900">
                  {fechaReserva.toLocaleDateString("es-ES", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <span className="text-lg">🕐</span>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">Horario</p>
                <p className="font-semibold text-gray-900">{horario}</p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <span className="text-lg">👥</span>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">Personas</p>
                <p className="font-semibold text-gray-900">
                  {reserva.personas} {reserva.personas === 1 ? "niño" : "niños"}
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <div className="w-8 h-8 bg-pink-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <span className="text-lg">👤</span>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">A nombre de</p>
                <p className="font-semibold text-gray-900">{reserva.nombre}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Warning */}
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
          <p className="text-sm text-yellow-800">
            <span className="font-semibold">⚠️ Atención:</span> Una vez cancelada, esta acción no se puede deshacer.
            Si deseas reservar nuevamente, deberás crear una nueva reserva.
          </p>
        </div>

        {/* Botones */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={handleCancelar}
            disabled={cancelando}
            className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-4 px-6 rounded-xl transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
          >
            {cancelando ? (
              <>
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>Cancelando...</span>
              </>
            ) : (
              <>
                <span>❌</span>
                <span>Sí, cancelar reserva</span>
              </>
            )}
          </button>
          <Link
            href={`/${reserva.local.slug}`}
            className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold py-4 px-6 rounded-xl transition text-center"
          >
            No, mantener reserva
          </Link>
        </div>
      </div>
    </div>
  )
}
