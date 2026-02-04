import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { signOut } from "@/auth"
import { DashboardShell } from "@/components/DashboardShell"

async function LogoutButton() {
  return (
    <form
      action={async () => {
        "use server"
        await signOut()
      }}
    >
      <button
        type="submit"
        className="hover:underline"
      >
        Cerrar Sesion
      </button>
    </form>
  )
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()

  if (!session) {
    redirect("/auth/login")
  }

  return (
    <DashboardShell
      userName={session.user?.name || "Usuario"}
      logoutForm={<LogoutButton />}
    >
      {children}
    </DashboardShell>
  )
}
