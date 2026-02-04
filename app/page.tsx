import { auth } from "@/auth"
import { redirect } from "next/navigation"
import Link from "next/link"

export default async function Home() {
  const session = await auth()

  if (session) {
    redirect("/dashboard")
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <h1 className="text-6xl font-bold text-gray-900 mb-4">
          RESERVATE
        </h1>
        <p className="text-xl text-gray-600 mb-8">
          Sistema de reservas multi-local para tu negocio
        </p>

        <div className="flex gap-4 justify-center">
          <Link
            href="/auth/registro"
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-8 py-3 rounded-lg transition"
          >
            Comenzar ahora
          </Link>
          <Link
            href="/auth/login"
            className="border border-gray-300 hover:border-gray-400 text-gray-700 font-semibold px-8 py-3 rounded-lg transition"
          >
            Iniciar sesión
          </Link>
        </div>

        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="bg-white p-6 rounded-xl shadow-sm">
            <div className="text-4xl mb-3">🏪</div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Multi-local
            </h3>
            <p className="text-gray-600">
              Gestiona múltiples locales desde un solo lugar
            </p>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm">
            <div className="text-4xl mb-3">🌎</div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Multi-país
            </h3>
            <p className="text-gray-600">
              Configuración independiente por zona horaria
            </p>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm">
            <div className="text-4xl mb-3">⚡</div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Fácil de usar
            </h3>
            <p className="text-gray-600">
              Comparte un link y empieza a recibir reservas
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
