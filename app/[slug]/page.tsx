"use client"

import { useState, useEffect } from "react"
import { useParams } from "next/navigation"
import { format, addDays, startOfWeek, parseISO, startOfMonth, endOfMonth, addMonths, isSameMonth, isSameDay, getDay, eachDayOfInterval } from "date-fns"
import { es } from "date-fns/locale"

const DIAS_SEMANA = ["Dom", "Lun", "Mar", "Mie", "Jue", "Vie", "Sab"]
const DIAS_SEMANA_LARGO = ["Domingo", "Lunes", "Martes", "Miercoles", "Jueves", "Viernes", "Sabado"]

export default function ReservaPublicaPage() {
  const params = useParams()
  const slug = params.slug as string

  const [loading, setLoading] = useState(true)
  const [local, setLocal] = useState<any>(null)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)
  const [reservaConfirmada, setReservaConfirmada] = useState<any>(null)

  // Form state
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [selectedTime, setSelectedTime] = useState<string>("")
  const [nombre, setNombre] = useState("")
  const [email, setEmail] = useState("")
  const [telefono, setTelefono] = useState("")
  const [adultos, setAdultos] = useState(0)
  const [notas, setNotas] = useState("")
  const [disponibilidad, setDisponibilidad] = useState<any>(null)
  const [submitting, setSubmitting] = useState(false)

  // Cargar configuracion del local
  useEffect(() => {
    const fetchLocal = async () => {
      try {
        const response = await fetch(`/api/reservas?local=${slug}`)
        const data = await response.json()

        if (!response.ok) {
          setError(data.error || "Local no encontrado")
          setLoading(false)
          return
        }

        setLocal(data.local)
        setLoading(false)
      } catch (error) {
        setError("Error al cargar el local")
        setLoading(false)
      }
    }

    fetchLocal()
  }, [slug])

  // Cargar disponibilidad cuando se selecciona una fecha
  useEffect(() => {
    if (!selectedDate || !local) return

    const fetchDisponibilidad = async () => {
      try {
        const fechaISO = selectedDate.toISOString()
        const response = await fetch(
          `/api/reservas?local=${slug}&fecha=${fechaISO}`
        )
        const data = await response.json()

        if (response.ok) {
          setDisponibilidad(data.disponibilidad)
        }
      } catch (error) {
        console.error("Error al cargar disponibilidad:", error)
      }
    }

    fetchDisponibilidad()
  }, [selectedDate, slug, local])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSubmitting(true)

    if (!selectedDate) {
      setError("Por favor selecciona una fecha")
      setSubmitting(false)
      return
    }

    if (!selectedTime) {
      setError("Por favor selecciona un horario")
      setSubmitting(false)
      return
    }

    try {
      const response = await fetch("/api/reservas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          localSlug: slug,
          nombre,
          email,
          telefono,
          fecha: selectedDate.toISOString(),
          personas: adultos,
          notas: `Horario: ${selectedTime}${notas ? ` | ${notas}` : ""}`,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || "Error al crear la reserva")
        setSubmitting(false)
        return
      }

      // Guardar detalles de la reserva antes de resetear
      setReservaConfirmada({
        nombre,
        email,
        telefono,
        fecha: selectedDate,
        horario: selectedTime,
        personas: adultos,
        local: local.nombre,
      })

      setSuccess(true)
      setSubmitting(false)

      // Resetear formulario
      setNombre("")
      setEmail("")
      setTelefono("")
      setAdultos(0)
      setNotas("")
      setSelectedDate(null)
      setSelectedTime("")
      setDisponibilidad(null)
    } catch (error) {
      setError("Ocurrio un error. Intenta nuevamente.")
      setSubmitting(false)
    }
  }

  // Generar slots de horario basados en la configuracion
  const getTimeSlots = () => {
    if (!local || !selectedDate) return []

    const config = local.configuracion

    // Obtener el dia de la semana
    const diaSemana = getDay(selectedDate)
    const diasMap: { [key: number]: string } = {
      0: 'domingo',
      1: 'lunes',
      2: 'martes',
      3: 'miercoles',
      4: 'jueves',
      5: 'viernes',
      6: 'sabado'
    }
    const nombreDia = diasMap[diaSemana]

    // Obtener configuracion del dia
    const configuracionDia = config.horarios?.[nombreDia]

    if (!configuracionDia || !configuracionDia.activo || !configuracionDia.turnos) {
      return []
    }

    const slots: string[] = []
    const intervalo = config.intervaloReservasMinutos || 60
    const duracion = config.duracionReservaMinutos || 120

    // Generar slots para cada turno
    configuracionDia.turnos.forEach((turno: any) => {
      const [horaInicio, minInicio] = turno.inicio.split(":").map(Number)
      const [horaFin, minFin] = turno.fin.split(":").map(Number)

      let currentHour = horaInicio
      let currentMin = minInicio

      while (currentHour < horaFin || (currentHour === horaFin && currentMin < minFin)) {
        const timeString = `${String(currentHour).padStart(2, "0")}:${String(currentMin).padStart(2, "0")}`

        // Verificar que haya tiempo suficiente para la duracion completa
        const slotMinutos = currentHour * 60 + currentMin
        const finTurnoMinutos = horaFin * 60 + minFin
        const finReservaMinutos = slotMinutos + duracion

        if (finReservaMinutos <= finTurnoMinutos) {
          slots.push(timeString)
        }

        // Incrementar por el intervalo configurado
        currentMin += intervalo
        if (currentMin >= 60) {
          currentHour += Math.floor(currentMin / 60)
          currentMin = currentMin % 60
        }
      }
    })

    return slots
  }

  // Generar dias del mes para el calendario
  const getDaysInMonth = () => {
    const start = startOfMonth(currentMonth)
    const end = endOfMonth(currentMonth)

    // Obtener todos los dias del mes
    const daysInMonth = eachDayOfInterval({ start, end })

    // Agregar dias del mes anterior para completar la semana
    const firstDayOfWeek = getDay(start)
    const daysFromPrevMonth: Date[] = []

    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      daysFromPrevMonth.push(addDays(start, -i - 1))
    }

    // Agregar dias del mes siguiente para completar la semana
    const lastDayOfWeek = getDay(end)
    const daysFromNextMonth: Date[] = []

    for (let i = 1; i < 7 - lastDayOfWeek; i++) {
      daysFromNextMonth.push(addDays(end, i))
    }

    return [...daysFromPrevMonth, ...daysInMonth, ...daysFromNextMonth]
  }

  // Verificar si un dia esta disponible
  const isDayAvailable = (day: Date) => {
    if (!local) return false

    const config = local.configuracion
    const dayOfWeek = getDay(day)

    // Mapa de dias
    const diasMap: { [key: number]: string } = {
      0: 'domingo',
      1: 'lunes',
      2: 'martes',
      3: 'miercoles',
      4: 'jueves',
      5: 'viernes',
      6: 'sabado'
    }
    const nombreDia = diasMap[dayOfWeek]

    // Verificar que el dia este configurado y activo
    const configuracionDia = config.horarios?.[nombreDia]
    if (!configuracionDia || !configuracionDia.activo) {
      return false
    }

    // Verificar que tenga turnos
    if (!configuracionDia.turnos || configuracionDia.turnos.length === 0) {
      return false
    }

    // Verificar que no sea una fecha pasada
    const hoy = new Date()
    hoy.setHours(0, 0, 0, 0)
    const dayDate = new Date(day)
    dayDate.setHours(0, 0, 0, 0)

    if (dayDate < hoy) {
      return false
    }

    // Verificar que no este en dias bloqueados
    const fechaStr = format(day, 'yyyy-MM-dd')
    if (config.diasBloqueados && config.diasBloqueados.includes(fechaStr)) {
      return false
    }

    // Verificar anticipacion maxima
    if (config.diasAnticipacionMaxima) {
      const maxDate = addDays(hoy, config.diasAnticipacionMaxima)
      if (dayDate > maxDate) {
        return false
      }
    }

    return true
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="text-6xl mb-4">⏳</div>
          <p className="text-gray-600">Cargando...</p>
        </div>
      </div>
    )
  }

  if (error && !local) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center max-w-md">
          <div className="text-6xl mb-4">❌</div>
          <h2 className="text-2xl font-semibold text-gray-900 mb-2">
            Local no encontrado
          </h2>
          <p className="text-gray-600">{error}</p>
        </div>
      </div>
    )
  }

  if (success && reservaConfirmada) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 py-8 px-4">
        <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 p-6 sm:p-12 text-center max-w-lg w-full">
          {/* Success Icon */}
          <div className="mb-6">
            <div className="w-20 h-20 sm:w-24 sm:h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-12 h-12 sm:w-14 sm:h-14 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">
              ¡Reserva Confirmada!
            </h2>
            <p className="text-sm sm:text-base text-gray-600">
              Tu mesa está reservada en {reservaConfirmada.local}
            </p>
          </div>

          {/* Reservation Details */}
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-5 sm:p-6 mb-6 text-left border border-blue-100">
            <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-4 text-center">
              Detalles de tu Reserva
            </h3>

            <div className="space-y-3">
              {/* Name */}
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <span className="text-lg">👤</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-gray-500 uppercase tracking-wide">Nombre</p>
                  <p className="text-sm sm:text-base font-semibold text-gray-900 truncate">
                    {reservaConfirmada.nombre}
                  </p>
                </div>
              </div>

              {/* Date */}
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <span className="text-lg">📅</span>
                </div>
                <div className="flex-1">
                  <p className="text-xs text-gray-500 uppercase tracking-wide">Fecha</p>
                  <p className="text-sm sm:text-base font-semibold text-gray-900">
                    {format(reservaConfirmada.fecha, "EEEE d 'de' MMMM, yyyy", { locale: es })}
                  </p>
                </div>
              </div>

              {/* Time */}
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <span className="text-lg">🕐</span>
                </div>
                <div className="flex-1">
                  <p className="text-xs text-gray-500 uppercase tracking-wide">Horario</p>
                  <p className="text-sm sm:text-base font-semibold text-gray-900">
                    {reservaConfirmada.horario}
                  </p>
                </div>
              </div>

              {/* Guests */}
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <span className="text-lg">👶</span>
                </div>
                <div className="flex-1">
                  <p className="text-xs text-gray-500 uppercase tracking-wide">Niños</p>
                  <p className="text-sm sm:text-base font-semibold text-gray-900">
                    {reservaConfirmada.personas} {reservaConfirmada.personas === 1 ? 'niño' : 'niños'}
                  </p>
                </div>
              </div>

              {/* Email */}
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-pink-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <span className="text-lg">📧</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-gray-500 uppercase tracking-wide">Email</p>
                  <p className="text-sm sm:text-base font-semibold text-gray-900 truncate">
                    {reservaConfirmada.email}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Info Message */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
            <p className="text-xs sm:text-sm text-blue-900">
              📧 Hemos enviado un correo de confirmación a <span className="font-semibold">{reservaConfirmada.email}</span>
            </p>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={() => {
                setSuccess(false)
                setReservaConfirmada(null)
              }}
              className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold py-4 px-6 rounded-xl transition shadow-lg shadow-blue-200 text-sm sm:text-base"
            >
              Hacer otra reserva
            </button>
            <button
              onClick={() => window.print()}
              className="flex-1 bg-white border-2 border-gray-300 hover:border-gray-400 text-gray-700 font-semibold py-4 px-6 rounded-xl transition text-sm sm:text-base"
            >
              Imprimir
            </button>
          </div>

          {/* Footer */}
          <div className="mt-8 pt-6 border-t border-gray-200">
            <p className="text-xs text-gray-500">
              ¿Necesitas cancelar o modificar? Contáctanos por teléfono
            </p>
          </div>
        </div>
      </div>
    )
  }

  const config = local.configuracion
  const daysInMonth = getDaysInMonth()
  const timeSlots = getTimeSlots()

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 py-4 sm:py-12 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white p-5 sm:p-8 relative overflow-hidden">
            <div className="relative z-10 flex items-center gap-4">
              {/* Logo del local si existe */}
              {config.logo && (
                <div className="flex-shrink-0 w-16 h-16 sm:w-20 sm:h-20 bg-white rounded-xl p-2 shadow-lg">
                  <img
                    src={config.logo}
                    alt={`Logo de ${local.nombre}`}
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
              <div className="flex-1">
                <h1 className="text-2xl sm:text-4xl font-bold mb-2 sm:mb-3">{local.nombre}</h1>
                <div className="flex items-center space-x-3 sm:space-x-4 text-blue-50">
                  <div className="flex items-center space-x-1.5 sm:space-x-2">
                    <span className="text-xl sm:text-2xl">👥</span>
                    <span className="text-xs sm:text-sm">Hasta {config.capacidadMaxima} personas</span>
                  </div>
                </div>
                <p className="text-blue-100 text-xs sm:text-sm mt-2 sm:mt-3 font-medium">
                  📅 Selecciona tu fecha y horario preferido
                </p>
              </div>
            </div>
            <div className="absolute top-0 right-0 w-64 h-64 bg-white opacity-5 rounded-full -mr-32 -mt-32"></div>
          </div>

          {/* Formulario */}
          <div className="p-5 sm:p-8">
            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                  {error}
                </div>
              )}

              <div className="space-y-6">
                {/* Calendario compacto */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-3">
                    Selecciona una fecha *
                  </label>

                  {/* Navegacion de mes */}
                  <div className="flex items-center justify-between mb-3 max-w-sm">
                    <button
                      type="button"
                      onClick={() => setCurrentMonth(addMonths(currentMonth, -1))}
                      className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 rounded-full transition text-lg"
                    >
                      ←
                    </button>
                    <h3 className="text-base font-semibold capitalize">
                      {format(currentMonth, "MMMM yyyy", { locale: es })}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                      className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 rounded-full transition text-lg"
                    >
                      →
                    </button>
                  </div>

                  {/* Calendario */}
                  <div className="max-w-sm bg-white border border-gray-200 rounded-lg p-3">
                    {/* Dias de la semana */}
                    <div className="grid grid-cols-7 gap-1 mb-2">
                      {DIAS_SEMANA.map((dia) => (
                        <div
                          key={dia}
                          className="text-center text-xs font-semibold text-gray-600 py-1"
                        >
                          {dia}
                        </div>
                      ))}
                    </div>

                    {/* Dias del mes */}
                    <div className="grid grid-cols-7 gap-1">
                      {daysInMonth.map((day, index) => {
                        const isCurrentMonth = isSameMonth(day, currentMonth)
                        const isAvailable = isDayAvailable(day)
                        const isSelected = selectedDate && isSameDay(day, selectedDate)

                        return (
                          <button
                            key={index}
                            type="button"
                            onClick={() => isAvailable && setSelectedDate(day)}
                            disabled={!isAvailable}
                            className={`
                              w-9 h-9 rounded-full text-xs font-medium transition flex items-center justify-center
                              ${!isCurrentMonth ? "text-gray-300 bg-transparent" : ""}
                              ${isCurrentMonth && !isAvailable ? "bg-gray-200 text-gray-400 cursor-not-allowed" : ""}
                              ${isCurrentMonth && isAvailable && !isSelected ? "bg-yellow-400 text-gray-900 hover:bg-yellow-500" : ""}
                              ${isSelected ? "bg-purple-600 text-white font-bold ring-2 ring-purple-300" : ""}
                            `}
                          >
                            {format(day, "d")}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {selectedDate && (
                    <div className="mt-3 max-w-sm">
                      <p className="text-sm text-gray-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
                        <span className="font-semibold">Fecha:</span>{" "}
                        {DIAS_SEMANA_LARGO[getDay(selectedDate)]}, {format(selectedDate, "d 'de' MMMM 'de' yyyy", { locale: es })}
                      </p>
                    </div>
                  )}
                </div>

                {/* Detalles de la reserva */}
                <div className="space-y-4 max-w-sm">
                  {/* Selector de niños */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Numero de Niños *
                    </label>
                    <select
                      value={adultos}
                      onChange={(e) => setAdultos(parseInt(e.target.value))}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value={0} disabled>
                        Selecciona cantidad de niños
                      </option>
                      {[...Array(Math.min(20, disponibilidad?.personasDisponibles || config.capacidadMaxima))].map((_, i) => (
                        <option key={i + 1} value={i + 1}>
                          {i + 1} {i + 1 === 1 ? "niño" : "niños"}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Mensaje informativo */}
                  {!selectedDate && (
                    <div className="bg-blue-50 border border-blue-200 p-3 rounded-lg">
                      <p className="text-sm text-blue-900">
                        Selecciona una fecha en el calendario para ver los horarios disponibles
                      </p>
                    </div>
                  )}

                  {/* Selector de horario */}
                  {selectedDate && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Selecciona un horario *
                      </label>
                      <div className="mb-3 bg-blue-50 border border-blue-200 p-3 rounded-lg">
                        <p className="text-xs text-blue-900">
                          ⏱️ Cada bloque tiene una duración de{" "}
                          <span className="font-semibold">
                            {Math.floor((local.configuracion as any).duracionReservaMinutos / 60)} hora
                            {(local.configuracion as any).duracionReservaMinutos >= 120 ? "s" : ""}
                          </span>
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        {timeSlots.map((time) => (
                          <button
                            key={time}
                            type="button"
                            onClick={() => setSelectedTime(time)}
                            className={`
                              px-4 py-4 sm:py-3 rounded-lg border-2 transition font-medium text-base sm:text-sm
                              ${selectedTime === time
                                ? "border-blue-600 bg-blue-50 text-blue-700"
                                : "border-gray-200 hover:border-blue-300 text-gray-700"}
                            `}
                          >
                            {time}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Disponibilidad */}
                  {disponibilidad && (
                    <div className="bg-green-50 border border-green-200 p-3 rounded-lg">
                      <p className="text-sm text-green-900">
                        <span className="font-semibold">Disponibilidad:</span>{" "}
                        {disponibilidad.personasDisponibles} de{" "}
                        {disponibilidad.capacidadMaxima} lugares disponibles
                      </p>
                    </div>
                  )}

                  {/* Datos personales */}
                  <div>
                    <label className="block text-sm font-bold text-gray-900 mb-1">
                      Contacto *
                    </label>
                    <p className="text-xs text-gray-600 mb-2">
                      Nombre del padre / madre / cuidador
                    </p>
                    <input
                      type="text"
                      required
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Ej: María García"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="tu@email.com"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Telefono *
                    </label>
                    <input
                      type="tel"
                      required
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="+51 999 999 999"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Notas adicionales (opcional)
                    </label>
                    <textarea
                      value={notas}
                      onChange={(e) => setNotas(e.target.value)}
                      rows={3}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Alguna informacion adicional..."
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !selectedDate || !selectedTime || adultos === 0}
                    className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold py-5 sm:py-4 px-6 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed text-lg shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 flex items-center justify-center space-x-2"
                  >
                    {submitting ? (
                      <>
                        <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        <span>Procesando...</span>
                      </>
                    ) : (
                      <>
                        <span>✓</span>
                        <span>Confirmar Reserva</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Footer con branding */}
          <div className="bg-gray-50 px-5 sm:px-8 py-4 sm:py-6 border-t border-gray-100">
            <div className="flex flex-col sm:flex-row items-center justify-between text-xs sm:text-sm gap-2 sm:gap-0">
              <div className="text-gray-600">
                ¿Necesitas ayuda? Contactanos
              </div>
              <div className="flex items-center space-x-2">
                <span className="text-gray-500">Powered by</span>
                <span className="font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600 text-base sm:text-lg">
                  RESERVATE
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
