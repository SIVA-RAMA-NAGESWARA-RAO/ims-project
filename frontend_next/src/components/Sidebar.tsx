"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  LayoutDashboard, 
  Briefcase, 
  Users, 
  CalendarDays, 
  Sparkles,
  Settings,
  BotMessageSquare
} from "lucide-react";
import clsx from "clsx";

const navItems = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Jobs", href: "/jobs", icon: Briefcase },
  { name: "Candidates", href: "/candidates", icon: Users },
  { name: "Interviews", href: "/interviews", icon: CalendarDays },
  { name: "AI Agent", href: "/agent", icon: BotMessageSquare, special: true },
  { name: "Settings", href: "/settings/users", icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 h-full border-r border-[var(--color-border)] glass-panel flex flex-col z-20 shrink-0">
      <div className="p-6">
        <Link href="/" className="flex items-center gap-2 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-primary flex items-center justify-center shadow-[0_0_15px_rgba(94,106,210,0.5)] group-hover:shadow-[0_0_25px_rgba(94,106,210,0.7)] transition-shadow">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight text-white group-hover:text-[var(--color-secondary)] transition-colors">
            IMS<span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary">.ai</span>
          </span>
        </Link>
      </div>

      <nav className="flex-1 px-4 py-4 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;
          
          return (
            <Link
              key={item.name}
              href={item.href}
              className={clsx(
                "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300",
                isActive 
                  ? item.special 
                    ? "bg-gradient-primary text-white shadow-lg shadow-primary/20 font-medium"
                    : "bg-[var(--color-surface-hover)] text-white font-medium border border-[var(--color-border)]"
                  : "text-[var(--color-text-muted)] hover:text-white hover:bg-[var(--color-surface-hover)]"
              )}
            >
              <Icon className={clsx("w-5 h-5", isActive && !item.special ? "text-[var(--color-primary)]" : "")} />
              {item.name}
              
              {item.special && !isActive && (
                <span className="ml-auto w-2 h-2 rounded-full bg-[var(--color-secondary)] animate-pulse" />
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 mt-auto">
        <div className="pt-4 border-t border-[var(--color-border)] flex items-center gap-3 px-4">
          <div className="w-10 h-10 rounded-full bg-[var(--color-surface-hover)] border border-[var(--color-border)] flex items-center justify-center overflow-hidden">
            <img src="https://api.dicebear.com/7.x/avataaars/svg?seed=HR" alt="Avatar" className="w-full h-full object-cover" />
          </div>
          <div className="flex flex-col flex-1">
            <span className="text-sm font-medium text-white">Staff User</span>
            <span className="text-xs text-[var(--color-text-muted)]">Active</span>
          </div>
          <button 
            onClick={async () => {
              const { default: apiClient } = await import("@/api/client");
              await apiClient.post('/auth/logout');
              window.location.href = '/login';
            }}
            className="p-2 text-[var(--color-text-muted)] hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
            title="Sign Out"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
          </button>
        </div>
      </div>
    </aside>
  );
}
