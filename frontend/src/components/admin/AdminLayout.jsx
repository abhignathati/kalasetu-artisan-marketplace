import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  ShieldCheck,
  ShoppingBag,
  Package,
  MessageSquare,
  BarChart3,
  FileText,
  LogOut,
  ExternalLink,
  Menu,
  X,
  Globe,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import KalaSetuLogo from '../common/KalaSetuLogo';

export const AdminLayout = () => {
  const { user, logout } = useAuth();
  const { t, language, setLanguage } = useLanguage();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { to: '/admin/dashboard', label: t('adminNavDashboard'), icon: LayoutDashboard },
    { to: '/admin/users', label: t('adminNavUsers'), icon: Users },
    { to: '/admin/artisans', label: t('adminNavArtisans'), icon: ShieldCheck },
    { to: '/admin/products', label: t('adminNavProducts'), icon: ShoppingBag },
    { to: '/admin/orders', label: t('adminNavOrders'), icon: Package },
    { to: '/admin/enquiries', label: t('adminNavEnquiries'), icon: MessageSquare },
    { to: '/admin/analytics', label: t('adminNavAnalytics'), icon: BarChart3 },
    { to: '/admin/audit-logs', label: t('adminNavAuditLogs'), icon: FileText },
  ];

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (e) {
      navigate('/login');
    }
  };

  return (
    <div className="min-h-screen bg-[#FDFBF7] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-[#1B365D] text-white flex-shrink-0 shadow-lg">
        {/* Brand */}
        <div className="p-6 border-b border-white/10">
          <KalaSetuLogo variant="light" size="md" subtitle="Admin Governance" linkTo="/admin/dashboard" />
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#C85A32] text-white shadow-sm'
                      : 'text-gray-300 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Footer info */}
        <div className="p-4 border-t border-white/10 space-y-3 bg-black/10">
          <div className="flex items-center justify-between text-xs text-gray-300">
            <span className="flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>Platform Online</span>
            </span>
            <span className="text-amber-200/80 font-mono text-[11px]">v1.0.0</span>
          </div>

          <div className="pt-2 border-t border-white/10 flex items-center justify-between">
            <div className="truncate">
              <p className="text-xs font-semibold text-white truncate">{user?.full_name || 'Admin User'}</p>
              <p className="text-[11px] text-gray-400 truncate">{user?.email}</p>
            </div>
            <button
              onClick={handleLogout}
              title={t('logout')}
              className="p-1.5 text-gray-400 hover:text-red-400 rounded-md hover:bg-white/5 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="bg-white border-b border-amber-100 shadow-sm sticky top-0 z-20">
          <div className="px-4 sm:px-6 py-3 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden p-2 rounded-md text-gray-600 hover:bg-gray-100"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
              <div>
                <h2 className="text-lg font-bold text-[#1B365D] tracking-tight">{t('adminDashboardTitle')}</h2>
                <p className="text-xs text-gray-500 hidden sm:block">{t('adminDashboardSubtitle')}</p>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              {/* Language Switcher */}
              <div className="flex items-center space-x-1 bg-amber-50/60 p-1 rounded-lg border border-amber-200/60 text-xs font-medium">
                <Globe className="w-3.5 h-3.5 text-gray-500 ml-1" />
                <button
                  onClick={() => setLanguage('en')}
                  className={`px-2 py-0.5 rounded ${language === 'en' ? 'bg-[#C85A32] text-white shadow-xs' : 'text-gray-600 hover:text-gray-900'}`}
                >
                  EN
                </button>
                <button
                  onClick={() => setLanguage('hi')}
                  className={`px-2 py-0.5 rounded ${language === 'hi' ? 'bg-[#C85A32] text-white shadow-xs' : 'text-gray-600 hover:text-gray-900'}`}
                >
                  HI
                </button>
                <button
                  onClick={() => setLanguage('te')}
                  className={`px-2 py-0.5 rounded ${language === 'te' ? 'bg-[#C85A32] text-white shadow-xs' : 'text-gray-600 hover:text-gray-900'}`}
                >
                  TE
                </button>
              </div>

              {/* View Marketplace Button */}
              <button
                onClick={() => navigate('/marketplace')}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-amber-200 text-xs font-semibold text-[#1B365D] hover:bg-amber-50 transition-colors"
              >
                <span>Marketplace</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Mobile Navigation Drawer */}
          {mobileMenuOpen && (
            <div className="lg:hidden border-t border-gray-200 bg-[#1B365D] text-white p-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium ${
                        isActive ? 'bg-[#C85A32] text-white' : 'text-gray-300 hover:bg-white/10'
                      }`
                    }
                  >
                    <Icon className="w-5 h-5 flex-shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
              <div className="pt-3 border-t border-white/10 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-white">{user?.full_name}</p>
                  <p className="text-[11px] text-gray-400">{user?.email}</p>
                </div>
                <button
                  onClick={handleLogout}
                  className="px-3 py-1 bg-red-600/80 text-white rounded text-xs"
                >
                  {t('logout')}
                </button>
              </div>
            </div>
          )}
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
