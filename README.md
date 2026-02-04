# 🍽️ RESERVATE

Sistema profesional de gestión de reservas multi-tenant construido con Next.js 16, TypeScript, Prisma y PostgreSQL.

## 🌟 Características Principales

### Para Clientes
- ✅ Formulario de reserva público y responsive
- ✅ Selección de fecha con calendario interactivo
- ✅ Bloques horarios dinámicos según configuración
- ✅ Validación de capacidad por bloque horario
- ✅ Confirmación automática por WhatsApp
- ✅ Recordatorios 24h antes de la reserva
- ✅ Página de confirmación con detalles completos
- ✅ Optimizado para móviles

### Para Administradores
- ✅ Dashboard con estadísticas globales
- ✅ Panel de gestión por local
- ✅ Vista de calendario mensual
- ✅ Gráficas de tendencias y estadísticas
- ✅ Búsqueda y filtros de reservas
- ✅ **Búsqueda avanzada** con filtros por fecha (Hoy, Esta semana, Este mes)
- ✅ Exportación a CSV
- ✅ Envío manual de recordatorios
- ✅ Cancelación de reservas
- ✅ **Marcar No-Show** - Registrar clientes que no se presentaron
- ✅ Configuración flexible de horarios y turnos
- ✅ **Fechas bloqueadas** - Bloquear días específicos
- ✅ **QR Code** - Generar código QR del local (PNG/SVG)
- ✅ **Logo personalizado** - Subir logo del local
- ✅ **Dark Mode** - Tema oscuro para el dashboard
- ✅ **Lista de espera** - Gestionar clientes cuando no hay disponibilidad
- ✅ **Recuperación de contraseña** - Reset por email
- ✅ Multi-tenant (múltiples locales por usuario)

### Notificaciones
- 📱 **WhatsApp** - Confirmación instantánea y recordatorios
- 📧 **Email** - Integración con Mailjet (opcional)
- ⏰ **Recordatorios automáticos** - Cron jobs con Vercel

## 🚀 Tecnologías

- **Framework:** Next.js 16.0.3 (App Router + Turbopack)
- **Lenguaje:** TypeScript
- **Base de datos:** PostgreSQL
- **ORM:** Prisma
- **Autenticación:** NextAuth.js v5
- **Estilos:** Tailwind CSS
- **Validación:** Zod
- **Fechas:** date-fns
- **Deploy:** Railway / Vercel

## 📦 Instalación

### Prerrequisitos

- Node.js 18+
- PostgreSQL 14+
- Cuenta de Twilio (para WhatsApp)

### Paso 1: Clonar el repositorio

```bash
git clone <tu-repo>
cd reservate
```

### Paso 2: Instalar dependencias

```bash
npm install
```

### Paso 3: Configurar variables de entorno

```bash
cp .env.example .env
```

Edita `.env` con tus credenciales:

```env
DATABASE_URL="postgresql://usuario:password@localhost:5432/reservate"
AUTH_SECRET="genera-un-secret-seguro"
NEXTAUTH_URL="http://localhost:3006"
CRON_SECRET="genera-otro-secret"

# WhatsApp (Twilio)
WHATSAPP_PROVIDER=twilio
TWILIO_ACCOUNT_SID=ACxxxxx
TWILIO_AUTH_TOKEN=xxxxx
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
```

### Paso 4: Configurar base de datos

```bash
# Crear base de datos
createdb reservate

# Aplicar schema
npx prisma db push

# (Opcional) Ver base de datos
npx prisma studio
```

### Paso 5: Ejecutar en desarrollo

```bash
npm run dev
```

Visita http://localhost:3006

## 📖 Documentación Detallada

- [**RECORDATORIOS.md**](RECORDATORIOS.md) - Sistema de recordatorios automáticos
- [**WHATSAPP.md**](WHATSAPP.md) - Integración con WhatsApp Business
- [**MAILJET.md**](MAILJET.md) - Integración con Mailjet (próximamente)

## 🏗️ Estructura del Proyecto

```
reservate/
├── app/
│   ├── [slug]/                    # Formulario público de reservas
│   ├── api/
│   │   ├── locales/              # CRUD de locales
│   │   ├── recordatorios/        # Sistema de recordatorios
│   │   └── reservas/             # CRUD de reservas
│   ├── auth/                      # Páginas de autenticación
│   └── dashboard/                 # Panel de administración
│       ├── locales/
│       │   └── [slug]/
│       │       ├── calendario/   # Vista de calendario
│       │       ├── configuracion/# Configuración del local
│       │       └── estadisticas/ # Gráficas y métricas
│       └── page.tsx              # Dashboard principal
├── lib/
│   ├── prisma.ts                 # Cliente de Prisma
│   └── whatsapp.ts               # Integración WhatsApp
├── prisma/
│   └── schema.prisma             # Schema de base de datos
├── vercel.json                    # Configuración de cron jobs
└── .env.example                   # Ejemplo de variables de entorno
```

## 🎯 Casos de Uso

### 1. Crear un Local

1. Regístrate en `/auth/register`
2. Inicia sesión en `/auth/login`
3. En el dashboard, click "Crear Local"
4. Completa los datos:
   - Nombre del local
   - Slug (URL pública)
   - País y zona horaria
   - Configuración de reservas

### 2. Configurar Horarios y Turnos

1. Ve a tu local en el dashboard
2. Click "⚙️ Configurar"
3. Configura:
   - **Días activos** - Qué días aceptas reservas
   - **Turnos** - Almuerzo, Cena, etc.
   - **Capacidad máxima** - Personas simultáneas
   - **Duración de reserva** - Tiempo por mesa
   - **Intervalo entre slots** - Espacio entre bloques

**Ejemplo: Patio Barefoot**
- Horario: 16:00 - 18:00
- Capacidad: 12 personas
- Duración: 1 hora
- Intervalo: 1 hora

**Resultado:**
- Bloque 1: 16:00-17:00 (12 personas máximo)
- Bloque 2: 17:00-18:00 (12 personas máximo)
- **Total posible:** 24 personas en rotación

### 3. Recibir Reservas

**Para clientes:**
1. Comparte tu URL: `tudominio.com/tu-slug`
2. Los clientes completan el formulario
3. Reciben confirmación por WhatsApp inmediatamente
4. Reciben recordatorio 24h antes

**Flujo automático:**
```
Cliente hace reserva
    ↓
✅ Validación de disponibilidad
    ↓
💾 Se guarda en base de datos
    ↓
📱 WhatsApp de confirmación
    ↓
⏰ 24h antes → Recordatorio automático
```

### 4. Gestionar Reservas

En el panel de administración puedes:

- **Buscar** por nombre, email o teléfono
- **Filtrar** por estado (confirmadas/canceladas)
- **Ver** todas las reservas en tabla
- **Exportar** a CSV
- **Enviar** recordatorios manuales
- **Cancelar** reservas

### 5. Ver Estadísticas

**Dashboard Global:**
- Total de locales activos
- Reservas futuras confirmadas
- Reservas de últimos 30 días
- Total de personas confirmadas

**Por Local:**
- Total reservas
- Confirmadas vs Canceladas
- Tasa de cancelación
- Total de personas

**Calendario:**
- Vista mensual
- Reservas por día
- Click para ver detalles

**Tendencias:**
- Gráficas de reservas por día (7 o 30 días)
- Gráficas de personas por día
- Tooltips con detalles

## 🔐 Autenticación y Seguridad

- **NextAuth.js v5** - Autenticación segura
- **Bcrypt** - Hash de contraseñas
- **CSRF protection** - Incluido en NextAuth
- **API routes protegidas** - Middleware de autenticación
- **Validación de datos** - Zod schemas
- **SQL Injection protection** - Prisma ORM

## 🌐 Deploy en Railway (Recomendado)

### Paso 1: Conectar repositorio

1. Ve a [Railway](https://railway.app/)
2. "New Project" → "Deploy from GitHub repo"
3. Selecciona tu repositorio

### Paso 2: Agregar PostgreSQL

1. En tu proyecto Railway, click "New" → "Database" → "PostgreSQL"
2. Railway generará automáticamente `DATABASE_URL`

### Paso 3: Configurar variables de entorno

En Railway → Variables, agrega:

```
# Auth (genera con: openssl rand -base64 32)
AUTH_SECRET=tu-secret-muy-seguro

# URL de tu app en Railway
NEXTAUTH_URL=https://tu-app.up.railway.app

# Para dominio custom:
# NEXTAUTH_URL=https://patio.pe

# Cron (genera con: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
CRON_SECRET=tu-cron-secret

# WhatsApp (opcional)
WHATSAPP_PROVIDER=twilio
TWILIO_ACCOUNT_SID=ACxxxxx
TWILIO_AUTH_TOKEN=xxxxx
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886

# Email (opcional)
MAILJET_API_KEY=xxxxx
MAILJET_SECRET_KEY=xxxxx
MAILJET_FROM_EMAIL=noreply@patio.pe
MAILJET_FROM_NAME=Patio Barefoot
```

### Paso 4: Configurar build

Railway detectará Next.js automáticamente. Si necesitas configurar:

```
Build Command: npm run build
Start Command: npm start
```

### Paso 5: Conectar dominio custom (patio.pe)

1. Railway → Settings → Domains → "Add Custom Domain"
2. Agrega `patio.pe` y `www.patio.pe`
3. En Cloudflare, agrega registros CNAME apuntando a Railway
4. Actualiza `NEXTAUTH_URL=https://patio.pe`

## 🌐 Deploy en Vercel (Alternativa)

Similar a Railway pero con:
- PostgreSQL externo (Supabase, Neon, etc.)
- Configuración de Cron Jobs via `vercel.json`

## 📊 Capacidad y Validación por Bloques

**Problema resuelto:** Control de capacidad por hora, no por día.

### Ejemplo

**Configuración:**
- Capacidad: 12 personas
- Duración: 1 hora
- Horarios: 16:00-17:00 y 17:00-18:00

**Escenario:**
1. Llega reserva de 10 personas a las 16:00 ✅
2. Llega reserva de 8 personas a las 17:00 ✅
3. Llega reserva de 5 personas a las 16:00 ❌ (solo quedan 2 lugares)
4. Llega reserva de 12 personas a las 17:00 ✅ (nuevo bloque)

**Total:** 22 personas en el día (rotación correcta)

### Algoritmo

```typescript
// 1. Extraer hora de la reserva
const horaReserva = "16:00"

// 2. Calcular ventana de tiempo
const inicio = 16 * 60 = 960 minutos
const fin = 960 + 60 = 1020 minutos

// 3. Buscar reservas que se superponen
const reservasSuperpuestas = reservasDelDia.filter(r => {
  const inicioR = r.hora en minutos
  const finR = inicioR + duración

  return (inicio >= inicioR && inicio < finR) ||
         (inicioR >= inicio && inicioR < fin)
})

// 4. Sumar personas en el bloque
const personasEnBloque = sum(reservasSuperpuestas.personas)

// 5. Validar capacidad
if (personasEnBloque + nuevasPersonas > capacidadMaxima) {
  throw "No hay capacidad"
}
```

## 🔧 Scripts Disponibles

```bash
# Desarrollo
npm run dev              # Inicia servidor de desarrollo

# Base de datos
npx prisma studio        # Interfaz visual de base de datos
npx prisma db push       # Sincronizar schema con DB
npx prisma migrate dev   # Crear migración
npx prisma generate      # Regenerar cliente de Prisma

# Producción
npm run build            # Build para producción
npm run start            # Servidor de producción

# Cron (testing)
curl -X GET http://localhost:3006/api/recordatorios \
  -H "Authorization: Bearer dev-secret-123"
```

## 🐛 Troubleshooting

### Error: "relation does not exist"

```bash
# Aplicar schema a la base de datos
npx prisma db push
```

### Error: "Invalid `prisma.xxx` invocation"

```bash
# Regenerar cliente de Prisma
npx prisma generate
```

### WhatsApp no se envía

1. Verifica variables de entorno
2. Checa que el número esté en formato internacional (+51999999999)
3. Para sandbox Twilio, registra el número primero
4. Revisa logs: `console.log` mostrará simulación si no hay proveedor

### Los recordatorios no se ejecutan

1. **Local:** Llama manualmente el endpoint `/api/recordatorios`
2. **Producción:** Vercel Cron ejecuta automáticamente
3. Verifica `vercel.json` esté en el root
4. Checa logs en Vercel Dashboard

## 📈 Próximas Funcionalidades

- [x] ~~Integración con Mailjet para emails~~ ✅
- [x] ~~QR codes para reservas~~ ✅
- [x] ~~Lista de espera~~ ✅
- [x] ~~Temas personalizables (Dark Mode)~~ ✅
- [ ] Check-in digital
- [ ] Reportes avanzados
- [ ] Gestión de mesas específicas
- [ ] Programa de lealtad
- [ ] Multi-idioma
- [ ] App móvil (React Native)

## 🤝 Contribuir

1. Fork el proyecto
2. Crea una rama (`git checkout -b feature/nueva-funcionalidad`)
3. Commit tus cambios (`git commit -m 'Agregar nueva funcionalidad'`)
4. Push a la rama (`git push origin feature/nueva-funcionalidad`)
5. Abre un Pull Request

## 📝 Licencia

MIT License - ver [LICENSE](LICENSE)

## 🙏 Créditos

Desarrollado con ❤️ para **Patio Barefoot** y restaurantes que quieren modernizar su sistema de reservas.

## 📞 Soporte

- GitHub Issues: Para bugs y feature requests
- Email: soporte@tudominio.com
- WhatsApp: +51 999 999 999

---

**RESERVATE** - Sistema profesional de gestión de reservas 🍽️
