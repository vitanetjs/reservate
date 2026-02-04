"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { format, parseISO, isBefore, startOfDay, addMonths, startOfMonth, endOfMonth, eachDayOfInterval, getDay, isSameMonth, isSameDay, addDays } from "date-fns"
import { es } from "date-fns/locale"

const DIAS_SEMANA = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo']
const DIAS_LABELS = {
  lunes: 'Lunes',
  martes: 'Martes',
  miercoles: 'Miercoles',
  jueves: 'Jueves',
  viernes: 'Viernes',
  sabado: 'Sabado',
  domingo: 'Domingo'
}

const DIAS_SEMANA_CORTO = ["Dom", "Lun", "Mar", "Mie", "Jue", "Vie", "Sab"]

export default function ConfiguracionLocalPage() {
  const params = useParams()
  const router = useRouter()
  const slug = params.slug as string

  const [local, setLocal] = useState<any>(null)
  const [config, setConfig] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{type: 'success' | 'error', text: string} | null>(null)

  // Estado para bloqueo de fechas
  const [showBlockCalendar, setShowBlockCalendar] = useState(false)
  const [blockCalendarMonth, setBlockCalendarMonth] = useState(new Date())
  const [motivoBloqueo, setMotivoBloqueo] = useState("")

  // Estado para subida de logo
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)

  useEffect(() => {
    fetchLocal()
  }, [slug])

  const fetchLocal = async () => {
    try {
      const res = await fetch(`/api/locales/${slug}`)
      const data = await res.json()

      if (data.error) {
        setMessage({ type: 'error', text: data.error })
        return
      }

      setLocal(data)

      // Asegurar que config tenga estructura completa
      const defaultConfig = {
        capacidadMaxima: 24,
        duracionReservaMinutos: 120,
        intervaloReservaMinutos: 60,
        diasBloqueados: [],
        horarios: {
          lunes: { activo: false, turnos: [] },
          martes: { activo: false, turnos: [] },
          miercoles: { activo: false, turnos: [] },
          jueves: { activo: false, turnos: [] },
          viernes: { activo: false, turnos: [] },
          sabado: { activo: false, turnos: [] },
          domingo: { activo: false, turnos: [] }
        }
      }

      const mergedConfig = {
        ...defaultConfig,
        ...data.configuracion,
        diasBloqueados: data.configuracion?.diasBloqueados || [],
        horarios: {
          ...defaultConfig.horarios,
          ...(data.configuracion?.horarios || {})
        }
      }

      setConfig(mergedConfig)
    } catch (error) {
      setMessage({ type: 'error', text: 'Error al cargar configuracion' })
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    setSaving(true)
    setMessage(null)

    try {
      const res = await fetch(`/api/locales/${slug}/configuracion`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ configuracion: config })
      })

      const data = await res.json()

      if (data.error) {
        setMessage({ type: 'error', text: data.error })
      } else {
        setMessage({ type: 'success', text: 'Configuracion guardada exitosamente!' })
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Error al guardar configuracion' })
    } finally {
      setSaving(false)
    }
  }

  const updateConfig = (path: string[], value: any) => {
    setConfig((prev: any) => {
      const newConfig = { ...prev }
      let current = newConfig

      for (let i = 0; i < path.length - 1; i++) {
        current[path[i]] = { ...current[path[i]] }
        current = current[path[i]]
      }

      current[path[path.length - 1]] = value
      return newConfig
    })
  }

  const agregarTurno = (dia: string) => {
    const turnos = config.horarios[dia].turnos || []
    updateConfig(['horarios', dia, 'turnos'], [
      ...turnos,
      { nombre: 'Nuevo turno', inicio: '12:00', fin: '16:00' }
    ])
  }

  const eliminarTurno = (dia: string, index: number) => {
    const turnos = config.horarios[dia].turnos || []
    updateConfig(['horarios', dia, 'turnos'], turnos.filter((_: any, i: number) => i !== index))
  }

  const actualizarTurno = (dia: string, index: number, field: string, value: string) => {
    const turnos = [...config.horarios[dia].turnos]
    turnos[index] = { ...turnos[index], [field]: value }
    updateConfig(['horarios', dia, 'turnos'], turnos)
  }

  // Funciones para bloqueo de fechas
  const toggleFechaBloqueada = (fecha: Date, motivo?: string) => {
    const fechaStr = format(fecha, 'yyyy-MM-dd')
    const diasBloqueados = config.diasBloqueados || []

    // Verificar si ya existe (puede ser string o objeto)
    const existeIndex = diasBloqueados.findIndex((d: any) => {
      if (typeof d === 'string') return d === fechaStr
      return d.fecha === fechaStr
    })

    if (existeIndex >= 0) {
      // Remover
      updateConfig(['diasBloqueados'], diasBloqueados.filter((_: any, i: number) => i !== existeIndex))
    } else {
      // Agregar con motivo opcional
      const nuevaFecha = motivo ? { fecha: fechaStr, motivo } : fechaStr
      updateConfig(['diasBloqueados'], [...diasBloqueados, nuevaFecha])
    }
  }

  const isFechaBloqueada = (fecha: Date): boolean => {
    const fechaStr = format(fecha, 'yyyy-MM-dd')
    const diasBloqueados = config?.diasBloqueados || []
    return diasBloqueados.some((d: any) => {
      if (typeof d === 'string') return d === fechaStr
      return d.fecha === fechaStr
    })
  }

  const getMotivoBloqueo = (fechaStr: string): string | null => {
    const diasBloqueados = config?.diasBloqueados || []
    const encontrado = diasBloqueados.find((d: any) => {
      if (typeof d === 'string') return d === fechaStr
      return d.fecha === fechaStr
    })
    if (encontrado && typeof encontrado === 'object') {
      return encontrado.motivo || null
    }
    return null
  }

  const eliminarFechaBloqueada = (fechaStr: string) => {
    const diasBloqueados = config?.diasBloqueados || []
    updateConfig(['diasBloqueados'], diasBloqueados.filter((d: any) => {
      if (typeof d === 'string') return d !== fechaStr
      return d.fecha !== fechaStr
    }))
  }

  const agregarFechaConMotivo = () => {
    if (!showBlockCalendar) return
    // Se maneja directamente en el calendario
  }

  // Funciones para manejo de logo
  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validaciones del lado del cliente
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"]
    if (!allowedTypes.includes(file.type)) {
      setMessage({ type: 'error', text: 'Tipo de archivo no permitido. Use JPG, PNG, WebP o SVG' })
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'El archivo es muy grande. Máximo 5MB' })
      return
    }

    // Mostrar preview
    const reader = new FileReader()
    reader.onload = (e) => {
      setLogoPreview(e.target?.result as string)
    }
    reader.readAsDataURL(file)

    // Subir archivo
    setUploadingLogo(true)
    try {
      const formData = new FormData()
      formData.append('logo', file)

      const res = await fetch(`/api/locales/${slug}/logo`, {
        method: 'POST',
        body: formData,
      })

      const data = await res.json()

      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Error al subir el logo' })
        setLogoPreview(null)
      } else {
        setMessage({ type: 'success', text: 'Logo actualizado correctamente' })
        updateConfig(['logo'], data.logo)
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Error al subir el logo' })
      setLogoPreview(null)
    } finally {
      setUploadingLogo(false)
    }
  }

  const handleDeleteLogo = async () => {
    if (!confirm('¿Estás seguro de eliminar el logo?')) return

    try {
      const res = await fetch(`/api/locales/${slug}/logo`, {
        method: 'DELETE',
      })

      const data = await res.json()

      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Error al eliminar el logo' })
      } else {
        setMessage({ type: 'success', text: 'Logo eliminado correctamente' })
        updateConfig(['logo'], undefined)
        setLogoPreview(null)
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Error al eliminar el logo' })
    }
  }

  // Generar días del calendario para bloqueo
  const getBlockCalendarDays = () => {
    const start = startOfMonth(blockCalendarMonth)
    const end = endOfMonth(blockCalendarMonth)
    const daysInMonth = eachDayOfInterval({ start, end })

    const firstDayOfWeek = getDay(start)
    const daysFromPrevMonth: Date[] = []

    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      daysFromPrevMonth.push(addDays(start, -i - 1))
    }

    const lastDayOfWeek = getDay(end)
    const daysFromNextMonth: Date[] = []

    for (let i = 1; i < 7 - lastDayOfWeek; i++) {
      daysFromNextMonth.push(addDays(end, i))
    }

    return [...daysFromPrevMonth, ...daysInMonth, ...daysFromNextMonth]
  }

  // Obtener fechas bloqueadas ordenadas (futuras primero)
  const getFechasBloqueadasOrdenadas = () => {
    const diasBloqueados = config?.diasBloqueados || []
    const hoy = startOfDay(new Date())

    return diasBloqueados
      .map((d: any) => {
        const fecha = typeof d === 'string' ? d : d.fecha
        const motivo = typeof d === 'object' ? d.motivo : null
        return { fecha, motivo }
      })
      .filter((d: any) => !isBefore(parseISO(d.fecha), hoy))
      .sort((a: any, b: any) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime())
  }

  const aplicarPlantilla = (tipo: string) => {
    const nuevosHorarios = { ...config.horarios }

    if (tipo === 'semana-completa') {
      // Lunes a Domingo con cena
      DIAS_SEMANA.forEach(dia => {
        nuevosHorarios[dia] = {
          activo: true,
          turnos: [{ nombre: 'Cena', inicio: '19:00', fin: '23:00' }]
        }
      })
    } else if (tipo === 'fin-semana') {
      // Solo Viernes, Sabado, Domingo
      DIAS_SEMANA.forEach(dia => {
        if (['viernes', 'sabado', 'domingo'].includes(dia)) {
          nuevosHorarios[dia] = {
            activo: true,
            turnos: [
              { nombre: 'Almuerzo', inicio: '12:00', fin: '16:00' },
              { nombre: 'Cena', inicio: '19:00', fin: '23:00' }
            ]
          }
        } else {
          nuevosHorarios[dia] = { activo: false, turnos: [] }
        }
      })
    } else if (tipo === 'restaurante') {
      // Todos los dias almuerzo y cena
      DIAS_SEMANA.forEach(dia => {
        nuevosHorarios[dia] = {
          activo: true,
          turnos: [
            { nombre: 'Almuerzo', inicio: '12:00', fin: '16:00' },
            { nombre: 'Cena', inicio: '19:00', fin: '23:00' }
          ]
        }
      })
    }

    updateConfig(['horarios'], nuevosHorarios)
    setMessage({ type: 'success', text: 'Plantilla aplicada correctamente' })
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-xl text-gray-600">Cargando...</div>
      </div>
    )
  }

  if (!local || !config) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Error al cargar</h2>
          <Link href="/dashboard" className="text-blue-600 hover:text-blue-700 underline">
            Volver al dashboard
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <Link
            href={`/dashboard/locales/${slug}`}
            className="text-blue-600 hover:text-blue-700 mb-4 inline-block"
          >
            ← Volver a {local.nombre}
          </Link>
          <h1 className="text-3xl font-bold text-gray-900">Configuracion de Reservas</h1>
          <p className="text-gray-600 mt-2">Gestiona horarios, turnos, capacidad y disponibilidad</p>
        </div>

        {/* Messages */}
        {message && (
          <div className={`mb-6 p-4 rounded-lg flex items-center space-x-3 animate-in fade-in slide-in-from-top-2 duration-300 ${
            message.type === 'success'
              ? 'bg-green-50 text-green-900 border-2 border-green-300'
              : 'bg-red-50 text-red-900 border-2 border-red-300'
          }`}>
            <span className="text-2xl">
              {message.type === 'success' ? '✅' : '❌'}
            </span>
            <div className="flex-1">
              <p className="font-semibold">{message.type === 'success' ? 'Exito' : 'Error'}</p>
              <p className="text-sm">{message.text}</p>
            </div>
            <button
              onClick={() => setMessage(null)}
              className="text-gray-500 hover:text-gray-700 text-xl"
            >
              ×
            </button>
          </div>
        )}

        <div className="space-y-6">
          {/* Logo y Branding */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">🎨 Logo y Branding</h2>
            <p className="text-sm text-gray-600 mb-4">
              Personaliza tu página de reservas con tu logo
            </p>

            <div className="flex flex-col md:flex-row gap-6">
              {/* Preview del logo */}
              <div className="flex-shrink-0">
                <div className="w-48 h-48 border-2 border-dashed border-gray-300 rounded-xl flex items-center justify-center bg-gray-50 overflow-hidden">
                  {(logoPreview || config?.logo) ? (
                    <img
                      src={logoPreview || config?.logo}
                      alt="Logo del local"
                      className="max-w-full max-h-full object-contain"
                    />
                  ) : (
                    <div className="text-center text-gray-400">
                      <span className="text-5xl block mb-2">🏪</span>
                      <span className="text-sm">Sin logo</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Controles de upload */}
              <div className="flex-1 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Subir nuevo logo
                  </label>
                  <div className="flex items-center gap-3">
                    <label className={`
                      px-4 py-2 rounded-lg font-semibold cursor-pointer transition
                      ${uploadingLogo
                        ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                        : 'bg-blue-600 text-white hover:bg-blue-700'}
                    `}>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/svg+xml"
                        onChange={handleLogoChange}
                        disabled={uploadingLogo}
                        className="hidden"
                      />
                      {uploadingLogo ? (
                        <span className="flex items-center gap-2">
                          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Subiendo...
                        </span>
                      ) : (
                        <>📤 Seleccionar archivo</>
                      )}
                    </label>

                    {(config?.logo || logoPreview) && (
                      <button
                        type="button"
                        onClick={handleDeleteLogo}
                        className="px-4 py-2 bg-red-100 text-red-700 hover:bg-red-200 rounded-lg font-semibold transition"
                      >
                        🗑️ Eliminar
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-2">
                    Formatos: JPG, PNG, WebP, SVG | Máximo: 5MB | Recomendado: 400x400px
                  </p>
                </div>

                {/* Opciones de branding adicionales */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-gray-200">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Color principal (próximamente)
                    </label>
                    <input
                      type="color"
                      value={config?.colorPrincipal || "#3B82F6"}
                      onChange={(e) => updateConfig(['colorPrincipal'], e.target.value)}
                      className="w-full h-10 rounded-lg cursor-pointer border border-gray-300"
                      disabled
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Eslogan (próximamente)
                    </label>
                    <input
                      type="text"
                      placeholder="Tu frase memorable..."
                      value={config?.eslogan || ""}
                      onChange={(e) => updateConfig(['eslogan'], e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      disabled
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Configuracion General */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Configuracion General</h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Capacidad Maxima
                </label>
                <input
                  type="number"
                  min="1"
                  value={config.capacidadMaxima}
                  onChange={(e) => updateConfig(['capacidadMaxima'], parseInt(e.target.value))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">Personas totales simultaneas</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Duracion de Reserva
                </label>
                <select
                  value={config.duracionReservaMinutos}
                  onChange={(e) => updateConfig(['duracionReservaMinutos'], parseInt(e.target.value))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value={60}>1 hora</option>
                  <option value={90}>1.5 horas</option>
                  <option value={120}>2 horas</option>
                  <option value={150}>2.5 horas</option>
                  <option value={180}>3 horas</option>
                </select>
                <p className="text-xs text-gray-500 mt-1">Tiempo promedio por mesa</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Intervalo de Bloques
                </label>
                <select
                  value={config.intervaloReservasMinutos}
                  onChange={(e) => updateConfig(['intervaloReservasMinutos'], parseInt(e.target.value))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value={15}>15 minutos</option>
                  <option value={30}>30 minutos</option>
                  <option value={60}>1 hora</option>
                  <option value={90}>1.5 horas</option>
                </select>
                <p className="text-xs text-gray-500 mt-1">Cada cuanto se puede reservar</p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Dias de anticipacion maxima
                </label>
                <input
                  type="number"
                  min="1"
                  max="90"
                  value={config.diasAnticipacionMaxima}
                  onChange={(e) => updateConfig(['diasAnticipacionMaxima'], parseInt(e.target.value))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">Cuantos dias adelante pueden reservar</p>
              </div>

              <div className="flex items-center space-x-6 mt-6">
                <label className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={config.permitirReservasMismoDia}
                    onChange={(e) => updateConfig(['permitirReservasMismoDia'], e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="text-sm text-gray-700">Permitir reservas el mismo dia</span>
                </label>
              </div>
            </div>
          </div>

          {/* Horarios por Dia */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Horarios por Dia</h2>
                  <p className="text-sm text-gray-600 mt-1">Configura turnos para cada dia de la semana</p>
                </div>
                <div className="text-sm">
                  <span className="text-gray-600">Dias activos: </span>
                  <span className="font-bold text-blue-600">
                    {config?.horarios ? DIAS_SEMANA.filter(dia => config.horarios[dia]?.activo).length : 0}/7
                  </span>
                </div>
              </div>

              {/* Plantillas rapidas */}
              <div className="flex flex-wrap gap-2 mt-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
                <span className="text-sm font-medium text-gray-700 self-center">Plantillas rapidas:</span>
                <button
                  type="button"
                  onClick={() => aplicarPlantilla('fin-semana')}
                  className="px-3 py-1.5 bg-purple-100 text-purple-700 hover:bg-purple-200 rounded-lg text-sm font-medium transition"
                >
                  🍷 Fin de semana
                </button>
                <button
                  type="button"
                  onClick={() => aplicarPlantilla('semana-completa')}
                  className="px-3 py-1.5 bg-green-100 text-green-700 hover:bg-green-200 rounded-lg text-sm font-medium transition"
                >
                  📅 Toda la semana
                </button>
                <button
                  type="button"
                  onClick={() => aplicarPlantilla('restaurante')}
                  className="px-3 py-1.5 bg-orange-100 text-orange-700 hover:bg-orange-200 rounded-lg text-sm font-medium transition"
                >
                  🍽️ Restaurante (Almuerzo + Cena)
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {DIAS_SEMANA.map((dia) => {
                const numTurnos = config?.horarios?.[dia]?.turnos?.length || 0
                const isActivo = config?.horarios?.[dia]?.activo ?? true

                return (
                  <div key={dia} className={`border-2 rounded-lg p-4 transition ${
                    isActivo ? 'border-blue-200 bg-blue-50/30' : 'border-gray-200 bg-gray-50'
                  }`}>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center space-x-3">
                        <input
                          type="checkbox"
                          checked={isActivo}
                          onChange={(e) => updateConfig(['horarios', dia, 'activo'], e.target.checked)}
                          className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                        />
                        <h3 className="text-lg font-semibold text-gray-900">
                          {DIAS_LABELS[dia as keyof typeof DIAS_LABELS]}
                        </h3>
                        {isActivo && numTurnos > 0 && (
                          <span className="px-2 py-1 bg-blue-600 text-white text-xs font-semibold rounded-full">
                            {numTurnos} {numTurnos === 1 ? 'turno' : 'turnos'}
                          </span>
                        )}
                        {!isActivo && (
                          <span className="px-2 py-1 bg-gray-400 text-white text-xs font-semibold rounded-full">
                            Cerrado
                          </span>
                        )}
                      </div>

                      {isActivo && (
                        <button
                          type="button"
                          onClick={() => agregarTurno(dia)}
                          className="px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-100 rounded-lg font-medium transition"
                        >
                          + Agregar turno
                        </button>
                      )}
                    </div>

                    {isActivo && (
                      <div className="space-y-2">
                        {(config?.horarios?.[dia]?.turnos || []).map((turno: any, index: number) => (
                          <div key={index} className="flex items-center space-x-2 bg-white border border-gray-200 p-3 rounded-lg hover:border-blue-300 transition">
                            <div className="flex-1">
                              <input
                                type="text"
                                value={turno.nombre}
                                onChange={(e) => actualizarTurno(dia, index, 'nombre', e.target.value)}
                                placeholder="Ej: Almuerzo, Cena"
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm font-medium"
                              />
                            </div>
                            <div className="flex items-center space-x-2">
                              <input
                                type="time"
                                value={turno.inicio}
                                onChange={(e) => actualizarTurno(dia, index, 'inicio', e.target.value)}
                                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                              />
                              <span className="text-gray-400 font-bold">→</span>
                              <input
                                type="time"
                                value={turno.fin}
                                onChange={(e) => actualizarTurno(dia, index, 'fin', e.target.value)}
                                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => eliminarTurno(dia, index)}
                              className="px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg font-medium text-sm transition"
                              title="Eliminar turno"
                            >
                              🗑️
                            </button>
                          </div>
                        ))}

                        {(!config?.horarios?.[dia]?.turnos || config?.horarios?.[dia]?.turnos?.length === 0) && (
                          <p className="text-sm text-gray-500 italic">No hay turnos configurados. Haz click en "Agregar turno"</p>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Bloqueo de Fechas Especiales */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-bold text-gray-900">🚫 Fechas Bloqueadas</h2>
                <p className="text-sm text-gray-600 mt-1">
                  Bloquea días específicos (feriados, vacaciones, mantenimiento, etc.)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBlockCalendar(!showBlockCalendar)}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-semibold transition flex items-center space-x-2"
              >
                <span>{showBlockCalendar ? '✕ Cerrar' : '+ Bloquear fecha'}</span>
              </button>
            </div>

            {/* Calendario para bloquear fechas */}
            {showBlockCalendar && (
              <div className="mb-6 p-4 bg-red-50 border-2 border-red-200 rounded-xl">
                <div className="flex flex-col md:flex-row gap-4">
                  {/* Calendario */}
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-3">
                      <button
                        type="button"
                        onClick={() => setBlockCalendarMonth(addMonths(blockCalendarMonth, -1))}
                        className="w-8 h-8 flex items-center justify-center hover:bg-red-100 rounded-full transition text-lg"
                      >
                        ←
                      </button>
                      <h3 className="text-base font-semibold capitalize text-gray-900">
                        {format(blockCalendarMonth, "MMMM yyyy", { locale: es })}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setBlockCalendarMonth(addMonths(blockCalendarMonth, 1))}
                        className="w-8 h-8 flex items-center justify-center hover:bg-red-100 rounded-full transition text-lg"
                      >
                        →
                      </button>
                    </div>

                    <div className="bg-white border border-gray-200 rounded-lg p-3">
                      <div className="grid grid-cols-7 gap-1 mb-2">
                        {DIAS_SEMANA_CORTO.map((dia) => (
                          <div key={dia} className="text-center text-xs font-semibold text-gray-600 py-1">
                            {dia}
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-7 gap-1">
                        {getBlockCalendarDays().map((day, index) => {
                          const isCurrentMonth = isSameMonth(day, blockCalendarMonth)
                          const isPast = isBefore(day, startOfDay(new Date()))
                          const isBlocked = isFechaBloqueada(day)

                          return (
                            <button
                              key={index}
                              type="button"
                              onClick={() => !isPast && isCurrentMonth && toggleFechaBloqueada(day, motivoBloqueo || undefined)}
                              disabled={isPast || !isCurrentMonth}
                              className={`
                                w-9 h-9 rounded-full text-xs font-medium transition flex items-center justify-center
                                ${!isCurrentMonth ? "text-gray-300 bg-transparent cursor-default" : ""}
                                ${isCurrentMonth && isPast ? "text-gray-300 bg-gray-100 cursor-not-allowed" : ""}
                                ${isCurrentMonth && !isPast && !isBlocked ? "bg-green-100 text-green-800 hover:bg-red-200 hover:text-red-800" : ""}
                                ${isCurrentMonth && !isPast && isBlocked ? "bg-red-500 text-white hover:bg-red-600 ring-2 ring-red-300" : ""}
                              `}
                              title={isBlocked ? "Click para desbloquear" : "Click para bloquear"}
                            >
                              {format(day, "d")}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <p className="text-xs text-gray-600 mt-2 text-center">
                      🟢 Disponible | 🔴 Bloqueado | Click para cambiar
                    </p>
                  </div>

                  {/* Motivo del bloqueo */}
                  <div className="md:w-64">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Motivo (opcional)
                    </label>
                    <input
                      type="text"
                      value={motivoBloqueo}
                      onChange={(e) => setMotivoBloqueo(e.target.value)}
                      placeholder="Ej: Feriado, Vacaciones..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 text-sm"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      El motivo se aplicará a las nuevas fechas que bloquees
                    </p>

                    <div className="mt-4 space-y-2">
                      <p className="text-sm font-medium text-gray-700">Bloqueos rápidos:</p>
                      <button
                        type="button"
                        onClick={() => {
                          setMotivoBloqueo("Feriado")
                        }}
                        className="w-full px-3 py-2 text-sm bg-orange-100 text-orange-700 hover:bg-orange-200 rounded-lg font-medium transition text-left"
                      >
                        🎉 Feriado
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMotivoBloqueo("Vacaciones")
                        }}
                        className="w-full px-3 py-2 text-sm bg-blue-100 text-blue-700 hover:bg-blue-200 rounded-lg font-medium transition text-left"
                      >
                        ✈️ Vacaciones
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMotivoBloqueo("Mantenimiento")
                        }}
                        className="w-full px-3 py-2 text-sm bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-lg font-medium transition text-left"
                      >
                        🔧 Mantenimiento
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMotivoBloqueo("Evento privado")
                        }}
                        className="w-full px-3 py-2 text-sm bg-purple-100 text-purple-700 hover:bg-purple-200 rounded-lg font-medium transition text-left"
                      >
                        🎊 Evento privado
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Lista de fechas bloqueadas */}
            <div>
              {getFechasBloqueadasOrdenadas().length === 0 ? (
                <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border-2 border-dashed border-gray-200">
                  <span className="text-4xl mb-2 block">📅</span>
                  <p>No hay fechas bloqueadas próximas</p>
                  <p className="text-sm">Usa el calendario para bloquear días específicos</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-700 mb-3">
                    Próximas fechas bloqueadas ({getFechasBloqueadasOrdenadas().length}):
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                    {getFechasBloqueadasOrdenadas().map((item: any) => (
                      <div
                        key={item.fecha}
                        className="flex items-center justify-between bg-red-50 border border-red-200 rounded-lg px-3 py-2"
                      >
                        <div className="flex-1">
                          <p className="font-medium text-gray-900 text-sm">
                            {format(parseISO(item.fecha), "EEEE d 'de' MMMM", { locale: es })}
                          </p>
                          {item.motivo && (
                            <p className="text-xs text-red-600">{item.motivo}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => eliminarFechaBloqueada(item.fecha)}
                          className="ml-2 px-2 py-1 text-red-600 hover:bg-red-100 rounded text-sm font-medium transition"
                          title="Eliminar bloqueo"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Boton Guardar */}
          <div className="flex justify-end space-x-4">
            <Link
              href={`/dashboard/locales/${slug}`}
              className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-semibold transition"
            >
              Cancelar
            </Link>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold transition disabled:bg-gray-400"
            >
              {saving ? 'Guardando...' : 'Guardar Configuracion'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
