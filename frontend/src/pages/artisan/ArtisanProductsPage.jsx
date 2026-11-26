import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import ArtisanLayout from '../../components/artisan/ArtisanLayout';
import ImageEnhancerModal from '../../components/artisan/ImageEnhancerModal';
import { useLanguage } from '../../context/LanguageContext';
import {
  getArtisanProducts,
  deleteArtisanProduct,
  getCategories,
  getProductImageUrl,
} from '../../services/api';
import {
  Package,
  PlusCircle,
  Search,
  Filter,
  Edit3,
  Trash2,
  AlertCircle,
  Loader2,
  ShoppingBag,
  ArrowUpDown,
  Mic,
  Sparkles,
  Sliders,
  TrendingUp,
  Compass,
  LayoutGrid,
  List,
  ArrowRight,
} from 'lucide-react';

export default function ArtisanProductsPage() {
  const { t, getLocalizedCategory, getLocalizedStatus, language } = useLanguage();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState('grid');
  const [deletingId, setDeletingId] = useState(null);
  const [enhancerProduct, setEnhancerProduct] = useState(null);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [prodsRes, catsRes] = await Promise.all([
        getArtisanProducts({
          status: statusFilter,
          category_id: categoryFilter || undefined,
          search: searchTerm || undefined,
        }),
        getCategories(),
      ]);
      setProducts(prodsRes.products || []);
      setCategories(catsRes.categories || []);
    } catch (err) {
      setErrorMsg(err.message || t('valNetworkError'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter, searchTerm, t]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleDelete = async (productId, title) => {
    if (!window.confirm(t('deleteConfirmPrompt', { title }))) return;
    setDeletingId(productId);
    try {
      await deleteArtisanProduct(productId);
      fetchProducts();
    } catch (err) {
      alert(err.message || t('productDeleteFailed'));
    } finally {
      setDeletingId(null);
    }
  };

  const getTabLabel = (st) => {
    if (st === 'all') return t('allProductsTab');
    if (st === 'listed') return t('listedTab');
    if (st === 'draft') return t('draftTab');
    return st;
  };

  return (
    <ArtisanLayout activeTab="products">
      {/* Header & Add Button */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          marginBottom: '1.5rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.75rem', color: '#1e293b', margin: '0 0 0.2rem 0', fontWeight: 800 }}>
            {t('myProductsTitle')}
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.88rem', margin: 0 }}>
            {t('myProductsSubtitle')}
          </p>
        </div>

        <Link
          to="/artisan/products/new"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.65rem 1.25rem',
            backgroundColor: '#b45309',
            color: '#ffffff',
            borderRadius: '8px',
            textDecoration: 'none',
            fontWeight: 700,
            fontSize: '0.9rem',
            boxShadow: '0 4px 6px -1px rgba(180, 83, 9, 0.25)',
          }}
        >
          <PlusCircle size={18} /> {t('addNewProductAction')}
        </Link>
      </div>

      {/* Filter and Search Bar */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          border: '1px solid #e2e8f0',
          padding: '1rem 1.25rem',
          marginBottom: '1.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        {/* Status Tabs */}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {['all', 'listed', 'draft'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              style={{
                padding: '0.4rem 0.85rem',
                borderRadius: '6px',
                border: 'none',
                fontSize: '0.82rem',
                fontWeight: statusFilter === st ? 700 : 500,
                backgroundColor: statusFilter === st ? '#b45309' : '#f1f5f9',
                color: statusFilter === st ? '#ffffff' : '#475569',
                cursor: 'pointer',
              }}
            >
              {getTabLabel(st)}
            </button>
          ))}
        </div>

        {/* Search, Category Select & View Toggle */}
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', minWidth: '220px' }}>
            <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder={t('searchProductsPlaceholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%',
                padding: '0.45rem 0.75rem 0.45rem 2.2rem',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '0.85rem',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            style={{
              padding: '0.45rem 0.75rem',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              fontSize: '0.85rem',
              backgroundColor: '#ffffff',
            }}
          >
            <option value="">{t('allCategoriesFilter')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {getLocalizedCategory(c.name)}
              </option>
            ))}
          </select>

          {/* Catalog Grid vs Table View Switcher */}
          <div style={{ display: 'flex', border: '1px solid #cbd5e1', borderRadius: '6px', overflow: 'hidden' }}>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              style={{
                padding: '0.42rem 0.65rem',
                border: 'none',
                backgroundColor: viewMode === 'grid' ? '#C85A32' : '#FFFFFF',
                color: viewMode === 'grid' ? '#FFFFFF' : '#64748B',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.82rem',
                fontWeight: 600,
                transition: 'all 0.15s ease',
              }}
              title="Catalog Card View"
            >
              <LayoutGrid size={15} />
              <span>Catalog</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              style={{
                padding: '0.42rem 0.65rem',
                border: 'none',
                backgroundColor: viewMode === 'table' ? '#C85A32' : '#FFFFFF',
                color: viewMode === 'table' ? '#FFFFFF' : '#64748B',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.82rem',
                fontWeight: 600,
                transition: 'all 0.15s ease',
              }}
              title="Table List View"
            >
              <List size={15} />
              <span>Table</span>
            </button>
          </div>
        </div>
      </div>

      {/* Product Content Table or Empty State */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '1.25rem',
          boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
        }}
      >
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
            <Loader2 size={32} style={{ animation: 'spin 1s linear infinite', color: '#b45309', margin: '0 auto 0.5rem' }} />
            <span>{t('loading')}</span>
          </div>
        ) : errorMsg ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#dc2626' }}>
            <AlertCircle size={24} style={{ margin: '0 auto 0.5rem' }} />
            <p>{errorMsg}</p>
          </div>
        ) : products.length === 0 ? (
          <div style={{ padding: '3.5rem 1.5rem', textAlign: 'center', backgroundColor: '#fafaf9', borderRadius: '12px' }}>
            <ShoppingBag size={40} color="#b45309" style={{ margin: '0 auto 1rem' }} />
            <h3 style={{ fontSize: '1.15rem', color: '#1e293b', margin: '0 0 0.5rem 0' }}>
              {t('noProductsTitle')}
            </h3>
            <p style={{ color: '#64748b', fontSize: '0.88rem', maxWidth: '380px', margin: '0 auto 1.5rem' }}>
              {searchTerm || statusFilter !== 'all' || categoryFilter
                ? t('noProductsFilterMatch')
                : t('noProductsStudio')}
            </p>
            <Link
              to="/artisan/products/new"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.65rem 1.25rem',
                backgroundColor: '#b45309',
                color: '#ffffff',
                borderRadius: '8px',
                textDecoration: 'none',
                fontWeight: 700,
                fontSize: '0.88rem',
              }}
            >
              <PlusCircle size={16} /> {t('addProductCTA')}
            </Link>
          </div>
        ) : viewMode === 'grid' ? (
          /* ==============================================================
             CATALOG CARD GRID VIEW (MATCHES CURATED MARKETPLACE CATALOG)
             ============================================================== */
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
              gap: '1.5rem',
            }}
          >
            {products.map((p) => {
              const isListed = p.status === 'listed' || p.status === 'published';
              const dateLocale = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';

              return (
                <div
                  key={p.id}
                  style={{
                    backgroundColor: '#FFFDF9',
                    borderRadius: '20px',
                    overflow: 'hidden',
                    border: '1px solid #EADBCE',
                    boxShadow: '0 6px 18px rgba(27, 42, 74, 0.04)',
                    transition: 'all 0.25s ease',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-5px)';
                    e.currentTarget.style.boxShadow = '0 16px 32px rgba(200, 90, 50, 0.14)';
                    e.currentTarget.style.borderColor = '#C85A32';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = '0 6px 18px rgba(27, 42, 74, 0.04)';
                    e.currentTarget.style.borderColor = '#EADBCE';
                  }}
                >
                  {/* Top Image Section */}
                  <div style={{ position: 'relative', height: '205px', overflow: 'hidden', backgroundColor: '#F8F5F0' }}>
                    {p.image_url ? (
                      <img
                        src={getProductImageUrl(p.image_url)}
                        alt={p.title}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          display: 'block',
                          transition: 'transform 0.4s ease',
                        }}
                        onError={(e) => {
                          e.target.style.display = 'none';
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#A08068',
                          backgroundColor: '#FAF5F0',
                        }}
                      >
                        <Package size={42} strokeWidth={1.5} />
                        <span style={{ fontSize: '0.78rem', marginTop: '0.4rem', fontWeight: 600, color: '#64748B' }}>
                          {t('noImageUploaded') || 'Handmade Creation'}
                        </span>
                      </div>
                    )}

                    {/* Top-Left Dark Navy Badge (Authentic Craft / Category) */}
                    <div
                      style={{
                        position: 'absolute',
                        top: '0.85rem',
                        left: '0.85rem',
                        backgroundColor: 'rgba(27, 42, 74, 0.88)',
                        backdropFilter: 'blur(4px)',
                        color: '#FFFDF9',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '0.25rem 0.65rem',
                        borderRadius: '6px',
                        letterSpacing: '0.2px',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                      }}
                    >
                      {getLocalizedCategory(p.category_name) || p.craft_type || 'Traditional Craft'}
                    </div>

                    {/* Top-Right Status & Voice Badges */}
                    <div style={{ position: 'absolute', top: '0.85rem', right: '0.85rem', display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                      {p.voice_description && (
                        <div
                          style={{
                            backgroundColor: 'rgba(254, 243, 199, 0.95)',
                            color: '#92400E',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '0.2rem 0.45rem',
                            borderRadius: '6px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                          }}
                          title={t('voiceBadgeTitle', { lang: p.description_language?.toUpperCase() || 'VOICE' })}
                        >
                          <Mic size={11} /> {p.description_language?.toUpperCase() || 'VOICE'}
                        </div>
                      )}

                      <span
                        style={{
                          padding: '0.22rem 0.55rem',
                          borderRadius: '6px',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          textTransform: 'capitalize',
                          backgroundColor: isListed ? 'rgba(220, 252, 231, 0.95)' : 'rgba(241, 245, 249, 0.95)',
                          color: isListed ? '#15803D' : '#475569',
                          boxShadow: '0 2px 4px rgba(0,0,0,0.08)',
                        }}
                      >
                        {getLocalizedStatus(p.status)}
                      </span>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div style={{ padding: '1.25rem', flex: 1, display: 'flex', flexDirection: 'column' }}>
                    {/* Title & Price Header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.4rem' }}>
                      <h3
                        style={{
                          fontSize: '1.18rem',
                          fontWeight: 800,
                          color: '#1B2A4A',
                          margin: 0,
                          fontFamily: 'serif',
                          lineHeight: 1.3,
                          flex: 1,
                        }}
                      >
                        {p.title}
                      </h3>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#C85A32' }}>
                          ₹{p.base_price?.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* Story / Description Excerpt */}
                    <p
                      style={{
                        fontSize: '0.86rem',
                        color: '#64748B',
                        lineHeight: 1.5,
                        margin: '0.25rem 0 0.85rem 0',
                        flex: 1,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {p.story || p.description || t('noDescriptionCatalog') || 'Authentic handcrafted heritage item cataloged with fair artisan pricing.'}
                    </p>

                    {/* Light Peach Attributes Box (Materials, Dimensions, Stock) */}
                    <div
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 600,
                        color: '#9C3B19',
                        backgroundColor: '#FDF4EB',
                        border: '1px solid #F8E5D5',
                        padding: '0.45rem 0.75rem',
                        borderRadius: '8px',
                        marginBottom: '0.9rem',
                        lineHeight: 1.45,
                      }}
                    >
                      {[
                        p.materials && p.materials.length > 0 ? p.materials.slice(0, 3).join(' • ') : null,
                        p.dimensions ? p.dimensions : null,
                        p.stock_quantity > 0 ? `${p.stock_quantity} in stock` : (t('outOfStock') || 'Out of stock'),
                      ].filter(Boolean).join(' • ')}
                    </div>

                    {/* Action Link: View AI Catalog */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingBottom: '0.75rem',
                        borderBottom: '1px solid #F1F5F9',
                        marginBottom: '0.75rem',
                      }}
                    >
                      <Link
                        to={`/artisan/products/${p.id}/catalog`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          fontSize: '0.88rem',
                          fontWeight: 700,
                          color: '#C85A32',
                          textDecoration: 'none',
                        }}
                      >
                        <span>{t('viewCatalog') || 'View AI Catalog'}</span>
                        <ArrowRight size={16} />
                      </Link>

                      <span style={{ fontSize: '0.75rem', color: '#94A3B8' }}>
                        {p.created_at ? new Date(p.created_at).toLocaleDateString(dateLocale) : ''}
                      </span>
                    </div>

                    {/* Artisan Management Toolbar */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
                      <div style={{ display: 'flex', gap: '0.35rem' }}>
                        <Link
                          to={`/artisan/products/${p.id}/pricing`}
                          style={{
                            padding: '0.4rem',
                            borderRadius: '6px',
                            color: '#D97706',
                            backgroundColor: '#FEFCE8',
                            border: '1px solid #FEF08A',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                          title={t('priceAnalysisNav')}
                        >
                          <TrendingUp size={15} />
                        </Link>
                        <Link
                          to={`/artisan/market-opportunities?product=${p.id}`}
                          style={{
                            padding: '0.4rem',
                            borderRadius: '6px',
                            color: '#4F46E5',
                            backgroundColor: '#EEF2FF',
                            border: '1px solid #E0E7FF',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                          title={t('marketOpportunitiesNav')}
                        >
                          <Compass size={15} />
                        </Link>
                        {p.image_url && (
                          <button
                            type="button"
                            onClick={() => setEnhancerProduct(p)}
                            style={{
                              padding: '0.4rem',
                              borderRadius: '6px',
                              color: '#059669',
                              backgroundColor: '#F0FDF4',
                              border: '1px solid #BBF7D0',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                            title={t('enhanceImageBtn')}
                          >
                            <Sliders size={15} />
                          </button>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: '0.35rem' }}>
                        <Link
                          to={`/artisan/products/edit/${p.id}`}
                          style={{
                            padding: '0.4rem',
                            borderRadius: '6px',
                            color: '#0284C7',
                            backgroundColor: '#F0F9FF',
                            border: '1px solid #E0F2FE',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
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
                            padding: '0.4rem',
                            borderRadius: '6px',
                            color: '#DC2626',
                            backgroundColor: '#FEF2F2',
                            border: '1px solid #FEE2E2',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                          title={t('deleteProductTitle')}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* ==============================================================
             TABLE LIST VIEW (COMPACT TABULAR ALTERNATIVE)
             ============================================================== */
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ borderBottom: '1.5px solid #e2e8f0', color: '#64748b', fontSize: '0.78rem', textTransform: 'uppercase' }}>
                  <th style={{ padding: '0.75rem 1rem' }}>{t('productCol')}</th>
                  <th style={{ padding: '0.75rem 1rem' }}>{t('categoryCol')}</th>
                  <th style={{ padding: '0.75rem 1rem' }}>{t('basePriceLabel')}</th>
                  <th style={{ padding: '0.75rem 1rem' }}>{t('stockQuantityLabel')}</th>
                  <th style={{ padding: '0.75rem 1rem' }}>{t('statusCol')}</th>
                  <th style={{ padding: '0.75rem 1rem' }}>{t('dateCol')}</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>{t('actionsCol')}</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const isListed = p.status === 'listed' || p.status === 'published';
                  const dateLocale = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
                  return (
                    <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '0.85rem 1rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <div
                            style={{
                              width: '40px',
                              height: '40px',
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
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.2rem', flexWrap: 'wrap' }}>
                              {p.dimensions && <span style={{ fontSize: '0.74rem', color: '#64748b' }}>{p.dimensions}</span>}
                              {p.voice_description && (
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.25rem',
                                    fontSize: '0.7rem',
                                    padding: '0.1rem 0.45rem',
                                    borderRadius: '4px',
                                    backgroundColor: '#fef3c7',
                                    color: '#92400e',
                                    fontWeight: 700,
                                  }}
                                  title={t('voiceBadgeTitle', { lang: p.description_language?.toUpperCase() || 'VOICE' })}
                                >
                                  <Mic size={10} /> {p.description_language?.toUpperCase() || 'VOICE'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '0.85rem 1rem', color: '#475569' }}>
                        {getLocalizedCategory(p.category_name)}
                      </td>
                      <td style={{ padding: '0.85rem 1rem', fontWeight: 700, color: '#1e293b' }}>
                        ₹{p.base_price?.toFixed(2)}
                      </td>
                      <td style={{ padding: '0.85rem 1rem', color: p.stock_quantity > 0 ? '#1e293b' : '#dc2626' }}>
                        {p.stock_quantity}
                      </td>
                      <td style={{ padding: '0.85rem 1rem' }}>
                        <span
                          style={{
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
                      <td style={{ padding: '0.85rem 1rem', color: '#64748b', fontSize: '0.8rem' }}>
                        {p.created_at ? new Date(p.created_at).toLocaleDateString(dateLocale) : t('recent')}
                      </td>
                      <td style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                          <Link
                            to={`/artisan/products/${p.id}/catalog`}
                            style={{
                              padding: '0.35rem',
                              borderRadius: '6px',
                              color: '#b45309',
                              backgroundColor: '#fffbeb',
                              border: '1px solid #fde68a',
                            }}
                            title={t('viewCatalog')}
                          >
                            <Sparkles size={15} />
                          </Link>
                          <Link
                            to={`/artisan/products/${p.id}/pricing`}
                            style={{
                              padding: '0.35rem',
                              borderRadius: '6px',
                              color: '#d97706',
                              backgroundColor: '#fefce8',
                              border: '1px solid #fef08a',
                            }}
                            title={t('priceAnalysisNav')}
                          >
                            <TrendingUp size={15} />
                          </Link>
                          <Link
                            to={`/artisan/market-opportunities?product=${p.id}`}
                            style={{
                              padding: '0.35rem',
                              borderRadius: '6px',
                              color: '#4f46e5',
                              backgroundColor: '#eef2ff',
                              border: '1px solid #e0e7ff',
                            }}
                            title={t('marketOpportunitiesNav')}
                          >
                            <Compass size={15} />
                          </Link>
                          {p.image_url && (
                            <button
                              type="button"
                              onClick={() => setEnhancerProduct(p)}
                              style={{
                                padding: '0.35rem',
                                borderRadius: '6px',
                                color: '#059669',
                                backgroundColor: '#f0fdf4',
                                border: '1px solid #bbf7d0',
                                cursor: 'pointer',
                              }}
                              title={t('enhanceImageBtn')}
                            >
                              <Sliders size={15} />
                            </button>
                          )}
                          <Link
                            to={`/artisan/products/edit/${p.id}`}
                            style={{
                              padding: '0.35rem',
                              borderRadius: '6px',
                              color: '#0284c7',
                              backgroundColor: '#f0f9ff',
                              border: '1px solid #e0f2fe',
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
                              backgroundColor: '#fef2f2',
                              border: '1px solid #fee2e2',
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

      {/* Image Enhancer Modal */}
      <ImageEnhancerModal
        isOpen={Boolean(enhancerProduct)}
        onClose={() => setEnhancerProduct(null)}
        productId={enhancerProduct?.id}
        initialImageUrl={enhancerProduct?.image_url}
        onImageSelected={() => {
          fetchProducts();
        }}
      />
    </ArtisanLayout>
  );
}
