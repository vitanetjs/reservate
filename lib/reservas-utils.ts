import { parseISO, format, addMinutes, isAfter, isBefore, getDay } from 'date-fns'

const DIAS_SEMANA_MAP: { [key: number]: string } = {
  0: 'domingo',
  1: 'lunes',
  2: 'martes',
  3: 'miercoles',
  4: 'jueves',
  5: 'viernes',
  6: 'sabado'
}

export interface Turno {
  nombre: string
  inicio: string
  fin: string
}

export interface ConfiguracionLocal {
  capacidadMaxima: number
  duracionReservaMinutos: number
  intervaloReservasMinutos: number
  diasOperacion: number[]
  horarios: {
    [dia: string]: {
      activo: boolean
      turnos: Turno[]
    }
  }
  diasBloqueados: string[]
  permitirReservasMismoDia: boolean
  diasAnticipacionMaxima: number
}

/**
 * Obtiene los turnos disponibles para un dia especifico
 */
export function getTurnosDelDia(config: ConfiguracionLocal, fecha: Date): Turno[] {
  const diaSemana = getDay(fecha)
  const nombreDia = DIAS_SEMANA_MAP[diaSemana]

  const configuracionDia = config.horarios[nombreDia]

  if (!configuracionDia || !configuracionDia.activo) {
    return []
  }

  return configuracionDia.turnos || []
}

/**
 * Genera todos los slots de tiempo disponibles para un dia
 * considerando todos los turnos configurados
 */
export function generarSlotsDelDia(config: ConfiguracionLocal, fecha: Date): string[] {
  const turnos = getTurnosDelDia(config, fecha)

  if (turnos.length === 0) {
    return []
  }

  const slots: string[] = []

  turnos.forEach((turno) => {
    const [horaInicio, minInicio] = turno.inicio.split(':').map(Number)
    const [horaFin, minFin] = turno.fin.split(':').map(Number)

    let currentHora = horaInicio
    let currentMin = minInicio

    // Generar slots hasta el fin del turno
    while (currentHora < horaFin || (currentHora === horaFin && currentMin < minFin)) {
      const slotTime = `${String(currentHora).padStart(2, '0')}:${String(currentMin).padStart(2, '0')}`

      // Verificar si hay tiempo suficiente para la duracion de la reserva
      const [slotH, slotM] = [currentHora, currentMin]
      const finReservaMin = slotH * 60 + slotM + config.duracionReservaMinutos
      const finTurnoMin = horaFin * 60 + minFin

      // Solo agregar el slot si la reserva completa cabe en el turno
      if (finReservaMin <= finTurnoMin) {
        slots.push(slotTime)
      }

      // Avanzar al siguiente intervalo
      currentMin += config.intervaloReservasMinutos

      if (currentMin >= 60) {
        currentHora += Math.floor(currentMin / 60)
        currentMin = currentMin % 60
      }
    }
  })

  return slots
}

/**
 * Verifica si un dia esta disponible para reservas
 */
export function isDiaDisponible(config: ConfiguracionLocal, fecha: Date): boolean {
  const diaSemana = getDay(fecha)
  const fechaStr = format(fecha, 'yyyy-MM-dd')

  // Verificar si esta en dias bloqueados
  if (config.diasBloqueados.includes(fechaStr)) {
    return false
  }

  // Verificar si el dia de la semana esta activo
  const nombreDia = DIAS_SEMANA_MAP[diaSemana]
  const configuracionDia = config.horarios[nombreDia]

  if (!configuracionDia || !configuracionDia.activo) {
    return false
  }

  // Verificar si tiene turnos configurados
  if (!configuracionDia.turnos || configuracionDia.turnos.length === 0) {
    return false
  }

  return true
}

/**
 * Calcula la capacidad disponible para un slot especifico
 * considerando la rotacion (reservas que ya salieron)
 */
export function calcularDisponibilidadSlot(
  config: ConfiguracionLocal,
  fecha: Date,
  hora: string,
  reservasExistentes: Array<{ fecha: Date; personas: number; notas: string | null }>
): { disponible: number; ocupado: number } {
  const fechaHoraSlot = parseISO(`${format(fecha, 'yyyy-MM-dd')}T${hora}:00`)

  // Filtrar reservas que se solapan con este slot
  const reservasActivas = reservasExistentes.filter((reserva) => {
    const inicioReserva = new Date(reserva.fecha)

    // Intentar extraer la hora de las notas si existe
    let horarioReserva = format(inicioReserva, 'HH:mm')
    if (reserva.notas && reserva.notas.includes('Horario:')) {
      const match = reserva.notas.match(/Horario:\s*(\d{2}:\d{2})/)
      if (match) {
        horarioReserva = match[1]
      }
    }

    const fechaHoraReserva = parseISO(`${format(inicioReserva, 'yyyy-MM-dd')}T${horarioReserva}:00`)
    const finReserva = addMinutes(fechaHoraReserva, config.duracionReservaMinutos)

    // La reserva esta activa si:
    // - Empieza antes o al mismo tiempo que nuestro slot
    // - Y termina despues de que empieza nuestro slot
    return (
      (isBefore(fechaHoraReserva, fechaHoraSlot) || fechaHoraReserva.getTime() === fechaHoraSlot.getTime()) &&
      isAfter(finReserva, fechaHoraSlot)
    )
  })

  const personasOcupadas = reservasActivas.reduce((sum, r) => sum + r.personas, 0)
  const personasDisponibles = config.capacidadMaxima - personasOcupadas

  return {
    disponible: Math.max(0, personasDisponibles),
    ocupado: personasOcupadas
  }
}
