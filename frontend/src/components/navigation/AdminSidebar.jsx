import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bot,
  Boxes,
  Calculator,
  Compass,
  CreditCard,
  ExternalLink,
  Factory,
  FileSpreadsheet,
  FolderTree,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Package,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Tag,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '../brand/BrandLogo';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const ADMIN_NAV_GROUPS = [
  {
    heading: 'Core Overview',
    items: [
      { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
      { label: 'User Management', to: '/admin/users', icon: Users },
    ],
  },
  {
    heading: 'Catalog & Inventory',
    items: [
      { label: 'Product Management', to: '/admin/products', icon: Package },
      { label: 'Category Management', to: '/admin/categories', icon: FolderTree },
      { label: 'Price Management', to: '/admin/pricing', icon: Tag },
      { label: 'Stock Management', to: '/admin/stock', icon: Boxes },
      { label: 'Supplier Management', to: '/admin/suppliers', icon: Factory },
    ],
  },
  {
    heading: 'Orders & Client Ops',
    items: [
      { label: 'Order Management', to: '/admin/orders', icon: ShoppingCart },
      { label: 'Delivery Management', to: '/admin/deliveries', icon: Truck },
      { label: 'Payment Management', to: '/admin/payments', icon: CreditCard },
      { label: 'Enquiry Management', to: '/admin/enquiries', icon: MessageSquare },
      { label: 'Quotation Management', to: '/admin/quotations', icon: FileSpreadsheet },
      { label: 'BOQ Management', to: '/admin/boqs', icon: Calculator },
      { label: 'Consultancy Management', to: '/admin/consultancy', icon: Compass },
    ],
  },
  {
    heading: 'Intelligence & System',
    items: [
      { label: 'Reports', to: '/admin/reports', icon: BarChart3 },
      { label: 'Chatbot & AI Mgmt', to: '/admin/chatbot', icon: Bot },
      { label: 'Settings', to: '/admin/settings', icon: Settings },
    ],
  },
];

export function AdminSidebar({ mobileOpen, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const handleLogout = async () => {
    await logout();
    toast.info('Signed out from Admin Command Console.', 'Session Closed');
    navigate('/admin/login');
  };

  const sidebarBody = (
    <div className="h-full flex flex-col bg-[#263238] text-[#F8F6F1]">
      <div className="px-5 py-5 border-b border-[#37464E] flex items-center justify-between gap-2">
        <BrandLogo variant="dark" size="sm" to="/admin/dashboard" />
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="lg:hidden p-1.5 rounded-lg text-[#DED9CE] hover:bg-[#1C262B] hover:text-[#F8F6F1]"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="px-5 py-3 bg-[#1C262B] border-b border-[#37464E] flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-[#B58A4A] text-white flex items-center justify-center flex-shrink-0">
          <ShieldCheck className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#E5D3B3]">
            Admin Console {user?.adminId ? `• ${user.adminId}` : ''}
          </p>
          <p className="text-xs text-[#DED9CE] truncate">{user?.email}</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {ADMIN_NAV_GROUPS.map((group) => (
          <div key={group.heading}>
            <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#DED9CE]/70">
              {group.heading}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13px] font-semibold transition-all ${
                        isActive
                          ? 'bg-[#1C262B] text-[#F8F6F1] border-l-4 border-l-[#B58A4A] shadow-sm'
                          : 'text-[#F8F6F1]/85 hover:bg-[#1C262B] hover:text-white'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={`w-4 h-4 flex-shrink-0 ${
                            isActive ? 'text-[#B58A4A]' : 'text-[#C49A45]'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3.5 border-t border-[#37464E] space-y-1.5 bg-[#1C262B]">
        <Link
          to="/"
          onClick={onClose}
          className="flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-semibold text-[#F8F6F1] hover:bg-[#263238] border border-transparent hover:border-[#37464E] transition-colors"
        >
          <span>Public Storefront</span>
          <ExternalLink className="w-3.5 h-3.5 text-[#B58A4A]" />
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#F0A5A5] hover:bg-[#C65353]/20 hover:text-white transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-72 flex-shrink-0 border-r border-[#37464E] bg-[#263238]">
        <div className="sticky top-0 h-screen">{sidebarBody}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#263238]/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl border-r border-[#37464E]">
            {sidebarBody}
          </div>
        </div>
      )}
    </>
  );
}
