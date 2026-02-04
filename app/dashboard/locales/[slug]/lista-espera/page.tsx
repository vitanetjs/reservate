"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import { format } from "date-fns"
import { es } from "date-fns/locale"

interface EntradaEspera {
  id: string
  nombre: string
  email: string
  telefono: string
  personas: number
  fechaDeseada: string
  estado: string
  notas: string | null
  notificadoAt: string | null
  createdAt: string
}

export default function ListaEsperaPage() {
  const params = useParams()
  const slug = params.slug as string

  const [listaEspera, setListaEspera] = useState<EntradaEspera[]>([])
  const [stats, setStats] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [filtroEstado, setFiltroEstado] = useState("ESPERANDO")
  const [mensaje, setMensaje] = useState<{ tipo: "success" | "error"; texto: string } | null>(null)
  const [procesando, setProcesando] = useState<string | null>(null)

  useEffect(() => {
    fetchListaEspera()
  }, [slug, filtroEstado])

  const fetchListaEspera = async () => {
    try {
      const response = await fetch(`/api/locales/${slug}/lista-espera?estado=${filtroEstado}`)
      const data = await response.json()

      if (response.ok) {
        setListaEspera(data.listaEspera)
        setStats(data.stats)
      }
    } catch (error) {
      console.error("Error:", error)
    } finally {
      setLoading(false)
    }
  }

  const ejecutarAccion = async (entradaId: string, accion: string) => {
    setProcesando(entradaId)
    try {
      const response = await fetch(`/api/locales/${slug}/lista-espera`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entradaId, accion }),
      })

      const data = await response.json()

      if (response.ok) {
        setMensaje({ tipo: "success", texto: data.message })
        fetchListaEspera()
      } else {
        setMensaje({ tipo: "error", texto: data.error })
      }
    } catch (error) {
      setMensaje({ tipo: "error", texto: "Error al procesar" })
    } finally {
      setProcesando(null)
      setTimeout(() => setMensaje(null), 3000)
    }
  }

  const eliminarEntrada = async (entradaId: string) => {
    if (!confirm("¿Eliminar esta entrada de la lista de espera?")) return

    try {
      const response = await fetch(`/api/locales/${slug}/lista-espera?id=${entradaId}`, {
        method: "DELETE",
      })

      if (response.ok) {
        setMensaje({ tipo: "success", texto: "Entrada eliminada" })
        fetchListaEspera()
      }
    } catch (error) {
      setMensaje({ tipo: "error", texto: "Error al eliminar" })
    }
    setTimeout(() => setMensaje(null), 3000)
  }

  const getEstadoBadge = (estado: string) => {
    const estilos: Record<string, string> = {
      ESPERANDO: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300",
      NOTIFICADO: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300",
      CONVERTIDO: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300",
      EXPIRADO: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300",
    }
    return estilos[estado] || estilos.ESPERANDO
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-xl text-gray-600 dark:text-gray-400">Cargando...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <Link
            href={`/dashboard/locales/${slug}`}
            className="text-blue-600 dark:text-blue-400 hover:underline mb-4 inline-block"
          >
            ← Volver al local
          </Link>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Lista de Espera</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Gestiona las personas que esperan disponibilidad
          </p>
        </div>

        {/* Mensaje */}
        {mensaje && (
          <div
            className={`mb-6 p-4 rounded-lg flex items-center space-x-3 ${
              mensaje.tipo === "success"
                ? "bg-green-50 dark:bg-green-900/30 text-green-900 dark:text-green-300 border border-green-200 dark:border-green-800"
                : "bg-red-50 dark:bg-red-900/30 text-red-900 dark:text-red-300 border border-red-200 dark:border-red-800"
            }`}
          >
            <span className="text-2xl">{mensaje.tipo === "success" ? "✅" : "❌"}</span>
            <span>{mensaje.texto}</span>
          </div>
        )}

        {/* Estadísticas */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4 border-l-4 border-yellow-500">
            <p className="text-sm text-gray-600 dark:text-gray-400">Esperando</p>
            <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
              {stats.ESPERANDO || 0}
            </p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4 border-l-4 border-blue-500">
            <p className="text-sm text-gray-600 dark:text-gray-400">Notificados</p>
            <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
              {stats.NOTIFICADO || 0}
            </p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4 border-l-4 border-green-500">
            <p className="text-sm text-gray-600 dark:text-gray-400">Convertidos</p>
            <p className="text-2xl font-bold text-green-600 dark:text-green-400">
              {stats.CONVERTIDO || 0}
            </p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4 border-l-4 border-gray-500">
            <p className="text-sm text-gray-600 dark:text-gray-400">Expirados</p>
            <p className="text-2xl font-bold text-gray-600 dark:text-gray-400">
              {stats.EXPIRADO || 0}
            </p>
          </div>
        </div>

        {/* Filtros */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 mb-6">
          <div className="flex flex-wrap gap-2">
            {["ESPERANDO", "NOTIFICADO", "CONVERTIDO", "EXPIRADO", "TODOS"].map((estado) => (
              <button
                key={estado}
                onClick={() => setFiltroEstado(estado)}
                className={`px-4 py-2 rounded-lg font-medium transition ${
                  filtroEstado === estado
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
                }`}
              >
                {estado === "TODOS" ? "Todos" : estado.charAt(0) + estado.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Lista */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
          {listaEspera.length === 0 ? (
            <div className="p-12 text-center">
              <div className="text-5xl mb-4">📋</div>
              <p className="text-gray-600 dark:text-gray-400">No hay entradas en la lista de espera</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-700">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Cliente
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Fecha Deseada
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Personas
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Estado
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {listaEspera.map((entrada) => (
                    <tr key={entrada.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                      <td className="px-4 py-4">
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white">{entrada.nombre}</p>
                          <p className="text-sm text-gray-500 dark:text-gray-400">{entrada.email}</p>
                          <p className="text-sm text-gray-500 dark:text-gray-400">{entrada.telefono}</p>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <p className="text-gray-900 dark:text-white font-medium">
                          {format(new Date(entrada.fechaDeseada), "EEEE d 'de' MMMM", { locale: es })}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          Solicitado: {format(new Date(entrada.createdAt), "dd/MM/yyyy HH:mm")}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <span className="text-lg font-semibold text-gray-900 dark:text-white">
                          {entrada.personas}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getEstadoBadge(entrada.estado)}`}>
                          {entrada.estado}
                        </span>
                        {entrada.notificadoAt && (
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            Notificado: {format(new Date(entrada.notificadoAt), "dd/MM HH:mm")}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap gap-2">
                          {entrada.estado === "ESPERANDO" && (
                            <button
                              onClick={() => ejecutarAccion(entrada.id, "notificar")}
                              disabled={procesando === entrada.id}
                              className="px-3 py-1 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
                            >
                              {procesando === entrada.id ? "..." : "📧 Notificar"}
                            </button>
                          )}
                          {entrada.estado === "NOTIFICADO" && (
                            <button
                              onClick={() => ejecutarAccion(entrada.id, "convertir")}
                              disabled={procesando === entrada.id}
                              className="px-3 py-1 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50"
                            >
                              ✓ Convertido
                            </button>
                          )}
                          {(entrada.estado === "ESPERANDO" || entrada.estado === "NOTIFICADO") && (
                            <button
                              onClick={() => ejecutarAccion(entrada.id, "expirar")}
                              disabled={procesando === entrada.id}
                              className="px-3 py-1 bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-lg text-sm font-medium hover:bg-gray-300 dark:hover:bg-gray-500 disabled:opacity-50"
                            >
                              Expirar
                            </button>
                          )}
                          <button
                            onClick={() => eliminarEntrada(entrada.id)}
                            className="px-3 py-1 bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300 rounded-lg text-sm font-medium hover:bg-red-200 dark:hover:bg-red-800"
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
