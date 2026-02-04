"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"

export default function LocalDetallePage() {
  const params = useParams()
  const router = useRouter()
  const slug = params.slug as string

  const [local, setLocal] = useState<any>(null)
  const [reservas, setReservas] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [filtroEstado, setFiltroEstado] = useState<string>("TODAS")
  const [busqueda, setBusqueda] = useState<string>("")
  const [fechaDesde, setFechaDesde] = useState<string>("")
  const [fechaHasta, setFechaHasta] = useState<string>("")
  const [mostrarFiltrosAvanzados, setMostrarFiltrosAvanzados] = useState(false)
  const [mensaje, setMensaje] = useState<{ tipo: 'success' | 'error', texto: string } | null>(null)
  const [showQRModal, setShowQRModal] = useState(false)

  useEffect(() => {
    fetchLocalData()
  }, [slug])

  const fetchLocalData = async () => {
    try {
      // Obtener datos del local
      const localRes = await fetch(`/api/locales/${slug}`)
      const localData = await localRes.json()

      if (localData.error) {
        console.error(localData.error)
        return
      }

      setLocal(localData)

      // Obtener reservas del local
      const reservasRes = await fetch(`/api/locales/${slug}/reservas`)
      const reservasData = await reservasRes.json()

      setReservas(reservasData.reservas || [])
    } catch (error) {
      console.error("Error al cargar datos:", error)
    } finally {
      setLoading(false)
    }
  }

  const cancelarReserva = async (reservaId: string) => {
    if (!confirm("¿Estás seguro de que deseas cancelar esta reserva?")) {
      return
    }

    try {
      const response = await fetch(`/api/reservas/${reservaId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: "CANCELADA" }),
      })

      if (!response.ok) {
        throw new Error("Error al cancelar reserva")
      }

      setMensaje({ tipo: 'success', texto: 'Reserva cancelada exitosamente' })
      fetchLocalData() // Recargar datos

      // Ocultar mensaje después de 3 segundos
      setTimeout(() => setMensaje(null), 3000)
    } catch (error) {
      setMensaje({ tipo: 'error', texto: 'Error al cancelar reserva' })
      setTimeout(() => setMensaje(null), 3000)
    }
  }

  const marcarNoShow = async (reservaId: string) => {
    if (!confirm("¿Estás seguro de marcar esta reserva como No-Show? El cliente no se presentó.")) {
      return
    }

    try {
      const response = await fetch(`/api/reservas/${reservaId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ noShow: true }),
      })

      if (!response.ok) {
        throw new Error("Error al marcar No-Show")
      }

      setMensaje({ tipo: 'success', texto: 'Reserva marcada como No-Show' })
      fetchLocalData() // Recargar datos

      setTimeout(() => setMensaje(null), 3000)
    } catch (error) {
      setMensaje({ tipo: 'error', texto: 'Error al marcar No-Show' })
      setTimeout(() => setMensaje(null), 3000)
    }
  }

  const desmarcarNoShow = async (reservaId: string) => {
    if (!confirm("¿Deseas quitar la marca de No-Show de esta reserva?")) {
      return
    }

    try {
      const response = await fetch(`/api/reservas/${reservaId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ noShow: false }),
      })

      if (!response.ok) {
        throw new Error("Error al desmarcar No-Show")
      }

      setMensaje({ tipo: 'success', texto: 'Marca de No-Show eliminada' })
      fetchLocalData() // Recargar datos

      setTimeout(() => setMensaje(null), 3000)
    } catch (error) {
      setMensaje({ tipo: 'error', texto: 'Error al desmarcar No-Show' })
      setTimeout(() => setMensaje(null), 3000)
    }
  }

  const enviarRecordatorio = async (reservaId: string) => {
    if (!confirm("¿Deseas enviar un recordatorio a este cliente?")) {
      return
    }

    try {
      const response = await fetch(`/api/recordatorios`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reservaId }),
      })

      if (!response.ok) {
        throw new Error("Error al enviar recordatorio")
      }

      setMensaje({ tipo: 'success', texto: 'Recordatorio enviado exitosamente' })

      // Ocultar mensaje después de 3 segundos
      setTimeout(() => setMensaje(null), 3000)
    } catch (error) {
      setMensaje({ tipo: 'error', texto: 'Error al enviar recordatorio' })
      setTimeout(() => setMensaje(null), 3000)
    }
  }

  const reservasFiltradas = reservas.filter((reserva) => {
    // Filtro por estado
    if (filtroEstado === "NO_SHOW") {
      if (!reserva.noShow) return false
    } else if (filtroEstado !== "TODAS" && reserva.estado !== filtroEstado) {
      return false
    }

    // Filtro por rango de fechas
    if (fechaDesde) {
      const fechaReserva = new Date(reserva.fecha)
      const desde = new Date(fechaDesde)
      desde.setHours(0, 0, 0, 0)
      if (fechaReserva < desde) return false
    }

    if (fechaHasta) {
      const fechaReserva = new Date(reserva.fecha)
      const hasta = new Date(fechaHasta)
      hasta.setHours(23, 59, 59, 999)
      if (fechaReserva > hasta) return false
    }

    // Filtro por búsqueda
    if (busqueda) {
      const busquedaLower = busqueda.toLowerCase()
      return (
        reserva.nombre.toLowerCase().includes(busquedaLower) ||
        reserva.email.toLowerCase().includes(busquedaLower) ||
        reserva.telefono.toLowerCase().includes(busquedaLower)
      )
    }

    return true
  })

  const estadisticas = {
    total: reservas.length,
    confirmadas: reservas.filter(r => r.estado === "CONFIRMADA").length,
    canceladas: reservas.filter(r => r.estado === "CANCELADA").length,
    noShows: reservas.filter(r => r.noShow === true).length,
    personasTotal: reservas
      .filter(r => r.estado === "CONFIRMADA")
      .reduce((sum, r) => sum + r.personas, 0),
  }

  const exportarCSV = () => {
    // Encabezados
    const headers = ["Nombre", "Email", "Teléfono", "Fecha", "Personas", "Estado", "No-Show", "Notas", "Creada el"]

    // Datos
    const data = reservasFiltradas.map(reserva => [
      reserva.nombre,
      reserva.email,
      reserva.telefono,
      new Date(reserva.fecha).toLocaleDateString("es-ES"),
      reserva.personas.toString(),
      reserva.estado,
      reserva.noShow ? "Sí" : "No",
      reserva.notas || "",
      new Date(reserva.createdAt).toLocaleString("es-ES")
    ])

    // Crear CSV
    const csvContent = [
      headers.join(","),
      ...data.map(row => row.map(cell => `"${cell}"`).join(","))
    ].join("\n")

    // Descargar
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
    const link = document.createElement("a")
    const url = URL.createObjectURL(blob)
    link.setAttribute("href", url)
    link.setAttribute("download", `reservas-${local.slug}-${new Date().toISOString().split('T')[0]}.csv`)
    link.style.visibility = "hidden"
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    setMensaje({ tipo: 'success', texto: `${reservasFiltradas.length} reservas exportadas exitosamente` })
    setTimeout(() => setMensaje(null), 3000)
  }

  const descargarQR = async (formato: 'png' | 'svg') => {
    try {
      const response = await fetch(`/api/locales/${slug}/qr?format=${formato}&size=400`)
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `qr-${slug}.${formato}`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      setMensaje({ tipo: 'success', texto: `QR descargado en formato ${formato.toUpperCase()}` })
      setTimeout(() => setMensaje(null), 3000)
    } catch (error) {
      setMensaje({ tipo: 'error', texto: 'Error al descargar el QR' })
      setTimeout(() => setMensaje(null), 3000)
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
          <Link
            href="/dashboard"
            className="text-blue-600 hover:text-blue-700 underline"
          >
            Volver al dashboard
          </Link>
        </div>
      </div>
    )
  }

  const config = local.configuracion

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <Link
            href="/dashboard"
            className="text-blue-600 hover:text-blue-700 mb-4 inline-block"
          >
            ← Volver al dashboard
          </Link>
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h1 className="text-3xl font-bold text-gray-900 mb-2">
                  {local.nombre}
                </h1>
                <p className="text-gray-600">Slug: /{local.slug}</p>
                <p className="text-gray-600">Pais: {local.pais}</p>
                <p className="text-gray-600">Timezone: {local.timezone}</p>
              </div>
              <div className="flex flex-col items-end space-y-2">
                <span
                  className={`px-3 py-1 rounded-full text-sm font-semibold ${
                    local.activo
                      ? "bg-green-100 text-green-800"
                      : "bg-red-100 text-red-800"
                  }`}
                >
                  {local.activo ? "Activo" : "Inactivo"}
                </span>
                <div className="flex flex-wrap gap-2 justify-end">
                  <button
                    onClick={() => setShowQRModal(true)}
                    className="px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 font-semibold transition text-sm"
                  >
                    📱 QR Code
                  </button>
                  <Link
                    href={`/dashboard/locales/${local.slug}/calendario`}
                    className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 font-semibold transition text-sm"
                  >
                    📅 Calendario
                  </Link>
                  <Link
                    href={`/dashboard/locales/${local.slug}/estadisticas`}
                    className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-semibold transition text-sm"
                  >
                    📊 Estadísticas
                  </Link>
                  <Link
                    href={`/dashboard/locales/${local.slug}/lista-espera`}
                    className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 font-semibold transition text-sm"
                  >
                    ⏳ Lista Espera
                  </Link>
                  <Link
                    href={`/dashboard/locales/${local.slug}/configuracion`}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold transition text-sm"
                  >
                    ⚙️ Configurar
                  </Link>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
              <div className="bg-blue-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Dias activos</p>
                <p className="text-lg font-semibold text-gray-900">
                  {Object.values(config.horarios || {}).filter((h: any) => h.activo).length} de 7 dias
                </p>
              </div>
              <div className="bg-green-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Capacidad maxima</p>
                <p className="text-lg font-semibold text-gray-900">
                  {config.capacidadMaxima} personas
                </p>
              </div>
              <div className="bg-purple-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Link publico</p>
                <a
                  href={`http://localhost:3006/${local.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-lg font-semibold text-blue-600 hover:text-blue-700 underline"
                >
                  Ver pagina
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Mensaje de estado */}
        {mensaje && (
          <div className={`mb-6 p-4 rounded-lg flex items-center space-x-3 ${
            mensaje.tipo === 'success'
              ? 'bg-green-50 text-green-900 border-2 border-green-300'
              : 'bg-red-50 text-red-900 border-2 border-red-300'
          }`}>
            <span className="text-2xl">
              {mensaje.tipo === 'success' ? '✅' : '❌'}
            </span>
            <div className="flex-1">
              <p className="font-semibold">{mensaje.tipo === 'success' ? 'Éxito' : 'Error'}</p>
              <p className="text-sm">{mensaje.texto}</p>
            </div>
            <button
              onClick={() => setMensaje(null)}
              className="text-gray-500 hover:text-gray-700 text-xl"
            >
              ×
            </button>
          </div>
        )}

        {/* Estadísticas de Reservas */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-blue-500">
            <p className="text-sm text-gray-600 mb-1">Total Reservas</p>
            <p className="text-3xl font-bold text-gray-900">{estadisticas.total}</p>
          </div>
          <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-green-500">
            <p className="text-sm text-gray-600 mb-1">Confirmadas</p>
            <p className="text-3xl font-bold text-green-600">{estadisticas.confirmadas}</p>
          </div>
          <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-red-500">
            <p className="text-sm text-gray-600 mb-1">Canceladas</p>
            <p className="text-3xl font-bold text-red-600">{estadisticas.canceladas}</p>
          </div>
          <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-orange-500">
            <p className="text-sm text-gray-600 mb-1">No-Shows</p>
            <p className="text-3xl font-bold text-orange-600">{estadisticas.noShows}</p>
          </div>
          <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-purple-500">
            <p className="text-sm text-gray-600 mb-1">Total Personas</p>
            <p className="text-3xl font-bold text-purple-600">{estadisticas.personasTotal}</p>
          </div>
        </div>

        {/* Reservas */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
            <h2 className="text-2xl font-bold text-gray-900">
              Gestión de Reservas
            </h2>

            <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto items-start sm:items-center">
              {/* Barra de búsqueda */}
              <input
                type="text"
                placeholder="Buscar por nombre, email o teléfono..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm w-full md:w-64"
              />

              {/* Filtro por estado */}
              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm bg-white"
              >
                <option value="TODAS">Todas</option>
                <option value="CONFIRMADA">Confirmadas</option>
                <option value="CANCELADA">Canceladas</option>
                <option value="NO_SHOW">No-Shows</option>
              </select>

              {/* Botón filtros avanzados */}
              <button
                onClick={() => setMostrarFiltrosAvanzados(!mostrarFiltrosAvanzados)}
                className={`px-4 py-2 rounded-lg font-medium transition text-sm flex items-center gap-2 ${
                  mostrarFiltrosAvanzados || fechaDesde || fechaHasta
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                🔍 Filtros {(fechaDesde || fechaHasta) && `(${[fechaDesde, fechaHasta].filter(Boolean).length})`}
              </button>
            </div>
          </div>

          {/* Panel de filtros avanzados */}
          {mostrarFiltrosAvanzados && (
            <div className="mb-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-end">
                <div className="flex flex-col">
                  <label className="text-xs font-medium text-gray-600 mb-1">Desde</label>
                  <input
                    type="date"
                    value={fechaDesde}
                    onChange={(e) => setFechaDesde(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                  />
                </div>
                <div className="flex flex-col">
                  <label className="text-xs font-medium text-gray-600 mb-1">Hasta</label>
                  <input
                    type="date"
                    value={fechaHasta}
                    onChange={(e) => setFechaHasta(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      const hoy = new Date()
                      setFechaDesde(hoy.toISOString().split('T')[0])
                      setFechaHasta(hoy.toISOString().split('T')[0])
                    }}
                    className="px-3 py-2 bg-blue-100 text-blue-700 hover:bg-blue-200 rounded-lg font-medium transition text-xs"
                  >
                    Hoy
                  </button>
                  <button
                    onClick={() => {
                      const hoy = new Date()
                      const inicioSemana = new Date(hoy)
                      inicioSemana.setDate(hoy.getDate() - hoy.getDay())
                      const finSemana = new Date(inicioSemana)
                      finSemana.setDate(inicioSemana.getDate() + 6)
                      setFechaDesde(inicioSemana.toISOString().split('T')[0])
                      setFechaHasta(finSemana.toISOString().split('T')[0])
                    }}
                    className="px-3 py-2 bg-blue-100 text-blue-700 hover:bg-blue-200 rounded-lg font-medium transition text-xs"
                  >
                    Esta semana
                  </button>
                  <button
                    onClick={() => {
                      const hoy = new Date()
                      const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1)
                      const finMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0)
                      setFechaDesde(inicioMes.toISOString().split('T')[0])
                      setFechaHasta(finMes.toISOString().split('T')[0])
                    }}
                    className="px-3 py-2 bg-blue-100 text-blue-700 hover:bg-blue-200 rounded-lg font-medium transition text-xs"
                  >
                    Este mes
                  </button>
                  {(fechaDesde || fechaHasta) && (
                    <button
                      onClick={() => {
                        setFechaDesde("")
                        setFechaHasta("")
                      }}
                      className="px-3 py-2 bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-lg font-medium transition text-xs"
                    >
                      Limpiar
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Contador de resultados y botón exportar */}
          <div className="mb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div className="text-sm text-gray-600">
              Mostrando {reservasFiltradas.length} de {reservas.length} reservas
            </div>
            {reservasFiltradas.length > 0 && (
              <button
                onClick={exportarCSV}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition text-sm flex items-center space-x-2"
              >
                <span>📊</span>
                <span>Exportar a CSV</span>
              </button>
            )}
          </div>

          {reservas.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              No hay reservas todavia
            </div>
          ) : reservasFiltradas.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              No se encontraron reservas con los filtros seleccionados
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Nombre
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Contacto
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Fecha
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Personas
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Estado
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Notas
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {reservasFiltradas.map((reserva) => (
                    <tr key={reserva.id} className="hover:bg-gray-50">
                      <td className="px-4 py-4 text-sm text-gray-900 font-medium">
                        {reserva.nombre}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-600">
                        <div className="flex flex-col">
                          <span className="flex items-center space-x-1">
                            <span>📧</span>
                            <span>{reserva.email}</span>
                          </span>
                          <span className="flex items-center space-x-1 mt-1">
                            <span>📱</span>
                            <span>{reserva.telefono}</span>
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-900">
                        <div className="flex flex-col">
                          <span className="font-medium">
                            {new Date(reserva.fecha).toLocaleDateString("es-ES", {
                              year: "numeric",
                              month: "long",
                              day: "numeric",
                            })}
                          </span>
                          <span className="text-xs text-gray-500 mt-1">
                            {new Date(reserva.createdAt).toLocaleDateString("es-ES")} {new Date(reserva.createdAt).toLocaleTimeString("es-ES", { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-900">
                        <span className="flex items-center space-x-1">
                          <span>👥</span>
                          <span className="font-semibold">{reserva.personas}</span>
                        </span>
                      </td>
                      <td className="px-4 py-4 text-sm">
                        <div className="flex flex-col gap-1">
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-semibold inline-block w-fit ${
                              reserva.estado === "CONFIRMADA"
                                ? "bg-green-100 text-green-800"
                                : reserva.estado === "CANCELADA"
                                ? "bg-red-100 text-red-800"
                                : "bg-yellow-100 text-yellow-800"
                            }`}
                          >
                            {reserva.estado}
                          </span>
                          {reserva.noShow && (
                            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-orange-100 text-orange-800 inline-block w-fit">
                              🚫 NO-SHOW
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-600 max-w-xs">
                        <div className="truncate" title={reserva.notas || "-"}>
                          {reserva.notas || "-"}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-sm">
                        {reserva.estado === "CONFIRMADA" && (
                          <div className="flex flex-col gap-2">
                            <button
                              onClick={() => enviarRecordatorio(reserva.id)}
                              className="px-3 py-1.5 bg-blue-100 text-blue-700 hover:bg-blue-200 rounded-lg font-medium transition text-xs"
                            >
                              📧 Recordatorio
                            </button>
                            {!reserva.noShow ? (
                              <button
                                onClick={() => marcarNoShow(reserva.id)}
                                className="px-3 py-1.5 bg-orange-100 text-orange-700 hover:bg-orange-200 rounded-lg font-medium transition text-xs"
                              >
                                🚫 No-Show
                              </button>
                            ) : (
                              <button
                                onClick={() => desmarcarNoShow(reserva.id)}
                                className="px-3 py-1.5 bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-lg font-medium transition text-xs"
                              >
                                ✅ Quitar No-Show
                              </button>
                            )}
                            <button
                              onClick={() => cancelarReserva(reserva.id)}
                              className="px-3 py-1.5 bg-red-100 text-red-700 hover:bg-red-200 rounded-lg font-medium transition text-xs"
                            >
                              ❌ Cancelar
                            </button>
                          </div>
                        )}
                        {reserva.estado === "CANCELADA" && (
                          <span className="text-gray-400 text-xs">Sin acciones</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Modal QR Code */}
      {showQRModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-gray-900">Código QR</h3>
              <button
                onClick={() => setShowQRModal(false)}
                className="text-gray-400 hover:text-gray-600 text-2xl"
              >
                ×
              </button>
            </div>

            <div className="text-center">
              <div className="bg-white p-4 rounded-xl border-2 border-gray-200 inline-block mb-4">
                <img
                  src={`/api/locales/${slug}/qr?format=png&size=250`}
                  alt={`QR Code para ${local.nombre}`}
                  className="w-64 h-64"
                />
              </div>

              <p className="text-gray-600 text-sm mb-4">
                Escanea este código para abrir la página de reservas de <strong>{local.nombre}</strong>
              </p>

              <div className="bg-gray-50 rounded-lg p-3 mb-4">
                <p className="text-xs text-gray-500 mb-1">URL del local:</p>
                <p className="text-sm font-mono text-blue-600 break-all">
                  {typeof window !== 'undefined' ? window.location.origin : ''}/{local.slug}
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => descargarQR('png')}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-lg transition flex items-center justify-center gap-2"
                >
                  <span>📥</span> PNG
                </button>
                <button
                  onClick={() => descargarQR('svg')}
                  className="flex-1 bg-gray-800 hover:bg-gray-900 text-white font-semibold py-3 px-4 rounded-lg transition flex items-center justify-center gap-2"
                >
                  <span>📥</span> SVG
                </button>
              </div>

              <p className="text-xs text-gray-400 mt-3">
                PNG: para redes sociales | SVG: para imprimir en alta calidad
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
