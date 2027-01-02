'use client'

import { TopNavbar } from './top-navbar'
import { FuturisticBackground } from '@/components/shared/futuristic-background'

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col relative">
      {/* Dynamic 3D interactive Background */}
      <FuturisticBackground />

      {/* Main App content wrapper */}
      <div className="relative z-10 flex flex-col min-h-screen overflow-x-clip">
        <TopNavbar />
        <main className="flex-1 w-full min-w-0 max-w-7xl mx-auto p-3 pb-10 sm:p-4 sm:pb-10 md:p-6 md:pb-12 lg:p-8 lg:pb-12 animate-fade-in">
          {children}
        </main>
        <footer className="w-full max-w-7xl mx-auto px-4 md:px-8 pb-6 pt-4 border-t border-border/30">
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <img
                src="/assets/vyayam-ai-logo.png"
                alt="Vyayam AI"
                className="h-4 w-4 rounded-sm object-cover opacity-85"
              />
              <span>
                Powered By <strong className="font-semibold text-primary">Vyayam AI</strong>
              </span>
            </div>
            <span className="hidden sm:inline text-border">•</span>
            <a
              href="mailto:support@vyayamai.logicpoint.in"
              className="hover:text-primary transition-colors"
            >
              Support: support@vyayamai.logicpoint.in
            </a>
          </div>
        </footer>
      </div>
    </div>
  )
}
