import { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { CartProvider, useCart } from './context/CartContext';
import CartDrawer from './components/cart/CartDrawer';
import HeaderSearchBar from './components/common/HeaderSearchBar';
import HomePage from './pages/public/HomePage';
import MarketplacePage from './pages/public/MarketplacePage';
import ProductDetailPage from './pages/public/ProductDetailPage';
import ArtisanStorefrontPage from './pages/public/ArtisanStorefrontPage';
import TestPage from './pages/public/TestPage';
import LoginPage from './pages/public/LoginPage';
import RegisterPage from './pages/public/RegisterPage';
import ProfilePage from './pages/public/ProfilePage';
import ArtisanOnboardingPage from './pages/artisan/ArtisanOnboardingPage';
import ArtisanDashboardPage from './pages/artisan/ArtisanDashboardPage';
import ArtisanProductsPage from './pages/artisan/ArtisanProductsPage';
import AddProductPage from './pages/artisan/AddProductPage';
import CatalogPreviewPage from './pages/artisan/CatalogPreviewPage';
import ProductPricingPage from './pages/artisan/ProductPricingPage';
import MarketOpportunitiesPage from './pages/artisan/MarketOpportunitiesPage';
import ArtisanEnquiriesPage from './pages/artisan/ArtisanEnquiriesPage';
import ArtisanOrdersPage from './pages/artisan/ArtisanOrdersPage';
import BuyerDashboardPage from './pages/buyer/BuyerDashboardPage';
import BuyerEnquiriesPage from './pages/buyer/BuyerEnquiriesPage';
import BuyerOrdersPage from './pages/buyer/BuyerOrdersPage';
import BuyerRecommendationsPage from './pages/buyer/BuyerRecommendationsPage';
import CartPage from './pages/buyer/CartPage';
import AdminLayout from './components/admin/AdminLayout';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminArtisansPage from './pages/admin/AdminArtisansPage';
import AdminProductsPage from './pages/admin/AdminProductsPage';
import AdminOrdersPage from './pages/admin/AdminOrdersPage';
import AdminEnquiriesPage from './pages/admin/AdminEnquiriesPage';
import AdminAnalyticsPage from './pages/admin/AdminAnalyticsPage';
import AdminAuditLogsPage from './pages/admin/AdminAuditLogsPage';
import ProtectedRoute from './components/common/ProtectedRoute';
import RoleBasedRoute from './components/common/RoleBasedRoute';
import LanguageSelector from './components/common/LanguageSelector';
import NotificationBell from './components/common/NotificationBell';
import KalaSetuLogo from './components/common/KalaSetuLogo';
import { ShoppingBag, LogOut, User as UserIcon, LayoutDashboard, MessageSquare, Sparkles, ShieldCheck, Menu, X } from 'lucide-react';
import './App.css';

function NavigationBar() {
  const { user, isAuthenticated, role, logout } = useAuth();
  const { t } = useLanguage();
  const { cartCount, openCart } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isHomePage = location.pathname === '/';

  // Admin routes render their own dedicated AdminLayout sidebar & header
  if (location.pathname.startsWith('/admin')) {
    return null;
  }

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    await logout();
    navigate('/login');
  };

  const dashboardPath =
    role === 'admin'
      ? '/admin/dashboard'
      : role === 'artisan'
      ? '/artisan/dashboard'
      : '/buyer/dashboard';

  const handleSectionScroll = (sectionId) => {
    setMobileMenuOpen(false);
    if (location.pathname === '/') {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    navigate(`/#${sectionId}`);
    setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }, 120);
  };

  return (
    <header
      style={{
        backgroundColor: '#FFFFFF',
        borderBottom: '1px solid #EADBCE',
        position: 'sticky',
        top: 0,
        zIndex: 50,
        boxShadow: '0 2px 10px rgba(27, 42, 74, 0.04)',
      }}
    >
      <div
        style={{
          maxWidth: '1280px',
          margin: '0 auto',
          padding: '0.65rem 1.25rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
        }}
      >
        {/* Brand & Home */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexShrink: 0 }}>
          <div onClick={() => setMobileMenuOpen(false)}>
            <KalaSetuLogo size="md" />
          </div>

          <NavLink
            to="/"
            style={({ isActive }) => ({
              textDecoration: 'none',
              fontSize: '0.88rem',
              fontWeight: 600,
              color: isActive && location.pathname === '/' && !location.hash ? '#C85A32' : '#4A5568',
              borderBottom: isActive && location.pathname === '/' && !location.hash ? '2px solid #C85A32' : '2px solid transparent',
              paddingBottom: '0.15rem',
              transition: 'color 0.2s ease',
            })}
          >
            {t('home')}
          </NavLink>
        </div>

        {/* Prominent Search Bar (Center) */}
        <HeaderSearchBar />

        {/* Desktop Navigation Links & Action Icons (Right) */}
        <nav className="main-navbar-desktop" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexShrink: 0 }}>
          {isHomePage && (
            <>
              <button
                type="button"
                onClick={() => handleSectionScroll('categories')}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '0 0 0.15rem 0',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  color: '#4A5568',
                  cursor: 'pointer',
                  borderBottom: '2px solid transparent',
                  transition: 'color 0.2s ease',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.color = '#C85A32'; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = '#4A5568'; }}
              >
                {t('navCategories')}
              </button>

              <button
                type="button"
                onClick={() => handleSectionScroll('how-it-works')}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '0 0 0.15rem 0',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  color: '#4A5568',
                  cursor: 'pointer',
                  borderBottom: '2px solid transparent',
                  transition: 'color 0.2s ease',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.color = '#C85A32'; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = '#4A5568'; }}
              >
                {t('navHowItWorks')}
              </button>
            </>
          )}

          <NavLink
            to="/test"
            style={({ isActive }) => ({
              textDecoration: 'none',
              fontSize: '0.78rem',
              fontWeight: 600,
              color: isActive ? '#C85A32' : '#718096',
              backgroundColor: '#F7FAFC',
              border: '1px solid #E2E8F0',
              padding: '0.25rem 0.5rem',
              borderRadius: '6px',
            })}
          >
            {t('diagnostics')}
          </NavLink>

          {/* Language Selector */}
          <LanguageSelector variant="compact" />

          {/* Shopping Cart Icon with Item Count (Exclusively for Buyers) */}
          {role === 'buyer' && (
            <button
              type="button"
              onClick={openCart}
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#FAF7F2',
                border: '1px solid #EADBCE',
                borderRadius: '8px',
                padding: '0.45rem',
                color: '#1B2A4A',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#FEF3C7';
                e.currentTarget.style.color = '#B85C38';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#FAF7F2';
                e.currentTarget.style.color = '#1B2A4A';
              }}
              title={t('cartTitle') || 'Shopping Cart'}
              aria-label="Shopping Cart"
            >
              <ShoppingBag size={18} />
              {cartCount > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-6px',
                    right: '-6px',
                    backgroundColor: '#B85C38',
                    color: '#FFFFFF',
                    borderRadius: '9999px',
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    minWidth: '18px',
                    height: '18px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0 4px',
                    boxShadow: '0 2px 4px rgba(184, 92, 56, 0.4)',
                  }}
                >
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              )}
            </button>
          )}

          {/* Authenticated vs Guest links */}
          {isAuthenticated ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <NotificationBell />

              {role === 'admin' && (
                <NavLink
                  to="/admin/dashboard"
                  style={({ isActive }) => ({
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    textDecoration: 'none',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    color: isActive ? '#C85A32' : '#1B365D',
                    backgroundColor: '#fffbeb',
                    border: '1px solid #fde68a',
                    padding: '0.35rem 0.65rem',
                    borderRadius: '6px',
                  })}
                >
                  <ShieldCheck size={14} color="#C85A32" />
                  <span>Admin</span>
                </NavLink>
              )}

              <NavLink
                to={dashboardPath}
                style={({ isActive }) => ({
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  textDecoration: 'none',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  color: isActive ? '#FFFFFF' : '#1B2A4A',
                  backgroundColor: isActive ? '#C85A32' : '#FDF4EB',
                  border: '1px solid #F3C9A8',
                  padding: '0.35rem 0.75rem',
                  borderRadius: '6px',
                })}
              >
                <LayoutDashboard size={15} />
                <span>{t('dashboard')}</span>
              </NavLink>

              <NavLink
                to="/profile"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  textDecoration: 'none',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  color: '#334155',
                  backgroundColor: '#f1f5f9',
                  padding: '0.35rem 0.65rem',
                  borderRadius: '6px',
                }}
                title={user?.email}
              >
                <UserIcon size={14} />
                <span>{user?.full_name?.split(' ')[0]}</span>
                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    padding: '0.1rem 0.35rem',
                    borderRadius: '4px',
                    backgroundColor: '#e2e8f0',
                    color: '#475569',
                    textTransform: 'uppercase',
                  }}
                >
                  {role === 'artisan' ? t('roleArtisan').split(' ')[0] : role === 'buyer' ? t('roleBuyer').split(' ')[0] : role}
                </span>
              </NavLink>

              <button
                onClick={handleLogout}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  background: 'none',
                  border: '1px solid #fee2e2',
                  backgroundColor: '#fef2f2',
                  color: '#991b1b',
                  padding: '0.35rem 0.65rem',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                }}
                title={t('logout')}
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <Link
                to="/login"
                style={{
                  textDecoration: 'none',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  color: '#C85A32',
                  padding: '0.35rem 0.75rem',
                  borderRadius: '8px',
                  border: '1.5px solid #F3C9A8',
                  backgroundColor: '#FFFDF9',
                  transition: 'all 0.2s ease',
                }}
              >
                {t('login')}
              </Link>

              <Link
                to="/register"
                style={{
                  textDecoration: 'none',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  color: '#ffffff',
                  backgroundColor: '#C85A32',
                  padding: '0.4rem 0.85rem',
                  borderRadius: '8px',
                  boxShadow: '0 4px 10px rgba(200, 90, 50, 0.25)',
                  transition: 'all 0.2s ease',
                }}
              >
                {t('register')}
              </Link>
            </div>
          )}
        </nav>

        {/* Mobile Toggle Button */}
        <button
          type="button"
          className="main-navbar-mobile-btn"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Toggle navigation menu"
        >
          {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileMenuOpen && (
        <div className="main-navbar-mobile-drawer">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <NavLink
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              style={({ isActive }) => ({
                textDecoration: 'none',
                fontSize: '0.95rem',
                fontWeight: 600,
                color: isActive && location.pathname === '/' ? '#C85A32' : '#1B2A4A',
                padding: '0.5rem 0.75rem',
                borderRadius: '8px',
                backgroundColor: isActive && location.pathname === '/' ? '#FDF4EB' : 'transparent',
              })}
            >
              {t('home')}
            </NavLink>

            {isHomePage && (
              <>
                <NavLink
                  to="/marketplace"
                  onClick={() => setMobileMenuOpen(false)}
                  style={({ isActive }) => ({
                    textDecoration: 'none',
                    fontSize: '0.95rem',
                    fontWeight: 600,
                    color: isActive ? '#C85A32' : '#1B2A4A',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '8px',
                    backgroundColor: isActive ? '#FDF4EB' : 'transparent',
                  })}
                >
                  {t('navExplore')}
                </NavLink>

                <button
                  type="button"
                  onClick={() => handleSectionScroll('categories')}
                  style={{
                    textAlign: 'left',
                    background: 'none',
                    border: 'none',
                    fontSize: '0.95rem',
                    fontWeight: 600,
                    color: '#1B2A4A',
                    padding: '0.5rem 0.75rem',
                    cursor: 'pointer',
                  }}
                >
                  {t('navCategories')}
                </button>

                <button
                  type="button"
                  onClick={() => handleSectionScroll('how-it-works')}
                  style={{
                    textAlign: 'left',
                    background: 'none',
                    border: 'none',
                    fontSize: '0.95rem',
                    fontWeight: 600,
                    color: '#1B2A4A',
                    padding: '0.5rem 0.75rem',
                    cursor: 'pointer',
                  }}
                >
                  {t('navHowItWorks')}
                </button>

                <button
                  type="button"
                  onClick={() => handleSectionScroll('mission')}
                  style={{
                    textAlign: 'left',
                    background: 'none',
                    border: 'none',
                    fontSize: '0.95rem',
                    fontWeight: 600,
                    color: '#1B2A4A',
                    padding: '0.5rem 0.75rem',
                    cursor: 'pointer',
                  }}
                >
                  {t('navAboutUs')}
                </button>
              </>
            )}

            <NavLink
              to="/test"
              onClick={() => setMobileMenuOpen(false)}
              style={({ isActive }) => ({
                textDecoration: 'none',
                fontSize: '0.9rem',
                fontWeight: 600,
                color: isActive ? '#C85A32' : '#64748B',
                padding: '0.5rem 0.75rem',
              })}
            >
              {t('diagnostics')}
            </NavLink>
          </div>

          <div style={{ paddingTop: '0.75rem', borderTop: '1px solid #F1E7DD', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#64748B' }}>Language:</span>
            <LanguageSelector variant="compact" />
          </div>

          <div style={{ paddingTop: '0.75rem', borderTop: '1px solid #F1E7DD' }}>
            {isAuthenticated ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.4rem 0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, color: '#1B2A4A', fontSize: '0.9rem' }}>
                    <UserIcon size={16} />
                    <span>{user?.full_name}</span>
                  </div>
                  <span style={{ fontSize: '0.72rem', backgroundColor: '#E2E8F0', padding: '0.2rem 0.5rem', borderRadius: '4px', textTransform: 'uppercase', fontWeight: 700 }}>
                    {role}
                  </span>
                </div>

                <Link
                  to={dashboardPath}
                  onClick={() => setMobileMenuOpen(false)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    textDecoration: 'none',
                    fontWeight: 600,
                    fontSize: '0.9rem',
                    color: '#C85A32',
                    backgroundColor: '#FDF4EB',
                    padding: '0.6rem 0.75rem',
                    borderRadius: '8px',
                  }}
                >
                  <LayoutDashboard size={16} />
                  <span>{t('dashboard')}</span>
                </Link>

                {role === 'buyer' && (
                  <Link
                    to="/buyer/cart"
                    onClick={() => setMobileMenuOpen(false)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      textDecoration: 'none',
                      fontWeight: 600,
                      fontSize: '0.9rem',
                      color: '#334155',
                      padding: '0.5rem 0.75rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <ShoppingBag size={16} />
                      <span>{t('cartTitle') || 'Shopping Cart'}</span>
                    </div>
                    {cartCount > 0 && (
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
                        {cartCount}
                      </span>
                    )}
                  </Link>
                )}

                <Link
                  to={role === 'artisan' ? '/artisan/orders' : '/buyer/orders'}
                  onClick={() => setMobileMenuOpen(false)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    textDecoration: 'none',
                    fontWeight: 600,
                    fontSize: '0.9rem',
                    color: '#334155',
                    padding: '0.5rem 0.75rem',
                  }}
                >
                  <ShoppingBag size={16} />
                  <span>{t('myOrdersNav')}</span>
                </Link>

                <Link
                  to={role === 'artisan' ? '/artisan/enquiries' : '/buyer/enquiries'}
                  onClick={() => setMobileMenuOpen(false)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    textDecoration: 'none',
                    fontWeight: 600,
                    fontSize: '0.9rem',
                    color: '#334155',
                    padding: '0.5rem 0.75rem',
                  }}
                >
                  <MessageSquare size={16} />
                  <span>Enquiries</span>
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    backgroundColor: '#FEF2F2',
                    color: '#991B1B',
                    border: '1px solid #FEE2E2',
                    padding: '0.6rem',
                    borderRadius: '8px',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                    cursor: 'pointer',
                    marginTop: '0.5rem',
                  }}
                >
                  <LogOut size={16} />
                  <span>{t('logout')}</span>
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  style={{
                    display: 'block',
                    textAlign: 'center',
                    textDecoration: 'none',
                    fontWeight: 700,
                    fontSize: '0.95rem',
                    color: '#C85A32',
                    padding: '0.65rem',
                    borderRadius: '8px',
                    border: '1.5px solid #F3C9A8',
                    backgroundColor: '#FFFDF9',
                  }}
                >
                  {t('login')}
                </Link>

                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  style={{
                    display: 'block',
                    textAlign: 'center',
                    textDecoration: 'none',
                    fontWeight: 700,
                    fontSize: '0.95rem',
                    color: '#FFFFFF',
                    backgroundColor: '#C85A32',
                    padding: '0.65rem',
                    borderRadius: '8px',
                    boxShadow: '0 4px 10px rgba(200, 90, 50, 0.25)',
                  }}
                >
                  {t('register')}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

function AppFooter() {
  const { t } = useLanguage();
  const location = useLocation();

  // Suppress duplicate footer on landing page and dedicated Admin routes
  if (location.pathname === '/' || location.pathname.startsWith('/admin')) {
    return null;
  }

  return (
    <footer
      style={{
        backgroundColor: '#ffffff',
        borderTop: '1px solid #eadbce',
        padding: '1.25rem',
        textAlign: 'center',
        fontSize: '0.82rem',
        color: '#64748b',
      }}
    >
      <div style={{ maxWidth: '1150px', margin: '0 auto' }}>
        <p style={{ margin: 0 }}>
          {t('footerText')}
        </p>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <CartProvider>
          <Router>
            <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: '#fafaf9', color: '#0f172a' }}>
              <NavigationBar />
              <CartDrawer />

              <main style={{ flex: 1 }}>
              <Routes>
                {/* Public Marketplace & Product Routes */}
                <Route path="/" element={<HomePage />} />
                <Route path="/marketplace" element={<MarketplacePage />} />
                <Route path="/products/:id" element={<ProductDetailPage />} />
                <Route path="/artisans/:id" element={<ArtisanStorefrontPage />} />
                <Route path="/test" element={<TestPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                {/* Protected Artisan Routes */}
                <Route
                  path="/artisan/onboarding"
                  element={
                    <ProtectedRoute>
                      <RoleBasedRoute allowedRoles={['artisan']}>
                        <ArtisanOnboardingPage />
                      </RoleBasedRoute>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/artisan/dashboard"
                  element={
                    <ProtectedRoute>
                      <RoleBasedRoute allowedRoles={['artisan']}>
                        <ArtisanDashboardPage />
                      </RoleBasedRoute>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/artisan/products"
                  element={
                    <ProtectedRoute>
                      <RoleBasedRoute allowedRoles={['artisan']}>
                        <ArtisanProductsPage />
                      </RoleBasedRoute>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/artisan/products/new"
                  element={
                    <ProtectedRoute>
                      <RoleBasedRoute allowedRoles={['artisan']}>
                        <AddProductPage />
                      </RoleBasedRoute>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/artisan/products/edit/:id"
                  element={
                    <ProtectedRoute>
                      <RoleBasedRoute allowedRoles={['artisan']}>
                        <AddProductPage />
                      </RoleBasedRoute>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/artisan/products/:id/catalog"
                  element={
                    <ProtectedRoute>
                      <RoleBasedRoute allowedRoles={['artisan']}>
                        <CatalogPreviewPage />
                      </RoleBasedRoute>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/artisan/products/:id/pricing"
                  element={
                    <ProtectedRoute>
                      <RoleBasedRoute allowedRoles={['artisan']}>
                        <ProductPricingPage />
                      </RoleBasedRoute>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/artisan/market-opportunities"
                  element={
                    <ProtectedRoute>
                      <RoleBasedRoute allowedRoles={['artisan']}>
                        <MarketOpportunitiesPage />
                      </RoleBasedRoute>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/artisan/products/:id/opportunities"
                  element={
                    <ProtectedRoute>
                      <RoleBasedRoute allowedRoles={['artisan']}>
                        <MarketOpportunitiesPage />
                      </RoleBasedRoute>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/artisan/enquiries"
                  element={
                    <ProtectedRoute>
                      <RoleBasedRoute allowedRoles={['artisan']}>
                        <ArtisanEnquiriesPage />
                      </RoleBasedRoute>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/artisan/orders"
                  element={
                    <ProtectedRoute>
                      <RoleBasedRoute allowedRoles={['artisan']}>
                        <ArtisanOrdersPage />
                      </RoleBasedRoute>
                    </ProtectedRoute>
                  }
                />

                {/* Protected Buyer Routes */}
                <Route
                  path="/buyer/dashboard"
                  element={
                    <ProtectedRoute>
                      <RoleBasedRoute allowedRoles={['buyer']}>
                        <BuyerDashboardPage />
                      </RoleBasedRoute>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/buyer/enquiries"
                  element={
                    <ProtectedRoute>
                      <RoleBasedRoute allowedRoles={['buyer']}>
                        <BuyerEnquiriesPage />
                      </RoleBasedRoute>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/buyer/orders"
                  element={
                    <ProtectedRoute>
                      <RoleBasedRoute allowedRoles={['buyer']}>
                        <BuyerOrdersPage />
                      </RoleBasedRoute>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/cart"
                  element={
                    <ProtectedRoute>
                      <RoleBasedRoute allowedRoles={['buyer']}>
                        <CartPage />
                      </RoleBasedRoute>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/buyer/cart"
                  element={
                    <ProtectedRoute>
                      <RoleBasedRoute allowedRoles={['buyer']}>
                        <CartPage />
                      </RoleBasedRoute>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/buyer/recommendations"
                  element={<BuyerRecommendationsPage />}
                />

                {/* Protected Admin Routes */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute>
                      <RoleBasedRoute allowedRoles={['admin']}>
                        <AdminLayout />
                      </RoleBasedRoute>
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<AdminDashboardPage />} />
                  <Route path="dashboard" element={<AdminDashboardPage />} />
                  <Route path="users" element={<AdminUsersPage />} />
                  <Route path="artisans" element={<AdminArtisansPage />} />
                  <Route path="products" element={<AdminProductsPage />} />
                  <Route path="orders" element={<AdminOrdersPage />} />
                  <Route path="enquiries" element={<AdminEnquiriesPage />} />
                  <Route path="analytics" element={<AdminAnalyticsPage />} />
                  <Route path="audit-logs" element={<AdminAuditLogsPage />} />
                </Route>

                {/* Shared Protected Profile */}
                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <ProfilePage />
                    </ProtectedRoute>
                  }
                />

                {/* Catch-all 404 Fallback */}
                <Route
                  path="*"
                  element={
                    <div style={{ maxWidth: '560px', margin: '4rem auto', padding: '2rem', textAlign: 'center', backgroundColor: '#fff', borderRadius: '14px', border: '1px solid #eadbce' }}>
                      <h1 style={{ margin: '0 0 0.5rem', color: '#1B2A4A', fontSize: '1.75rem' }}>Page Not Found</h1>
                      <p style={{ margin: '0 0 1.5rem', color: '#64748b' }}>
                        The page you requested could not be found.
                      </p>
                      <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                        <Link
                          to="/"
                          style={{ textDecoration: 'none', backgroundColor: '#C85A32', color: '#fff', padding: '0.6rem 1.2rem', borderRadius: '8px', fontWeight: 700 }}
                        >
                          Go Home
                        </Link>
                        <Link
                          to="/marketplace"
                          style={{ textDecoration: 'none', backgroundColor: '#FDF4EB', color: '#1B2A4A', border: '1px solid #F3C9A8', padding: '0.6rem 1.2rem', borderRadius: '8px', fontWeight: 700 }}
                        >
                          Browse Marketplace
                        </Link>
                      </div>
                    </div>
                  }
                />
              </Routes>
            </main>

            <AppFooter />
          </div>
        </Router>
        </CartProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}
