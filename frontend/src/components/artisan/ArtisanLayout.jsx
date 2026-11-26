import { useState } from 'react';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../context/LanguageContext';
import KalaSetuLogo from '../common/KalaSetuLogo';
import {
  LayoutDashboard,
  Package,
  PlusCircle,
  TrendingUp,
  MessageSquare,
  User,
  Settings,
  LogOut,
  Menu,
  X,
  ShoppingBag,
} from 'lucide-react';

export default function ArtisanLayout({ children, activeTab = 'dashboard' }) {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showEnquiriesModal, setShowEnquiriesModal] = useState(false);
  const [showOpportunitiesModal, setShowOpportunitiesModal] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    { label: t('dashboard'), path: '/artisan/dashboard', icon: <LayoutDashboard size={19} /> },
    { label: t('myProducts'), path: '/artisan/products', icon: <Package size={19} /> },
    { label: t('addProduct'), path: '/artisan/products/new', icon: <PlusCircle size={19} /> },
    {
      label: t('marketOpportunities'),
      path: '/artisan/market-opportunities',
      icon: <TrendingUp size={19} />,
    },
    {
      label: t('buyerEnquiries'),
      path: '/artisan/enquiries',
      icon: <MessageSquare size={19} />,
    },
    {
      label: t('fulfillmentNav') || 'Orders',
      path: '/artisan/orders',
      icon: <ShoppingBag size={19} />,
    },
    { label: t('profile'), path: '/profile', icon: <User size={19} /> },
    { label: t('settings'), path: '/profile', icon: <Settings size={19} /> },
  ];

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: '#f8fafc' }}>
      {/* ----------------- SIDEBAR (Desktop) ----------------- */}
      <aside
        style={{
          width: '260px',
          backgroundColor: '#ffffff',
          borderRight: '1px solid #e2e8f0',
          display: 'flex',
          flexDirection: 'column',
          position: 'sticky',
          top: 0,
          height: '100vh',
          boxSizing: 'border-box',
          zIndex: 40,
        }}
        className="artisan-desktop-sidebar"
      >
        {/* Brand */}
        <div style={{ padding: '1.25rem 1.25rem', borderBottom: '1px solid #f1f5f9' }}>
          <KalaSetuLogo size="sm" subtitle={t('appStudio')} linkTo="/artisan/dashboard" />
        </div>

        {/* Navigation Links */}
        <nav style={{ flex: 1, padding: '1rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          {navItems.map((item, idx) => {
            if (item.path) {
              const isActive = location.pathname === item.path;
              return (
                <NavLink
                  key={idx}
                  to={item.path}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    padding: '0.7rem 0.9rem',
                    borderRadius: '8px',
                    textDecoration: 'none',
                    fontSize: '0.92rem',
                    fontWeight: isActive ? 700 : 500,
                    color: isActive ? '#b45309' : '#475569',
                    backgroundColor: isActive ? '#fef3c7' : 'transparent',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <span style={{ color: isActive ? '#b45309' : '#64748b' }}>{item.icon}</span>
                  <span>{item.label}</span>
                </NavLink>
              );
            }

            return (
              <button
                key={idx}
                type="button"
                onClick={item.onClick}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: '0.7rem 0.9rem',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: 'transparent',
                  fontSize: '0.92rem',
                  fontWeight: 500,
                  color: '#475569',
                  cursor: 'pointer',
                  textAlign: 'left',
                  width: '100%',
                  transition: 'background 0.15s',
                }}
              >
                <span style={{ color: '#64748b' }}>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer with Logout */}
        <div style={{ padding: '1rem', borderTop: '1px solid #f1f5f9' }}>
          <button
            onClick={handleLogout}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              width: '100%',
              padding: '0.65rem 0.9rem',
              borderRadius: '8px',
              border: '1px solid #fee2e2',
              backgroundColor: '#fef2f2',
              color: '#991b1b',
              fontSize: '0.9rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <LogOut size={16} />
            <span>{t('logout')}</span>
          </button>
        </div>
      </aside>

      {/* ----------------- MOBILE DRAWER ----------------- */}
      {mobileOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.4)',
            zIndex: 100,
            display: 'flex',
          }}
          onClick={() => setMobileOpen(false)}
        >
          <div
            style={{
              width: '280px',
              backgroundColor: '#ffffff',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '4px 0 12px rgba(0,0,0,0.1)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                padding: '1.25rem',
                borderBottom: '1px solid #f1f5f9',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <KalaSetuLogo size="sm" subtitle={t('appStudio')} linkTo="/artisan/dashboard" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <nav style={{ flex: 1, padding: '1rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
              {navItems.map((item, idx) => {
                if (item.path) {
                  return (
                    <NavLink
                      key={idx}
                      to={item.path}
                      onClick={() => setMobileOpen(false)}
                      style={({ isActive }) => ({
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.75rem',
                        padding: '0.7rem 0.9rem',
                        borderRadius: '8px',
                        textDecoration: 'none',
                        fontSize: '0.92rem',
                        fontWeight: isActive ? 700 : 500,
                        color: isActive ? '#b45309' : '#475569',
                        backgroundColor: isActive ? '#fef3c7' : 'transparent',
                      })}
                    >
                      <span>{item.icon}</span>
                      <span>{item.label}</span>
                    </NavLink>
                  );
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      item.onClick?.();
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.75rem',
                      padding: '0.7rem 0.9rem',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: 'transparent',
                      fontSize: '0.92rem',
                      fontWeight: 500,
                      color: '#475569',
                      cursor: 'pointer',
                      textAlign: 'left',
                      width: '100%',
                    }}
                  >
                    <span>{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div style={{ padding: '1rem', borderTop: '1px solid #f1f5f9' }}>
              <button
                onClick={handleLogout}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  width: '100%',
                  padding: '0.65rem 0.9rem',
                  borderRadius: '8px',
                  border: '1px solid #fee2e2',
                  backgroundColor: '#fef2f2',
                  color: '#991b1b',
                  fontSize: '0.9rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <LogOut size={16} />
                <span>{t('logout')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ----------------- MAIN CONTENT & TOP HEADER ----------------- */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* Top Header */}
        <header
          style={{
            backgroundColor: '#ffffff',
            borderBottom: '1px solid #e2e8f0',
            padding: '0.85rem 1.5rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            position: 'sticky',
            top: 0,
            zIndex: 30,
          }}
        >
          {/* Mobile Menu Trigger & Welcome */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              style={{
                display: 'none',
                background: 'none',
                border: '1px solid #cbd5e1',
                padding: '0.4rem',
                borderRadius: '6px',
                cursor: 'pointer',
                color: '#334155',
              }}
              className="artisan-mobile-toggle"
            >
              <Menu size={20} />
            </button>

            <div>
              <span style={{ fontSize: '0.78rem', color: '#64748b' }}>{t('appStudio')}</span>
              <h2 style={{ fontSize: '1.05rem', color: '#1e293b', margin: 0, fontWeight: 700 }}>
                {user?.full_name}
              </h2>
            </div>
          </div>

          {/* Right Header: Online / Linked status (Single Language & Profile maintained in top navbar) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span
              style={{
                fontSize: '0.78rem',
                fontWeight: 600,
                color: '#059669',
                backgroundColor: '#ECFDF5',
                border: '1px solid #A7F3D0',
                padding: '0.25rem 0.65rem',
                borderRadius: '20px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
              }}
            >
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10B981', display: 'inline-block' }} />
              {t('onlineAndLinked') || 'Studio Active'}
            </span>
          </div>
        </header>

        {/* Content Area */}
        <main style={{ flex: 1, padding: '1.5rem', maxWidth: '1200px', width: '100%', margin: '0 auto', boxSizing: 'border-box' }}>
          {children}
        </main>
      </div>

      {/* ----------------- MARKET OPPORTUNITIES MODAL ----------------- */}
      {showOpportunitiesModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
          onClick={() => setShowOpportunitiesModal(false)}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              maxWidth: '520px',
              width: '100%',
              padding: '1.75rem',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <TrendingUp size={22} color="#b45309" />
                <h3 style={{ margin: 0, fontSize: '1.15rem', color: '#1e293b' }}>
                  {t('marketOpportunitiesModalTitle')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowOpportunitiesModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>
            <p style={{ fontSize: '0.88rem', color: '#64748b', lineHeight: 1.5, margin: '0 0 1.25rem 0' }}>
              {t('marketOpportunitiesModalSub')}
            </p>

            <div style={{ backgroundColor: '#fef3c7', padding: '1rem', borderRadius: '8px', border: '1px solid #fde68a', marginBottom: '1.25rem' }}>
              <strong style={{ color: '#78350f', fontSize: '0.9rem', display: 'block', marginBottom: '0.25rem' }}>
                {t('opportunity1Title')}
              </strong>
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#92400e' }}>
                {t('opportunity1Desc')}
              </p>
            </div>

            <div style={{ backgroundColor: '#f0fdf4', padding: '1rem', borderRadius: '8px', border: '1px solid #bbf7d0', marginBottom: '1.25rem' }}>
              <strong style={{ color: '#166534', fontSize: '0.9rem', display: 'block', marginBottom: '0.25rem' }}>
                {t('opportunity2Title')}
              </strong>
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#15803d' }}>
                {t('opportunity2Desc')}
              </p>
            </div>

            <div style={{ textAlign: 'right' }}>
              <button
                type="button"
                onClick={() => setShowOpportunitiesModal(false)}
                style={{
                  padding: '0.55rem 1.1rem',
                  backgroundColor: '#b45309',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 600,
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                }}
              >
                {t('closeModalBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ----------------- BUYER ENQUIRIES MODAL ----------------- */}
      {showEnquiriesModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
          onClick={() => setShowEnquiriesModal(false)}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              maxWidth: '520px',
              width: '100%',
              padding: '1.75rem',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <MessageSquare size={22} color="#b45309" />
                <h3 style={{ margin: 0, fontSize: '1.15rem', color: '#1e293b' }}>
                  {t('buyerEnquiriesModalTitle')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEnquiriesModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>
            <p style={{ fontSize: '0.88rem', color: '#64748b', lineHeight: 1.5, margin: '0 0 1rem 0' }}>
              {t('buyerEnquiriesModalSub')}
            </p>
            <div style={{ backgroundColor: '#f8fafc', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e2e8f0', textAlign: 'center', color: '#64748b', fontSize: '0.88rem' }}>
              {t('noEnquiriesDesc')}
            </div>
            <div style={{ marginTop: '1.25rem', textAlign: 'right' }}>
              <button
                type="button"
                onClick={() => setShowEnquiriesModal(false)}
                style={{
                  padding: '0.55rem 1.1rem',
                  backgroundColor: '#b45309',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 600,
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                }}
              >
                {t('closeModalBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline styles for responsive media queries */}
      <style>{`
        @media (max-width: 768px) {
          .artisan-desktop-sidebar {
            display: none !important;
          }
          .artisan-mobile-toggle {
            display: inline-flex !important;
          }
        }
      `}</style>
    </div>
  );
}
