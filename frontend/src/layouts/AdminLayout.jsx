import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Menu, Shield } from 'lucide-react';
import { AdminSidebar } from '../components/navigation/AdminSidebar';
import { SystemHealthBadge } from '../components/common/SystemHealthBadge';
import { useAuth } from '../context/AuthContext';

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user } = useAuth();

  return (
    <div className="min-h-screen flex bg-[#F1EEE7]">
      <AdminSidebar
        mobileOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Light Cream Executive Topbar */}
        <header className="sticky top-0 z-30 h-20 bg-[#F8F6F1] border-b border-[#DED9CE] px-4 sm:px-8 flex items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin navigation"
              className="lg:hidden p-2 rounded-xl border border-[#DED9CE] bg-white text-[#263238] hover:bg-[#EAE6DD]"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0 flex items-center gap-2">
              <h1 className="brand-wordmark text-sm sm:text-base font-bold text-[#263238] truncate">
                Srii Thulasi Trader&apos;s
              </h1>
              <span className="hidden sm:inline text-xs text-[#737373]">• Admin</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block">
              <SystemHealthBadge />
            </div>
            <div className="flex items-center gap-2.5 pl-3 border-l border-[#DED9CE]">
              <div className="w-9 h-9 rounded-xl bg-white border border-[#DED9CE] text-[#263238] flex items-center justify-center">
                <Shield className="w-4 h-4 text-[#B58A4A]" />
              </div>
              <div className="hidden md:block text-left leading-tight">
                <p className="text-xs font-bold text-[#263238]">{user?.name}</p>
                <p className="text-[11px] text-[#737373] uppercase tracking-wider">
                  {user?.role}
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Admin Workspace Content */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
