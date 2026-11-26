import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import BuyerLayout from '../../components/buyer/BuyerLayout';
import {
  getRecommendedProducts,
  getRecommendedArtisans,
  getBuyerPreferences,
  updateBuyerPreferences,
  recordRecommendationFeedback,
  getBuyerFavourites,
  getMarketplaceCategories,
  getMarketplaceRegions,
} from '../../services/api';
import RecommendedProductCard from '../../components/recommendations/RecommendedProductCard';
import RecommendedArtisanCard from '../../components/recommendations/RecommendedArtisanCard';
import {
  Sparkles,
  ShoppingBag,
  Store,
  SlidersHorizontal,
  Bookmark,
  Settings2,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Filter,
  CheckCircle2,
  X,
} from 'lucide-react';

export default function BuyerRecommendationsPage() {
  const { t, getLocalizedCategory } = useLanguage();
  const { user, isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = searchParams.get('tab') || 'products'; // 'products', 'artisans', 'preferences', 'favourites'

  // Data states
  const [products, setProducts] = useState([]);
  const [artisans, setArtisans] = useState([]);
  const [favourites, setFavourites] = useState([]);
  const [categories, setCategories] = useState([]);
  const [regions, setRegions] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, per_page: 12, total_pages: 1 });

  // Preferences form state
  const [preferences, setPreferences] = useState({
    preferred_categories: [],
    preferred_craft_types: [],
    preferred_states: [],
    preferred_languages: ['en'],
    min_price: '',
    max_price: '',
  });

  // Filter states
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get('category') || '');
  const [stateFilter, setStateFilter] = useState(searchParams.get('state') || '');
  const [minPrice, setMinPrice] = useState(searchParams.get('min_price') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('max_price') || '');
  const [inStockOnly, setInStockOnly] = useState(searchParams.get('in_stock') === 'true');
  const [page, setPage] = useState(parseInt(searchParams.get('page') || '1', 10));

  const [loading, setLoading] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefSuccess, setPrefSuccess] = useState(false);
  const [error, setError] = useState(null);

  // Fetch Categories & Regions for Filter Options
  useEffect(() => {
    async function loadFilterOptions() {
      try {
        const [catRes, regRes] = await Promise.all([
          getMarketplaceCategories(),
          getMarketplaceRegions(),
        ]);
        if (catRes.status === 'success') setCategories(catRes.categories || []);
        if (regRes.status === 'success') setRegions(regRes.regions || []);
      } catch (e) {
        // Soft fail
      }
    }
    loadFilterOptions();
  }, []);

  // Fetch Tab Specific Content
  const loadContent = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (activeTab === 'products') {
        const res = await getRecommendedProducts({
          category: categoryFilter || undefined,
          state: stateFilter || undefined,
          min_price: minPrice || undefined,
          max_price: maxPrice || undefined,
          in_stock: inStockOnly ? 'true' : undefined,
          page,
          per_page: 12,
        });
        if (res.status === 'success') {
          setProducts(res.recommendations || []);
          setPagination(res.pagination || { total: 0, page: 1, per_page: 12, total_pages: 1 });
        }
      } else if (activeTab === 'artisans') {
        const res = await getRecommendedArtisans({
          craft_category: categoryFilter || undefined,
          state: stateFilter || undefined,
          page,
          per_page: 8,
        });
        if (res.status === 'success') {
          setArtisans(res.artisans || []);
          setPagination(res.pagination || { total: 0, page: 1, per_page: 8, total_pages: 1 });
        }
      } else if (activeTab === 'favourites') {
        if (isAuthenticated) {
          const res = await getBuyerFavourites();
          if (res.status === 'success') {
            setFavourites(res.favourites || []);
          }
        }
      } else if (activeTab === 'preferences') {
        if (isAuthenticated) {
          const res = await getBuyerPreferences();
          if (res.status === 'success' && res.preferences) {
            setPreferences({
              preferred_categories: res.preferences.preferred_categories || [],
              preferred_craft_types: res.preferences.preferred_craft_types || [],
              preferred_states: res.preferences.preferred_states || [],
              preferred_languages: res.preferences.preferred_languages || ['en'],
              min_price: res.preferences.min_price || '',
              max_price: res.preferences.max_price || '',
            });
          }
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load recommendations.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, categoryFilter, stateFilter, minPrice, maxPrice, inStockOnly, page, isAuthenticated]);

  useEffect(() => {
    loadContent();
  }, [loadContent]);

  const handleTabChange = (tabKey) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', tabKey);
      next.set('page', '1');
      return next;
    });
    setPage(1);
  };

  const handleApplyFilters = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (categoryFilter) next.set('category', categoryFilter);
      else next.delete('category');

      if (stateFilter) next.set('state', stateFilter);
      else next.delete('state');

      if (minPrice) next.set('min_price', minPrice);
      else next.delete('min_price');

      if (maxPrice) next.set('max_price', maxPrice);
      else next.delete('max_price');

      if (inStockOnly) next.set('in_stock', 'true');
      else next.delete('in_stock');

      next.set('page', '1');
      return next;
    });
  };

  const handleResetFilters = () => {
    setCategoryFilter('');
    setStateFilter('');
    setMinPrice('');
    setMaxPrice('');
    setInStockOnly(false);
    setPage(1);
    setSearchParams((prev) => {
      const next = new URLSearchParams();
      if (activeTab) next.set('tab', activeTab);
      return next;
    });
  };

  // Feedback Actions
  const handleDismissProduct = async (productId) => {
    try {
      await recordRecommendationFeedback({
        product_id: productId,
        feedback_type: 'dismissed',
      });
      setProducts((prev) => prev.filter((p) => p.product.id !== productId));
    } catch (e) {
      // ignore
    }
  };

  const handleToggleFavourite = async (productId, nextState) => {
    try {
      await recordRecommendationFeedback({
        product_id: productId,
        feedback_type: nextState ? 'favourite' : 'relevant',
      });
    } catch (e) {
      // ignore
    }
  };

  // Save Preferences
  const handleSavePreferences = async (e) => {
    e.preventDefault();
    setSavingPrefs(true);
    setPrefSuccess(false);
    try {
      const res = await updateBuyerPreferences({
        ...preferences,
        min_price: preferences.min_price ? parseFloat(preferences.min_price) : null,
        max_price: preferences.max_price ? parseFloat(preferences.max_price) : null,
      });
      if (res.status === 'success') {
        setPrefSuccess(true);
        setTimeout(() => setPrefSuccess(false), 4000);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save preferences');
    } finally {
      setSavingPrefs(false);
    }
  };

  const pageContent = (
    <div style={{ width: '100%', margin: '0 auto' }}>
        {/* Breadcrumb Navigation */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.82rem',
            color: '#64748b',
            marginBottom: '1.25rem',
          }}
        >
          <Link to="/" style={{ color: '#64748b', textDecoration: 'none', transition: 'color 0.15s' }}>
            Home
          </Link>
          <span>/</span>
          <Link to="/marketplace" style={{ color: '#64748b', textDecoration: 'none', transition: 'color 0.15s' }}>
            Marketplace
          </Link>
          <span>/</span>
          <span style={{ fontWeight: 700, color: '#1b2a4a' }}>{t('recommendationsNav')}</span>
        </div>

        {/* Hero Header */}
        <div
          style={{
            background: 'linear-gradient(135deg, #1B2A4A 0%, #24364B 50%, #B85C38 100%)',
            borderRadius: '20px',
            padding: '2.5rem 2.25rem',
            color: '#ffffff',
            boxShadow: '0 8px 24px rgba(27, 42, 74, 0.16)',
            marginBottom: '1.75rem',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div style={{ maxWidth: '720px' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.35rem 0.85rem',
                borderRadius: '9999px',
                backgroundColor: 'rgba(255, 255, 255, 0.15)',
                color: '#fef3c7',
                fontSize: '0.78rem',
                fontWeight: 700,
                backdropFilter: 'blur(4px)',
                marginBottom: '0.85rem',
              }}
            >
              <Sparkles size={14} color="#fbbf24" />
              <span>Personalized Craft Intelligence</span>
            </div>
            <h1
              style={{
                fontSize: '2.1rem',
                fontWeight: 800,
                color: '#ffffff',
                margin: '0 0 0.65rem 0',
                letterSpacing: '-0.02em',
                lineHeight: 1.22,
              }}
            >
              {t('recommendationsTitle')}
            </h1>
            <p
              style={{
                fontSize: '0.95rem',
                color: '#e2e8f0',
                margin: 0,
                lineHeight: 1.55,
                opacity: 0.95,
              }}
            >
              {t('recommendationsSubtitle')}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            backgroundColor: '#ffffff',
            borderRadius: '14px',
            padding: '0.4rem',
            border: '1px solid #e7dfd5',
            boxShadow: '0 2px 6px rgba(0,0,0,0.03)',
            marginBottom: '1.5rem',
            overflowX: 'auto',
          }}
        >
          <button
            type="button"
            onClick={() => handleTabChange('products')}
            style={{
              padding: '0.65rem 1.15rem',
              borderRadius: '10px',
              fontSize: '0.85rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              border: 'none',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all 0.15s ease',
              backgroundColor: activeTab === 'products' ? '#B85C38' : 'transparent',
              color: activeTab === 'products' ? '#ffffff' : '#475569',
              boxShadow: activeTab === 'products' ? '0 2px 6px rgba(184, 92, 56, 0.3)' : 'none',
            }}
          >
            <ShoppingBag size={16} />
            <span>{t('recommendedProductsTab')}</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('artisans')}
            style={{
              padding: '0.65rem 1.15rem',
              borderRadius: '10px',
              fontSize: '0.85rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              border: 'none',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all 0.15s ease',
              backgroundColor: activeTab === 'artisans' ? '#B85C38' : 'transparent',
              color: activeTab === 'artisans' ? '#ffffff' : '#475569',
              boxShadow: activeTab === 'artisans' ? '0 2px 6px rgba(184, 92, 56, 0.3)' : 'none',
            }}
          >
            <Store size={16} />
            <span>{t('recommendedArtisansTab')}</span>
          </button>

          {isAuthenticated && (
            <>
              <button
                type="button"
                onClick={() => handleTabChange('favourites')}
                style={{
                  padding: '0.65rem 1.15rem',
                  borderRadius: '10px',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  border: 'none',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.15s ease',
                  backgroundColor: activeTab === 'favourites' ? '#B85C38' : 'transparent',
                  color: activeTab === 'favourites' ? '#ffffff' : '#475569',
                  boxShadow: activeTab === 'favourites' ? '0 2px 6px rgba(184, 92, 56, 0.3)' : 'none',
                }}
              >
                <Bookmark size={16} />
                <span>{t('favouritesTab')}</span>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange('preferences')}
                style={{
                  padding: '0.65rem 1.15rem',
                  borderRadius: '10px',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  border: 'none',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.15s ease',
                  backgroundColor: activeTab === 'preferences' ? '#B85C38' : 'transparent',
                  color: activeTab === 'preferences' ? '#ffffff' : '#475569',
                  boxShadow: activeTab === 'preferences' ? '0 2px 6px rgba(184, 92, 56, 0.3)' : 'none',
                }}
              >
                <Settings2 size={16} />
                <span>{t('preferencesTab')}</span>
              </button>
            </>
          )}
        </div>

        {/* Filter Bar (Only for Products and Artisans tabs) */}
        {(activeTab === 'products' || activeTab === 'artisans') && (
          <form
            onSubmit={handleApplyFilters}
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e7dfd5',
              padding: '1.25rem 1.5rem',
              boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
              marginBottom: '1.75rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '0.78rem',
                fontWeight: 700,
                color: '#1b2a4a',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                borderBottom: '1px solid #f1ede8',
                paddingBottom: '0.75rem',
                marginBottom: '1rem',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <SlidersHorizontal size={15} color="#B85C38" />
                <span>Refine Recommendations</span>
              </span>
              <button
                type="button"
                onClick={handleResetFilters}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#B85C38',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '0.78rem',
                  textTransform: 'none',
                  padding: 0,
                }}
              >
                {t('resetFilters')}
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: activeTab === 'products' ? 'repeat(auto-fit, minmax(180px, 1fr))' : 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '1rem',
                alignItems: 'flex-end',
              }}
            >
              {/* Category Filter */}
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
                  {t('filterCraftCategory')}
                </label>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.6rem 0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.85rem',
                    color: '#1e293b',
                    backgroundColor: '#ffffff',
                    boxSizing: 'border-box',
                    outline: 'none',
                  }}
                >
                  <option value="">{t('filterAllCategories')}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {getLocalizedCategory(c.name)} ({c.count || 0})
                    </option>
                  ))}
                </select>
              </div>

              {/* State / Region Filter */}
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
                  {t('filterRegionState')}
                </label>
                <select
                  value={stateFilter}
                  onChange={(e) => setStateFilter(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.6rem 0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.85rem',
                    color: '#1e293b',
                    backgroundColor: '#ffffff',
                    boxSizing: 'border-box',
                    outline: 'none',
                  }}
                >
                  <option value="">{t('filterAllRegions')}</option>
                  {regions.map((r) => (
                    <option key={r.state} value={r.state}>
                      {r.state} ({r.product_count || 0})
                    </option>
                  ))}
                </select>
              </div>

              {/* Min & Max Price (Only for products) */}
              {activeTab === 'products' && (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
                      Min Price (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={minPrice}
                      onChange={(e) => setMinPrice(e.target.value)}
                      placeholder="e.g. 500"
                      style={{
                        width: '100%',
                        padding: '0.6rem 0.75rem',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.85rem',
                        color: '#1e293b',
                        boxSizing: 'border-box',
                        outline: 'none',
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
                      Max Price (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={maxPrice}
                      onChange={(e) => setMaxPrice(e.target.value)}
                      placeholder="e.g. 5000"
                      style={{
                        width: '100%',
                        padding: '0.6rem 0.75rem',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.85rem',
                        color: '#1e293b',
                        boxSizing: 'border-box',
                        outline: 'none',
                      }}
                    />
                  </div>
                </>
              )}

              {/* Apply Button */}
              <div>
                <button
                  type="submit"
                  style={{
                    width: '100%',
                    padding: '0.65rem 1.25rem',
                    backgroundColor: '#B85C38',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    boxShadow: '0 2px 5px rgba(184, 92, 56, 0.25)',
                    transition: 'background-color 0.15s ease',
                  }}
                >
                  <Filter size={14} />
                  <span>{t('applyFilters')}</span>
                </button>
              </div>
            </div>

            {/* In-Stock Checkbox */}
            {activeTab === 'products' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.85rem' }}>
                <input
                  type="checkbox"
                  id="in_stock_toggle"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                  style={{ cursor: 'pointer', width: '15px', height: '15px', accentColor: '#B85C38' }}
                />
                <label
                  htmlFor="in_stock_toggle"
                  style={{ fontSize: '0.8rem', fontWeight: 600, color: '#334155', cursor: 'pointer' }}
                >
                  {t('filterAvailability')}
                </label>
              </div>
            )}
          </form>
        )}

        {/* Content Section: Products Grid */}
        {activeTab === 'products' && (
          <div>
            {loading ? (
              <div
                style={{
                  padding: '4rem 2rem',
                  textAlign: 'center',
                  backgroundColor: '#ffffff',
                  borderRadius: '20px',
                  border: '1px solid #e7dfd5',
                }}
              >
                <RefreshCw size={32} color="#B85C38" style={{ animation: 'spin 1s linear infinite', margin: '0 auto 0.75rem' }} />
                <p style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600, margin: 0 }}>
                  Matching authentic crafts to your preferences...
                </p>
              </div>
            ) : error ? (
              <div
                style={{
                  padding: '1.25rem',
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: '14px',
                  color: '#991b1b',
                  fontSize: '0.85rem',
                }}
              >
                {error}
              </div>
            ) : products.length === 0 ? (
              <div
                style={{
                  padding: '4rem 2rem',
                  textAlign: 'center',
                  backgroundColor: '#ffffff',
                  borderRadius: '20px',
                  border: '1px solid #e7dfd5',
                  maxWidth: '520px',
                  margin: '0 auto',
                }}
              >
                <div
                  style={{
                    width: '56px',
                    height: '56px',
                    borderRadius: '16px',
                    backgroundColor: '#fef3c7',
                    color: '#B85C38',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 1rem',
                  }}
                >
                  <ShoppingBag size={28} />
                </div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#1b2a4a', margin: '0 0 0.5rem 0' }}>
                  {t('noRecommendationsFound')}
                </h3>
                <p style={{ fontSize: '0.85rem', color: '#64748b', margin: '0 0 1.25rem 0', lineHeight: 1.5 }}>
                  {t('emptyRecommendationsHint')}
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  style={{
                    padding: '0.55rem 1.25rem',
                    border: '1px solid #B85C38',
                    backgroundColor: '#ffffff',
                    color: '#B85C38',
                    borderRadius: '10px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {t('resetFilters')}
                </button>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))',
                  gap: '1.5rem',
                }}
              >
                {products.map((item) => (
                  <RecommendedProductCard
                    key={item.product.id}
                    item={item}
                    onDismiss={isAuthenticated ? handleDismissProduct : null}
                    onToggleFavourite={isAuthenticated ? handleToggleFavourite : null}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Content Section: Artisans Grid */}
        {activeTab === 'artisans' && (
          <div>
            {loading ? (
              <div
                style={{
                  padding: '4rem 2rem',
                  textAlign: 'center',
                  backgroundColor: '#ffffff',
                  borderRadius: '20px',
                  border: '1px solid #e7dfd5',
                }}
              >
                <RefreshCw size={32} color="#B85C38" style={{ animation: 'spin 1s linear infinite', margin: '0 auto 0.75rem' }} />
                <p style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600, margin: 0 }}>
                  Finding matching master artisans...
                </p>
              </div>
            ) : error ? (
              <div
                style={{
                  padding: '1.25rem',
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: '14px',
                  color: '#991b1b',
                  fontSize: '0.85rem',
                }}
              >
                {error}
              </div>
            ) : artisans.length === 0 ? (
              <div
                style={{
                  padding: '4rem 2rem',
                  textAlign: 'center',
                  backgroundColor: '#ffffff',
                  borderRadius: '20px',
                  border: '1px solid #e7dfd5',
                  maxWidth: '520px',
                  margin: '0 auto',
                }}
              >
                <div
                  style={{
                    width: '56px',
                    height: '56px',
                    borderRadius: '16px',
                    backgroundColor: '#fef3c7',
                    color: '#B85C38',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 1rem',
                  }}
                >
                  <Store size={28} />
                </div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#1b2a4a', margin: '0 0 0.5rem 0' }}>
                  {t('noRecommendationsFound')}
                </h3>
                <p style={{ fontSize: '0.85rem', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                  {t('emptyRecommendationsHint')}
                </p>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))',
                  gap: '1.5rem',
                }}
              >
                {artisans.map((item) => (
                  <RecommendedArtisanCard key={item.artisan.id} item={item} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Content Section: Saved Favourites */}
        {activeTab === 'favourites' && (
          <div>
            {loading ? (
              <div
                style={{
                  padding: '4rem 2rem',
                  textAlign: 'center',
                  backgroundColor: '#ffffff',
                  borderRadius: '20px',
                  border: '1px solid #e7dfd5',
                }}
              >
                <RefreshCw size={32} color="#B85C38" style={{ animation: 'spin 1s linear infinite', margin: '0 auto' }} />
              </div>
            ) : favourites.length === 0 ? (
              <div
                style={{
                  padding: '4rem 2rem',
                  textAlign: 'center',
                  backgroundColor: '#ffffff',
                  borderRadius: '20px',
                  border: '1px solid #e7dfd5',
                  maxWidth: '520px',
                  margin: '0 auto',
                }}
              >
                <div
                  style={{
                    width: '56px',
                    height: '56px',
                    borderRadius: '16px',
                    backgroundColor: '#fef3c7',
                    color: '#B85C38',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 1rem',
                  }}
                >
                  <Bookmark size={28} />
                </div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#1b2a4a', margin: '0 0 0.5rem 0' }}>
                  {t('noFavouritesFound')}
                </h3>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))',
                  gap: '1.5rem',
                }}
              >
                {favourites.map((fav) => (
                  <RecommendedProductCard
                    key={fav.id}
                    item={{ product: fav, match_score: 95, match_reasons: ['Saved to your personal favourites'] }}
                    onToggleFavourite={handleToggleFavourite}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Content Section: My Preferences Configuration */}
        {activeTab === 'preferences' && (
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '20px',
              border: '1px solid #e7dfd5',
              padding: '2rem 2.25rem',
              boxShadow: '0 4px 12px rgba(0,0,0,0.03)',
              maxWidth: '680px',
              margin: '0 auto',
            }}
          >
            <div style={{ marginBottom: '1.5rem' }}>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#1b2a4a', margin: '0 0 0.35rem 0' }}>
                {t('preferencesTab')}
              </h2>
              <p style={{ fontSize: '0.85rem', color: '#64748b', margin: 0 }}>
                Configure your preferred crafts, regions, and budget for hyper-personalized matching.
              </p>
            </div>

            {prefSuccess && (
              <div
                style={{
                  padding: '0.85rem 1rem',
                  backgroundColor: '#ecfdf5',
                  border: '1px solid #a7f3d0',
                  borderRadius: '10px',
                  color: '#065f46',
                  fontSize: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  marginBottom: '1.25rem',
                }}
              >
                <CheckCircle2 size={16} color="#059669" />
                <span>{t('preferencesSavedSuccess')}</span>
              </div>
            )}

            <form onSubmit={handleSavePreferences} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Categories Selector */}
              <div>
                <label style={{ display: 'block', fontWeight: 700, fontSize: '0.82rem', color: '#1e293b', marginBottom: '0.5rem' }}>
                  {t('preferredCategoriesLabel')}
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {categories.map((c) => {
                    const isSelected = preferences.preferred_categories.includes(c.name);
                    return (
                      <button
                        type="button"
                        key={c.id}
                        onClick={() => {
                          const next = isSelected
                            ? preferences.preferred_categories.filter((cat) => cat !== c.name)
                            : [...preferences.preferred_categories, c.name];
                          setPreferences((prev) => ({ ...prev, preferred_categories: next }));
                        }}
                        style={{
                          padding: '0.45rem 0.85rem',
                          borderRadius: '8px',
                          border: isSelected ? '1px solid #B85C38' : '1px solid #e2d8cc',
                          fontWeight: 600,
                          fontSize: '0.8rem',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          backgroundColor: isSelected ? '#B85C38' : '#faf7f2',
                          color: isSelected ? '#ffffff' : '#334155',
                          boxShadow: isSelected ? '0 2px 4px rgba(184, 92, 56, 0.25)' : 'none',
                        }}
                      >
                        {getLocalizedCategory(c.name)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* States / Regions Selector */}
              <div>
                <label style={{ display: 'block', fontWeight: 700, fontSize: '0.82rem', color: '#1e293b', marginBottom: '0.5rem' }}>
                  {t('preferredStatesLabel')}
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {regions.map((r) => {
                    const isSelected = preferences.preferred_states.includes(r.state);
                    return (
                      <button
                        type="button"
                        key={r.state}
                        onClick={() => {
                          const next = isSelected
                            ? preferences.preferred_states.filter((st) => st !== r.state)
                            : [...preferences.preferred_states, r.state];
                          setPreferences((prev) => ({ ...prev, preferred_states: next }));
                        }}
                        style={{
                          padding: '0.45rem 0.85rem',
                          borderRadius: '8px',
                          border: isSelected ? '1px solid #B85C38' : '1px solid #e2d8cc',
                          fontWeight: 600,
                          fontSize: '0.8rem',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          backgroundColor: isSelected ? '#B85C38' : '#faf7f2',
                          color: isSelected ? '#ffffff' : '#334155',
                          boxShadow: isSelected ? '0 2px 4px rgba(184, 92, 56, 0.25)' : 'none',
                        }}
                      >
                        {r.state}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Budget Range Inputs */}
              <div>
                <label style={{ display: 'block', fontWeight: 700, fontSize: '0.82rem', color: '#1e293b', marginBottom: '0.5rem' }}>
                  {t('budgetRangeLabel')}
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <input
                    type="number"
                    min="0"
                    placeholder="Min Price (₹)"
                    value={preferences.min_price}
                    onChange={(e) => setPreferences((prev) => ({ ...prev, min_price: e.target.value }))}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.75rem',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      color: '#1e293b',
                      boxSizing: 'border-box',
                      outline: 'none',
                    }}
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Max Price (₹)"
                    value={preferences.max_price}
                    onChange={(e) => setPreferences((prev) => ({ ...prev, max_price: e.target.value }))}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.75rem',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      color: '#1e293b',
                      boxSizing: 'border-box',
                      outline: 'none',
                    }}
                  />
                </div>
              </div>

              {/* Preferred Languages */}
              <div>
                <label style={{ display: 'block', fontWeight: 700, fontSize: '0.82rem', color: '#1e293b', marginBottom: '0.5rem' }}>
                  {t('preferredLanguagesLabel')}
                </label>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {[
                    { code: 'en', label: 'English' },
                    { code: 'te', label: 'తెలుగు (Telugu)' },
                    { code: 'hi', label: 'हिन्दी (Hindi)' },
                  ].map((l) => {
                    const isSelected = preferences.preferred_languages.includes(l.code);
                    return (
                      <button
                        type="button"
                        key={l.code}
                        onClick={() => {
                          const next = isSelected
                            ? preferences.preferred_languages.filter((code) => code !== l.code)
                            : [...preferences.preferred_languages, l.code];
                          setPreferences((prev) => ({
                            ...prev,
                            preferred_languages: next.length > 0 ? next : ['en'],
                          }));
                        }}
                        style={{
                          padding: '0.45rem 0.85rem',
                          borderRadius: '8px',
                          border: isSelected ? '1px solid #B85C38' : '1px solid #e2d8cc',
                          fontWeight: 600,
                          fontSize: '0.8rem',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          backgroundColor: isSelected ? '#B85C38' : '#faf7f2',
                          color: isSelected ? '#ffffff' : '#334155',
                          boxShadow: isSelected ? '0 2px 4px rgba(184, 92, 56, 0.25)' : 'none',
                        }}
                      >
                        {l.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Save Button */}
              <div style={{ paddingTop: '1rem', borderTop: '1px solid #f1ede8', display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="submit"
                  disabled={savingPrefs}
                  style={{
                    padding: '0.75rem 1.75rem',
                    backgroundColor: '#B85C38',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '10px',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                    cursor: savingPrefs ? 'not-allowed' : 'pointer',
                    opacity: savingPrefs ? 0.7 : 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    boxShadow: '0 2px 6px rgba(184, 92, 56, 0.3)',
                    transition: 'background-color 0.15s ease',
                  }}
                >
                  {savingPrefs ? (
                    <>
                      <RefreshCw size={15} style={{ animation: 'spin 1s linear infinite' }} />
                      <span>{t('savingPreferences')}</span>
                    </>
                  ) : (
                    <span>{t('savePreferencesBtn')}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Pagination (Products and Artisans) */}
        {(activeTab === 'products' || activeTab === 'artisans') && pagination.total_pages > 1 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderTop: '1px solid #e7dfd5',
              paddingTop: '1.25rem',
              marginTop: '1.5rem',
            }}
          >
            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>
              Page {pagination.page} of {pagination.total_pages} ({pagination.total} matches)
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={pagination.page <= 1}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '0.45rem 0.85rem',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  backgroundColor: '#ffffff',
                  color: pagination.page <= 1 ? '#94a3b8' : '#334155',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: pagination.page <= 1 ? 'not-allowed' : 'pointer',
                  opacity: pagination.page <= 1 ? 0.5 : 1,
                }}
              >
                <ChevronLeft size={15} />
                <span>Prev</span>
              </button>
              <button
                onClick={() => setPage((p) => Math.min(pagination.total_pages, p + 1))}
                disabled={pagination.page >= pagination.total_pages}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '0.45rem 0.85rem',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  backgroundColor: '#ffffff',
                  color: pagination.page >= pagination.total_pages ? '#94a3b8' : '#334155',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: pagination.page >= pagination.total_pages ? 'not-allowed' : 'pointer',
                  opacity: pagination.page >= pagination.total_pages ? 0.5 : 1,
                }}
              >
                <span>Next</span>
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>
  );

  if (isAuthenticated && user?.role === 'buyer') {
    return (
      <BuyerLayout activeTab={activeTab === 'favourites' ? 'favourites' : activeTab === 'preferences' ? 'preferences' : 'recommendations'}>
        {pageContent}
      </BuyerLayout>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#FAF7F2', padding: '2rem 1.25rem 4rem' }}>
      <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
        {pageContent}
      </div>
    </div>
  );
}
