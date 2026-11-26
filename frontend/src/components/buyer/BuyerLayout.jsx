import React, { useState } from 'react';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../context/LanguageContext';
import { useCart } from '../../context/CartContext';
import KalaSetuLogo from '../common/KalaSetuLogo';
import {
  LayoutDashboard,
  ShoppingBag,
  MessageSquare,
  Sparkles,
  Bookmark,
  SlidersHorizontal,
  Compass,
  User,
  Settings,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  HeartHandshake,
  ArrowRight,
} from 'lucide-react';

export default function BuyerLayout({ children, activeTab = 'dashboard' }) {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const { cartCount } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    {
      key: 'dashboard',
      label: t('dashboard') || 'Dashboard',
      path: '/buyer/dashboard',
      icon: <LayoutDashboard size={19} />,
    },
    {
      key: 'cart',
      label: t('cartTitle') || 'Shopping Cart',
      path: '/buyer/cart',
      icon: <ShoppingBag size={19} />,
      badge: cartCount > 0 ? cartCount : null,
    },
    {
      key: 'orders',
      label: t('myOrdersBtn') || 'My Orders',
      path: '/buyer/orders',
      icon: <ShoppingBag size={19} />,
    },
    {
      key: 'enquiries',
      label: t('artisanInquiriesBtn') || 'Artisan Inquiries',
      path: '/buyer/enquiries',
      icon: <MessageSquare size={19} />,
    },
    {
      key: 'recommendations',
      label: t('recommendationsNav') || 'Recommendations',
      path: '/buyer/recommendations',
      icon: <Sparkles size={19} />,
    },
    {
      key: 'favourites',
      label: t('savedCraftsStat') || 'Saved Crafts',
      path: '/buyer/recommendations?tab=favourites',
      icon: <Bookmark size={19} />,
    },
    {
      key: 'preferences',
      label: t('preferencesTab') || 'Match Preferences',
      path: '/buyer/recommendations?tab=preferences',
      icon: <SlidersHorizontal size={19} />,
    },
    {
      key: 'marketplace',
      label: t('exploreCraftsMarketplace') || 'Craft Marketplace',
      path: '/marketplace',
      icon: <Compass size={19} />,
    },
    {
      key: 'profile',
      label: t('profile') || 'Profile',
      path: '/profile',
      icon: <User size={19} />,
    },
    {
      key: 'settings',
      label: t('settings') || 'Settings',
      path: '/profile',
      icon: <Settings size={19} />,
    },
  ];

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: '#FAF7F2' }}>
      {/* ----------------- SIDEBAR (Desktop) ----------------- */}
      <aside
        style={{
          width: '260px',
          backgroundColor: '#FFFFFF',
          borderRight: '1px solid #EADBCE',
          display: 'flex',
          flexDirection: 'column',
          position: 'sticky',
          top: 0,
          height: '100vh',
          boxSizing: 'border-box',
          zIndex: 40,
        }}
        className="buyer-desktop-sidebar"
      >
        {/* Brand */}
        <div style={{ padding: '1.25rem 1.25rem', borderBottom: '1px solid #F1EDE8' }}>
          <KalaSetuLogo size="sm" subtitle={t('buyerPortalBadge') || 'Patron Portal'} linkTo="/buyer/dashboard" />
        </div>

        {/* Navigation Links */}
        <nav
          style={{
            flex: 1,
            padding: '1rem 0.75rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.25rem',
            overflowY: 'auto',
          }}
        >
          {navItems.map((item) => {
            const isActive =
              item.path.includes('?')
                ? `${location.pathname}${location.search}` === item.path
                : location.pathname === item.path && !location.search;

            return (
              <NavLink
                key={item.key}
                to={item.path}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '10px',
                  textDecoration: 'none',
                  fontSize: '0.9rem',
                  fontWeight: isActive ? 700 : 500,
                  color: isActive ? '#B85C38' : '#475569',
                  backgroundColor: isActive ? '#FEF3C7' : 'transparent',
                  transition: 'all 0.15s ease',
                }}
              >
                <span style={{ color: isActive ? '#B85C38' : '#64748B', display: 'flex', alignItems: 'center' }}>
                  {item.icon}
                </span>
                <span style={{ flex: 1 }}>{item.label}</span>
                {item.badge && (
                  <span
                    style={{
                      backgroundColor: '#B85C38',
                      color: '#FFFFFF',
                      borderRadius: '9999px',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      padding: '1px 7px',
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Sidebar Footer with Living Wage Pledge & Logout */}
        <div style={{ padding: '1rem', borderTop: '1px solid #F1EDE8', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div
            style={{
              padding: '0.65rem 0.75rem',
              borderRadius: '8px',
              backgroundColor: '#ECFDF5',
              border: '1px solid #A7F3D0',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <ShieldCheck size={16} color="#15803D" style={{ flexShrink: 0 }} />
            <span style={{ fontSize: '0.72rem', color: '#166534', fontWeight: 600, lineHeight: 1.25 }}>
              Verified Artisan Heritage & Direct Patronage
            </span>
          </div>

          <button
            onClick={handleLogout}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              width: '100%',
              padding: '0.6rem 0.85rem',
              borderRadius: '8px',
              border: '1px solid #fee2e2',
              backgroundColor: '#fef2f2',
              color: '#991b1b',
              fontSize: '0.88rem',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'background-color 0.15s ease',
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
                borderBottom: '1px solid #F1EDE8',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <KalaSetuLogo size="sm" subtitle={t('buyerPortalBadge') || 'Patron Portal'} linkTo="/buyer/dashboard" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <nav
              style={{
                flex: 1,
                padding: '1rem 0.75rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.25rem',
                overflowY: 'auto',
              }}
            >
              {navItems.map((item) => {
                const isActive =
                  item.path.includes('?')
                    ? `${location.pathname}${location.search}` === item.path
                    : location.pathname === item.path && !location.search;

                return (
                  <NavLink
                    key={item.key}
                    to={item.path}
                    onClick={() => setMobileOpen(false)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.75rem',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      textDecoration: 'none',
                      fontSize: '0.9rem',
                      fontWeight: isActive ? 700 : 500,
                      color: isActive ? '#B85C38' : '#475569',
                      backgroundColor: isActive ? '#FEF3C7' : 'transparent',
                    }}
                  >
                    <span>{item.icon}</span>
                    <span style={{ flex: 1 }}>{item.label}</span>
                    {item.badge && (
                      <span
                        style={{
                          backgroundColor: '#B85C38',
                          color: '#FFFFFF',
                          borderRadius: '9999px',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          padding: '1px 7px',
                        }}
                      >
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>

            <div style={{ padding: '1rem', borderTop: '1px solid #F1EDE8' }}>
              <button
                onClick={handleLogout}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  width: '100%',
                  padding: '0.6rem 0.85rem',
                  borderRadius: '8px',
                  border: '1px solid #fee2e2',
                  backgroundColor: '#fef2f2',
                  color: '#991b1b',
                  fontSize: '0.88rem',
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
            borderBottom: '1px solid #EADBCE',
            padding: '0.85rem 1.75rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            position: 'sticky',
            top: 0,
            zIndex: 30,
          }}
        >
          {/* Mobile Menu Trigger & Patron Welcome */}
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
              className="buyer-mobile-toggle"
            >
              <Menu size={20} />
            </button>

            <div>
              <span style={{ fontSize: '0.75rem', color: '#B85C38', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                {t('buyerPortalBadge') || 'KalaSetu Patron'}
              </span>
              <h2 style={{ fontSize: '1.05rem', color: '#1B2A4A', margin: 0, fontWeight: 800, lineHeight: 1.2 }}>
                {user?.full_name || 'Artisan Patron'}
              </h2>
            </div>
          </div>

          {/* Right Header Status Pill */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span
              style={{
                fontSize: '0.78rem',
                fontWeight: 700,
                color: '#15803D',
                backgroundColor: '#ECFDF5',
                border: '1px solid #A7F3D0',
                padding: '0.3rem 0.75rem',
                borderRadius: '9999px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <span
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  backgroundColor: '#10B981',
                  display: 'inline-block',
                }}
              />
              <span>{t('verifiedPatronBadge') || 'Verified Patron'}</span>
            </span>
          </div>
        </header>

        {/* Content Area */}
        <main
          style={{
            flex: 1,
            padding: '1.5rem',
            maxWidth: '1240px',
            width: '100%',
            margin: '0 auto',
            boxSizing: 'border-box',
          }}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
