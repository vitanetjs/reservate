"use client"

import { ThemeProvider } from "next-themes"
import { ThemeToggleCompact } from "./ThemeToggle"

interface DashboardShellProps {
  children: React.ReactNode
  userName: string
  logoutForm: React.ReactNode
}

export function DashboardShell({ children, userName, logoutForm }: DashboardShellProps) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors duration-200">
        {/* Header */}
        <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 transition-colors duration-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center">
                <h1 className="text-2xl font-bold text-blue-600 dark:text-blue-400">RESERVATE</h1>
              </div>

              <div className="flex items-center gap-4">
                <ThemeToggleCompact />
                <span className="text-sm text-gray-700 dark:text-gray-300">
                  {userName}
                </span>
                <div className="text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 transition">
                  {logoutForm}
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main content */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </main>
      </div>
    </ThemeProvider>
  )
}
