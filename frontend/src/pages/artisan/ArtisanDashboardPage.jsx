import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../context/LanguageContext';
import ArtisanLayout from '../../components/artisan/ArtisanLayout';
import { getArtisanDashboard, deleteArtisanProduct, getProductImageUrl } from '../../services/api';
import {
  Package,
  CheckCircle2,
  FileEdit,
  MessageSquare,
  PlusCircle,
  Eye,
  Trash2,
  Edit3,
  ExternalLink,
  Sparkles,
  AlertCircle,
  Loader2,
  RefreshCw,
  ShoppingBag,
  ArrowRight,
  TrendingUp,
  MapPin,
  Calendar,
  Mic,
  Compass,
} from 'lucide-react';

export default function ArtisanDashboardPage() {
  const { user } = useAuth();
  const { t, language, getLocalizedCategory, getLocalizedStatus, getLocalizedField } = useLanguage();
  const navigate = useNavigate();

  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await getArtisanDashboard();
      setDashboardData(res);
    } catch (err) {
      setErrorMsg(err.message || t('valNetworkError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleDelete = async (productId, title) => {
    if (!window.confirm(t('deleteConfirmPrompt', { title }))) return;
    setDeletingId(productId);
    try {
      await deleteArtisanProduct(productId);
      fetchDashboard();
    } catch (err) {
      alert(err.message || t('productDeleteFailed'));
    } finally {
      setDeletingId(null);
    }
  };

  const stats = dashboardData?.stats || {
    total_products: 0,
    published_products: 0,
    draft_products: 0,
    total_enquiries: 0,
  };

  const completion = dashboardData?.profile_completion || {
    percentage: 0,
    is_complete: false,
    completed_fields: [],
    missing_fields: [],
  };

  const recentProducts = dashboardData?.recent_products || [];
  const profile = dashboardData?.profile;

  const localeCode = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';

  return (
    <ArtisanLayout activeTab="dashboard">
      {/* Loading State */}
      {loading ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '50vh',
            gap: '1rem',
            color: '#64748b',
          }}
        >
          <Loader2 size={36} style={{ animation: 'spin 1s linear infinite', color: '#b45309' }} />
          <span>{t('loading')}</span>
        </div>
      ) : errorMsg ? (
        <div
          style={{
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            padding: '1.5rem',
            borderRadius: '12px',
            textAlign: 'center',
            margin: '2rem auto',
            maxWidth: '540px',
          }}
        >
          <AlertCircle size={32} style={{ margin: '0 auto 0.75rem', color: '#dc2626' }} />
          <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.1rem' }}>{t('error')}</h3>
          <p style={{ margin: '0 0 1rem 0', fontSize: '0.9rem' }}>{errorMsg}</p>
          <button
            onClick={fetchDashboard}
            style={{
              padding: '0.5rem 1rem',
              backgroundColor: '#dc2626',
              color: '#ffffff',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontWeight: 600,
            }}
          >
            {t('retry')}
          </button>
        </div>
      ) : (
        <>
          {/* Welcome & Overview Header */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              flexWrap: 'wrap',
              gap: '1rem',
              marginBottom: '1.75rem',
            }}
          >
            <div>
              <h1 style={{ fontSize: '1.85rem', color: '#1e293b', margin: '0 0 0.3rem 0', fontWeight: 800 }}>
                {t('welcomeBackUser', { name: user?.full_name || t('roleArtisan') })}
              </h1>
              <p style={{ color: '#64748b', fontSize: '0.92rem', margin: 0 }}>
                {t('artisanDashboardSubtitle')}
              </p>
            </div>

            <button
              onClick={fetchDashboard}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.45rem 0.85rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#475569',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
              title={t('refreshStatsTitle')}
            >
              <RefreshCw size={14} /> {t('refresh')}
            </button>
          </div>

          {/* ----------------- SECTION C: DASHBOARD STATISTICS CARDS ----------------- */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '1.25rem',
              marginBottom: '1.75rem',
            }}
          >
            {/* Total Products */}
            <div style={statCardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 600, color: '#64748b' }}>{t('totalProducts')}</span>
                <div style={iconBadge('#fef3c7', '#b45309')}>
                  <Package size={18} />
                </div>
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#1e293b' }}>
                {stats.total_products}
              </div>
              <span style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.35rem', display: 'block' }}>
                {t('totalProductsSub')}
              </span>
            </div>

            {/* Published Products */}
            <div style={statCardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 600, color: '#64748b' }}>{t('publishedProducts')}</span>
                <div style={iconBadge('#dcfce7', '#15803d')}>
                  <CheckCircle2 size={18} />
                </div>
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#15803d' }}>
                {stats.published_products}
              </div>
              <span style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.35rem', display: 'block' }}>
                {t('publishedProductsSub')}
              </span>
            </div>

            {/* Draft Products */}
            <div style={statCardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 600, color: '#64748b' }}>{t('draftProducts')}</span>
                <div style={iconBadge('#ede9fe', '#6d28d9')}>
                  <FileEdit size={18} />
                </div>
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#6d28d9' }}>
                {stats.draft_products}
              </div>
              <span style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.35rem', display: 'block' }}>
                {t('draftProductsSub')}
              </span>
            </div>

            {/* Total Buyer Enquiries */}
            <div style={statCardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 600, color: '#64748b' }}>{t('buyerEnquiriesCard')}</span>
                <div style={iconBadge('#e0e7ff', '#4338ca')}>
                  <MessageSquare size={18} />
                </div>
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#4338ca' }}>
                {stats.total_enquiries}
              </div>
              <span style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.35rem', display: 'block' }}>
                {t('buyerEnquiriesSub')}
              </span>
            </div>
          </div>

          {/* ----------------- SECTION D: QUICK ACTIONS ----------------- */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '14px',
              border: '1px solid #e2e8f0',
              padding: '1.25rem 1.5rem',
              boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
              marginBottom: '1.75rem',
            }}
          >
            <h3 style={{ fontSize: '0.98rem', color: '#1e293b', margin: '0 0 1rem 0', fontWeight: 700 }}>
              {t('quickActions')}
            </h3>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '0.85rem',
              }}
            >
              <Link
                to="/artisan/products/new"
                style={quickActionStyle('#b45309', '#ffffff', '#78350f')}
              >
                <PlusCircle size={18} />
                <span>{t('addNewProductAction')}</span>
              </Link>

              <Link
                to="/artisan/products"
                style={quickActionStyle('#f8fafc', '#334155', '#cbd5e1')}
              >
                <Package size={18} color="#b45309" />
                <span>{t('myProducts')}</span>
              </Link>

              <Link
                to="/artisan/market-opportunities"
                style={quickActionStyle('#f8fafc', '#334155', '#cbd5e1')}
              >
                <Compass size={18} color="#d97706" />
                <span>{t('marketOpportunitiesNav')}</span>
              </Link>

              <Link
                to="/artisan/onboarding"
                style={quickActionStyle('#f8fafc', '#334155', '#cbd5e1')}
              >
                <Edit3 size={18} color="#0284c7" />
                <span>{t('editProfileDetails')}</span>
              </Link>

              <Link
                to="/"
                target="_blank"
                style={quickActionStyle('#f8fafc', '#334155', '#cbd5e1')}
              >
                <ExternalLink size={18} color="#15803d" />
                <span>{t('exploreMarketplaceBtn')}</span>
              </Link>
            </div>
          </div>

          {/* ----------------- TWO COLUMN ROW: PROFILE CARD & CRAFT OVERVIEW ----------------- */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: '1.5rem',
              marginBottom: '1.75rem',
            }}
          >
            {/* SECTION F: Profile Completion Card */}
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '14px',
                border: '1px solid #e2e8f0',
                padding: '1.5rem',
                boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                  <h3 style={{ fontSize: '1.05rem', color: '#1e293b', margin: 0, fontWeight: 700 }}>
                    {t('profileCompletion')}
                  </h3>
                  <span
                    style={{
                      fontSize: '0.9rem',
                      fontWeight: 800,
                      color: completion.percentage >= 80 ? '#15803d' : '#b45309',
                    }}
                  >
                    {completion.percentage}%
                  </span>
                </div>

                {/* Progress bar */}
                <div
                  style={{
                    height: '8px',
                    backgroundColor: '#f1f5f9',
                    borderRadius: '9999px',
                    overflow: 'hidden',
                    marginBottom: '1rem',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${completion.percentage}%`,
                      backgroundColor: completion.percentage >= 80 ? '#15803d' : '#b45309',
                      borderRadius: '9999px',
                      transition: 'width 0.4s ease',
                    }}
                  />
                </div>

                <p style={{ fontSize: '0.84rem', color: '#64748b', margin: '0 0 1rem 0', lineHeight: 1.45 }}>
                  {completion.percentage === 100
                    ? t('profileCompleteDesc')
                    : t('profileIncompleteDesc', { percentage: completion.percentage })}
                </p>

                {/* Missing fields breakdown */}
                {completion.missing_fields?.length > 0 && (
                  <div style={{ backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', padding: '0.75rem 1rem', marginBottom: '1rem' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#78350f', display: 'block', marginBottom: '0.25rem' }}>
                      {t('missingFieldsNotice')}
                    </span>
                    <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.78rem', color: '#92400e' }}>
                      {completion.missing_fields.map((mf) => (
                        <li key={mf.key}>{getLocalizedField(mf.key, mf.label)}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div style={{ textAlign: 'right' }}>
                <Link
                  to="/artisan/onboarding"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.55rem 1rem',
                    backgroundColor: '#fef3c7',
                    color: '#78350f',
                    borderRadius: '6px',
                    textDecoration: 'none',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    border: '1px solid #fde68a',
                  }}
                >
                  <Edit3 size={15} /> {t('editProfileDetails')}
                </Link>
              </div>
            </div>

            {/* Craft Heritage Summary */}
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '14px',
                border: '1px solid #e2e8f0',
                padding: '1.5rem',
                boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                <Sparkles size={18} color="#b45309" />
                <h3 style={{ fontSize: '1.05rem', color: '#1e293b', margin: 0, fontWeight: 700 }}>
                  {t('craftHeritageSummary')}
                </h3>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.88rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.4rem' }}>
                  <span style={{ color: '#64748b' }}>{t('craftCategoryLabel')}:</span>
                  <strong style={{ color: '#1e293b' }}>
                    {getLocalizedCategory(profile?.craft_category) || '—'}
                  </strong>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.4rem' }}>
                  <span style={{ color: '#64748b' }}>{t('specificCraftLabel')}:</span>
                  <strong style={{ color: '#1e293b' }}>{profile?.craft_type || '—'}</strong>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.4rem' }}>
                  <span style={{ color: '#64748b' }}>{t('villageLabel')}:</span>
                  <strong style={{ color: '#1e293b' }}>
                    {profile?.village_or_town ? `${profile.village_or_town}, ${profile.district || ''}` : '—'}
                  </strong>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.4rem' }}>
                  <span style={{ color: '#64748b' }}>{t('stateLabel')}:</span>
                  <strong style={{ color: '#1e293b' }}>{profile?.state || '—'}</strong>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '0.2rem' }}>
                  <span style={{ color: '#64748b' }}>{t('yearsOfExperience')}:</span>
                  <strong style={{ color: '#15803d' }}>
                    {t('experienceYears', { years: profile?.years_of_experience ?? 0 })}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* ----------------- SECTION E: MY RECENT PRODUCTS ----------------- */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '1.5rem',
              boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
              marginBottom: '2rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1.25rem',
                borderBottom: '1px solid #f1f5f9',
                paddingBottom: '0.75rem',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}
            >
              <div>
                <h2 style={{ fontSize: '1.15rem', color: '#1e293b', margin: '0 0 0.2rem 0', fontWeight: 700 }}>
                  {t('recentProducts')}
                </h2>
                <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b' }}>
                  {t('myProductsSubtitle')}
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <Link
                  to="/artisan/products"
                  style={{
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    color: '#b45309',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                  }}
                >
                  {t('viewAll')} ({stats.total_products}) <ArrowRight size={14} />
                </Link>

                <Link
                  to="/artisan/products/new"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.45rem 0.85rem',
                    backgroundColor: '#b45309',
                    color: '#ffffff',
                    borderRadius: '6px',
                    textDecoration: 'none',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                  }}
                >
                  <PlusCircle size={15} /> {t('addProductCTA')}
                </Link>
              </div>
            </div>

            {/* Empty State vs Products Table */}
            {recentProducts.length === 0 ? (
              <div
                style={{
                  padding: '3rem 1.5rem',
                  textAlign: 'center',
                  backgroundColor: '#fafaf9',
                  borderRadius: '12px',
                  border: '1px dashed #cbd5e1',
                }}
              >
                <div
                  style={{
                    width: '60px',
                    height: '60px',
                    borderRadius: '50%',
                    backgroundColor: '#fef3c7',
                    color: '#b45309',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 1rem',
                  }}
                >
                  <ShoppingBag size={28} />
                </div>
                <h3 style={{ fontSize: '1.15rem', color: '#1e293b', margin: '0 0 0.4rem 0', fontWeight: 700 }}>
                  {t('noProductsTitle')}
                </h3>
                <p style={{ color: '#64748b', fontSize: '0.88rem', maxWidth: '420px', margin: '0 auto 1.5rem', lineHeight: 1.5 }}>
                  {t('noProductsDesc')}
                </p>
                <Link
                  to="/artisan/products/new"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.75rem 1.5rem',
                    backgroundColor: '#b45309',
                    color: '#ffffff',
                    borderRadius: '8px',
                    textDecoration: 'none',
                    fontWeight: 700,
                    fontSize: '0.92rem',
                    boxShadow: '0 4px 6px -1px rgba(180, 83, 9, 0.25)',
                  }}
                >
                  <PlusCircle size={18} /> {t('addFirstProduct')}
                </Link>
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1.5px solid #e2e8f0', color: '#64748b', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      <th style={{ padding: '0.75rem 1rem' }}>{t('productCol')}</th>
                      <th style={{ padding: '0.75rem 1rem' }}>{t('categoryCol')}</th>
                      <th style={{ padding: '0.75rem 1rem' }}>{t('priceCol')}</th>
                      <th style={{ padding: '0.75rem 1rem' }}>{t('statusCol')}</th>
                      <th style={{ padding: '0.75rem 1rem' }}>{t('dateCol')}</th>
                      <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>{t('actionsCol')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentProducts.map((p) => {
                      const isListed = p.status === 'listed' || p.status === 'published';
                      return (
                        <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          {/* Image & Title */}
                          <td style={{ padding: '0.85rem 1rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                              <div
                                style={{
                                  width: '42px',
                                  height: '42px',
                                  borderRadius: '6px',
                                  backgroundColor: '#f1f5f9',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: '#94a3b8',
                                  overflow: 'hidden',
                                  flexShrink: 0,
                                }}
                              >
                                {p.image_url ? (
                                  <img
                                    src={getProductImageUrl(p.image_url)}
                                    alt={p.title}
                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                    onError={(e) => {
                                      e.target.style.display = 'none';
                                    }}
                                  />
                                ) : (
                                  <Package size={20} />
                                )}
                              </div>
                              <div>
                                <strong style={{ color: '#1e293b', fontSize: '0.9rem', display: 'block' }}>{p.title}</strong>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.15rem', flexWrap: 'wrap' }}>
                                  {p.stock_quantity > 0 ? (
                                    <span style={{ fontSize: '0.74rem', color: '#64748b' }}>
                                      {t('inStock', { count: p.stock_quantity })}
                                    </span>
                                  ) : (
                                    <span style={{ fontSize: '0.74rem', color: '#dc2626' }}>
                                      {t('outOfStock')}
                                    </span>
                                  )}
                                  {p.voice_description && (
                                    <span
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.2rem',
                                        fontSize: '0.68rem',
                                        padding: '0.05rem 0.4rem',
                                        borderRadius: '4px',
                                        backgroundColor: '#fef3c7',
                                        color: '#92400e',
                                        fontWeight: 700,
                                      }}
                                      title={t('voiceBadgeTitle', { lang: p.description_language?.toUpperCase() || 'EN' })}
                                    >
                                      <Mic size={9} /> {p.description_language?.toUpperCase() || 'VOICE'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Category */}
                          <td style={{ padding: '0.85rem 1rem', color: '#475569' }}>
                            {getLocalizedCategory(p.category_name)}
                          </td>

                          {/* Price */}
                          <td style={{ padding: '0.85rem 1rem', fontWeight: 700, color: '#1e293b' }}>
                            ₹{p.base_price?.toFixed(2)}
                          </td>

                          {/* Status */}
                          <td style={{ padding: '0.85rem 1rem' }}>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem',
                                padding: '0.2rem 0.55rem',
                                borderRadius: '9999px',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                textTransform: 'capitalize',
                                backgroundColor: isListed ? '#dcfce7' : '#f1f5f9',
                                color: isListed ? '#15803d' : '#475569',
                              }}
                            >
                              {getLocalizedStatus(p.status)}
                            </span>
                          </td>

                          {/* Date */}
                          <td style={{ padding: '0.85rem 1rem', color: '#64748b', fontSize: '0.8rem' }}>
                            {p.created_at ? new Date(p.created_at).toLocaleDateString(localeCode) : t('recent')}
                          </td>

                          {/* Actions */}
                          <td style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                              <Link
                                to={`/artisan/products/edit/${p.id}`}
                                style={{
                                  padding: '0.35rem',
                                  borderRadius: '6px',
                                  color: '#0284c7',
                                  border: '1px solid #e0f2fe',
                                  backgroundColor: '#f0f9ff',
                                }}
                                title={t('editProductAction')}
                              >
                                <Edit3 size={15} />
                              </Link>

                              <button
                                type="button"
                                onClick={() => handleDelete(p.id, p.title)}
                                disabled={deletingId === p.id}
                                style={{
                                  padding: '0.35rem',
                                  borderRadius: '6px',
                                  color: '#dc2626',
                                  border: '1px solid #fee2e2',
                                  backgroundColor: '#fef2f2',
                                  cursor: 'pointer',
                                }}
                                title={t('deleteProductTitle')}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </ArtisanLayout>
  );
}

const statCardStyle = {
  backgroundColor: '#ffffff',
  borderRadius: '14px',
  border: '1px solid #e2e8f0',
  padding: '1.25rem',
  boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
};

const iconBadge = (bg, color) => ({
  width: '36px',
  height: '36px',
  borderRadius: '8px',
  backgroundColor: bg,
  color: color,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
});

const quickActionStyle = (bg, color, border) => ({
  display: 'flex',
  alignItems: 'center',
  gap: '0.55rem',
  padding: '0.75rem 1rem',
  borderRadius: '8px',
  border: `1px solid ${border}`,
  backgroundColor: bg,
  color: color,
  textDecoration: 'none',
  fontSize: '0.88rem',
  fontWeight: 600,
  transition: 'transform 0.1s ease',
});
