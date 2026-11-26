import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import {
  getMarketplaceProducts,
  getFeaturedProducts,
  getMarketplaceCategories,
  getMarketplaceRegions,
  getProductImageUrl,
} from '../../services/api';
import {
  Search,
  SlidersHorizontal,
  Sparkles,
  MapPin,
  ChevronLeft,
  ChevronRight,
  X,
  ShieldCheck,
  Package,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';

export default function MarketplacePage() {
  const { t, language, getLocalizedCategory } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  // Search & Filter State
  const [queryInput, setQueryInput] = useState(searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || '');
  const [selectedRegion, setSelectedRegion] = useState(searchParams.get('region') || '');
  const [minPrice, setMinPrice] = useState(searchParams.get('min_price') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('max_price') || '');
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || 'newest');
  const [currentPage, setCurrentPage] = useState(parseInt(searchParams.get('page') || '1', 10));

  // Data State
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, per_page: 12, total_pages: 1 });
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [regions, setRegions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Load Categories, Regions, and Featured Products on mount
  useEffect(() => {
    let isMounted = true;
    async function loadMeta() {
      try {
        const [catRes, regRes, featRes] = await Promise.all([
          getMarketplaceCategories().catch(() => ({ data: [] })),
          getMarketplaceRegions().catch(() => ({ data: [] })),
          getFeaturedProducts(4).catch(() => ({ data: [] })),
        ]);
        if (isMounted) {
          setCategories(catRes.categories || catRes.data || []);
          setRegions(regRes.regions || regRes.data || []);
          setFeaturedProducts(featRes.featured_products || featRes.data || []);
        }
      } catch (err) {
        console.error('Failed to load marketplace metadata:', err);
      }
    }
    loadMeta();
    return () => {
      isMounted = false;
    };
  }, []);

  // Sync state to URL search params
  const updateUrlParams = useCallback(
    (params) => {
      const nextParams = new URLSearchParams();
      if (params.q) nextParams.set('q', params.q);
      if (params.category) nextParams.set('category', params.category);
      if (params.region) nextParams.set('region', params.region);
      if (params.min_price) nextParams.set('min_price', params.min_price);
      if (params.max_price) nextParams.set('max_price', params.max_price);
      if (params.sort && params.sort !== 'newest') nextParams.set('sort', params.sort);
      if (params.page && params.page > 1) nextParams.set('page', params.page.toString());
      setSearchParams(nextParams, { replace: true });
    },
    [setSearchParams]
  );

  // Fetch Products based on current filters
  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        q: queryInput.trim() || undefined,
        category: selectedCategory || undefined,
        region: selectedRegion || undefined,
        min_price: minPrice ? parseFloat(minPrice) : undefined,
        max_price: maxPrice ? parseFloat(maxPrice) : undefined,
        sort: sortBy,
        page: currentPage,
        per_page: 12,
        lang: language,
      };

      const res = await getMarketplaceProducts(params);
      if (res.status === 'success') {
        const productList = res.products || res.data || [];
        setProducts(productList);
        setPagination(
          res.pagination || {
            total: productList.length,
            page: currentPage,
            per_page: 12,
            total_pages: 1,
          }
        );
      } else {
        setError(res.message || 'Failed to load products');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Error connecting to marketplace service');
    } finally {
      setLoading(false);
    }
  }, [queryInput, selectedCategory, selectedRegion, minPrice, maxPrice, sortBy, currentPage, language]);

  // Execute fetch when filters change
  useEffect(() => {
    fetchProducts();
    updateUrlParams({
      q: queryInput.trim(),
      category: selectedCategory,
      region: selectedRegion,
      min_price: minPrice,
      max_price: maxPrice,
      sort: sortBy,
      page: currentPage,
    });
  }, [selectedCategory, selectedRegion, minPrice, maxPrice, sortBy, currentPage, fetchProducts, updateUrlParams]);

  // Search submission
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchProducts();
  };

  // Clear all filters
  const handleClearFilters = () => {
    setQueryInput('');
    setSelectedCategory('');
    setSelectedRegion('');
    setMinPrice('');
    setMaxPrice('');
    setSortBy('newest');
    setCurrentPage(1);
    setSearchParams({}, { replace: true });
  };

  const hasActiveFilters = Boolean(
    queryInput || selectedCategory || selectedRegion || minPrice || maxPrice || sortBy !== 'newest'
  );

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '1.5rem 1.25rem 4rem' }}>
      {/* Hero Banner */}
      <section
        style={{
          background: 'linear-gradient(135deg, #78350f 0%, #b45309 60%, #d97706 100%)',
          borderRadius: '20px',
          padding: '3rem 2rem',
          color: '#ffffff',
          marginBottom: '2.5rem',
          boxShadow: '0 10px 25px -5px rgba(180, 83, 9, 0.3)',
          textAlign: 'center',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div style={{ maxWidth: '780px', margin: '0 auto', position: 'relative', zIndex: 2 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              backgroundColor: 'rgba(255, 255, 255, 0.18)',
              backdropFilter: 'blur(8px)',
              padding: '0.35rem 0.9rem',
              borderRadius: '20px',
              fontSize: '0.85rem',
              fontWeight: 600,
              marginBottom: '1rem',
              letterSpacing: '0.02em',
            }}
          >
            <ShieldCheck size={16} />
            <span>{t('verifiedLivingWage')}</span>
          </div>

          <h1
            style={{
              fontSize: '2.4rem',
              fontWeight: 800,
              lineHeight: 1.2,
              marginBottom: '0.9rem',
              textShadow: '0 2px 4px rgba(0,0,0,0.15)',
            }}
          >
            {t('marketplaceTitle')}
          </h1>

          <p
            style={{
              fontSize: '1.05rem',
              lineHeight: 1.5,
              opacity: 0.95,
              marginBottom: '2rem',
              color: '#fef3c7',
            }}
          >
            {t('marketplaceSubtitle')}
          </p>

          {/* Primary Search Bar */}
          <form
            onSubmit={handleSearchSubmit}
            style={{
              display: 'flex',
              alignItems: 'center',
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              padding: '0.4rem 0.5rem',
              boxShadow: '0 4px 15px rgba(0, 0, 0, 0.2)',
              maxWidth: '650px',
              margin: '0 auto',
            }}
          >
            <div style={{ padding: '0 0.75rem', color: '#94a3b8', display: 'flex', alignItems: 'center' }}>
              <Search size={20} />
            </div>
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder={t('searchMarketplacePlaceholder')}
              style={{
                flex: 1,
                border: 'none',
                outline: 'none',
                fontSize: '0.95rem',
                color: '#1e293b',
                padding: '0.6rem 0',
                backgroundColor: 'transparent',
              }}
            />
            {queryInput && (
              <button
                type="button"
                onClick={() => {
                  setQueryInput('');
                  setCurrentPage(1);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '0.4rem',
                  display: 'flex',
                  alignItems: 'center',
                }}
                title="Clear query"
              >
                <X size={16} />
              </button>
            )}
            <button
              type="submit"
              style={{
                backgroundColor: '#b45309',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.65rem 1.4rem',
                fontWeight: 600,
                fontSize: '0.9rem',
                cursor: 'pointer',
                transition: 'background-color 0.2s',
              }}
            >
              {t('search')}
            </button>
          </form>

          {/* Category Quick Pills */}
          {categories.length > 0 && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                flexWrap: 'wrap',
                gap: '0.5rem',
                marginTop: '1.5rem',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('');
                  setCurrentPage(1);
                }}
                style={{
                  border: 'none',
                  cursor: 'pointer',
                  padding: '0.35rem 0.85rem',
                  borderRadius: '20px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  backgroundColor: !selectedCategory ? '#ffffff' : 'rgba(255, 255, 255, 0.2)',
                  color: !selectedCategory ? '#78350f' : '#ffffff',
                  transition: 'all 0.15s ease',
                }}
              >
                {t('allCategories')}
              </button>
              {categories.slice(0, 6).map((cat) => (
                <button
                  key={cat.id || cat.name}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(selectedCategory === cat.name ? '' : cat.name);
                    setCurrentPage(1);
                  }}
                  style={{
                    border: 'none',
                    cursor: 'pointer',
                    padding: '0.35rem 0.85rem',
                    borderRadius: '20px',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    backgroundColor:
                      selectedCategory === cat.name ? '#ffffff' : 'rgba(255, 255, 255, 0.2)',
                    color: selectedCategory === cat.name ? '#78350f' : '#ffffff',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {getLocalizedCategory(cat.name)} ({cat.product_count})
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Featured Masterpieces Showcase */}
      {featuredProducts.length > 0 && !hasActiveFilters && (
        <section style={{ marginBottom: '3rem' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '1.25rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  backgroundColor: '#fef3c7',
                  color: '#b45309',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Sparkles size={18} />
              </div>
              <h2 style={{ fontSize: '1.4rem', color: '#1e293b', fontWeight: 700, margin: 0 }}>
                {t('featuredCrafts')}
              </h2>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
              gap: '1.5rem',
            }}
          >
            {featuredProducts.map((p) => (
              <ProductCard key={`feat-${p.id}`} product={p} t={t} getLocalizedCategory={getLocalizedCategory} />
            ))}
          </div>
        </section>
      )}

      {/* Filter and Browse Section */}
      <section>
        {/* Filters Bar */}
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            padding: '1rem 1.25rem',
            marginBottom: '1.5rem',
            boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap', flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#64748b', fontSize: '0.88rem', fontWeight: 600 }}>
                <SlidersHorizontal size={16} />
                <span>{t('filter')}</span>
              </div>

              {/* Category Filter */}
              <select
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setCurrentPage(1);
                }}
                style={filterSelectStyle}
              >
                <option value="">{t('allCategories')}</option>
                {categories.map((c) => (
                  <option key={c.name} value={c.name}>
                    {getLocalizedCategory(c.name)} ({c.product_count})
                  </option>
                ))}
              </select>

              {/* Region Filter */}
              <select
                value={selectedRegion}
                onChange={(e) => {
                  setSelectedRegion(e.target.value);
                  setCurrentPage(1);
                }}
                style={filterSelectStyle}
              >
                <option value="">{t('allRegions')}</option>
                {regions.map((r) => (
                  <option key={r.state} value={r.state}>
                    {r.state} ({r.product_count})
                  </option>
                ))}
              </select>

              {/* Price Range */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <input
                  type="number"
                  placeholder={t('minPrice')}
                  value={minPrice}
                  onChange={(e) => {
                    setMinPrice(e.target.value);
                    setCurrentPage(1);
                  }}
                  style={{ ...filterSelectStyle, width: '90px' }}
                />
                <span style={{ color: '#94a3b8' }}>-</span>
                <input
                  type="number"
                  placeholder={t('maxPrice')}
                  value={maxPrice}
                  onChange={(e) => {
                    setMaxPrice(e.target.value);
                    setCurrentPage(1);
                  }}
                  style={{ ...filterSelectStyle, width: '90px' }}
                />
              </div>

              {/* Clear Filters Button */}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    backgroundColor: '#fee2e2',
                    color: '#991b1b',
                    border: 'none',
                    padding: '0.4rem 0.75rem',
                    borderRadius: '6px',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <X size={14} />
                  <span>{t('clearFilters')}</span>
                </button>
              )}
            </div>

            {/* Sort Dropdown */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.85rem', color: '#64748b' }}>{t('sortBy')}:</span>
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setCurrentPage(1);
                }}
                style={{ ...filterSelectStyle, fontWeight: 600, color: '#1e293b' }}
              >
                <option value="newest">{t('sortNewest')}</option>
                <option value="price_asc">{t('sortPriceLowHigh')}</option>
                <option value="price_desc">{t('sortPriceHighLow')}</option>
                <option value="title_asc">{t('sortTitleAsc')}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Results Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1rem',
            padding: '0 0.25rem',
          }}
        >
          <span style={{ fontSize: '0.9rem', color: '#64748b', fontWeight: 500 }}>
            {t('showingResults', { count: pagination.total })}
          </span>
          {loading && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', color: '#b45309' }}>
              <RefreshCw size={14} className="spin-animate" /> {t('loading')}
            </span>
          )}
        </div>

        {/* Error Notification */}
        {error && (
          <div
            style={{
              backgroundColor: '#fef2f2',
              color: '#991b1b',
              padding: '1rem',
              borderRadius: '8px',
              marginBottom: '1.5rem',
              border: '1px solid #fecaca',
            }}
          >
            {error}
          </div>
        )}

        {/* Products Grid */}
        {!loading && products.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              padding: '4rem 2rem',
              border: '1px dashed #cbd5e1',
              marginTop: '1rem',
            }}
          >
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                backgroundColor: '#fef3c7',
                color: '#b45309',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1rem',
              }}
            >
              <Package size={28} />
            </div>
            <h3 style={{ fontSize: '1.25rem', color: '#1e293b', marginBottom: '0.5rem', fontWeight: 700 }}>
              {hasActiveFilters ? t('noProductsFound') : t('noProductsAvailable')}
            </h3>
            <p style={{ color: '#64748b', fontSize: '0.95rem', maxWidth: '450px', margin: '0 auto 1.5rem' }}>
              {hasActiveFilters ? t('noProductsFoundDesc') : t('noProductsAvailableDesc')}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                style={{
                  backgroundColor: '#b45309',
                  color: '#ffffff',
                  border: 'none',
                  padding: '0.65rem 1.25rem',
                  borderRadius: '8px',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                }}
              >
                {t('clearFilters')}
              </button>
            )}
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
              gap: '1.5rem',
              marginBottom: '2.5rem',
            }}
          >
            {products.map((p) => (
              <ProductCard key={p.id} product={p} t={t} getLocalizedCategory={getLocalizedCategory} />
            ))}
          </div>
        )}

        {/* Pagination Controls */}
        {pagination.total_pages > 1 && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: '0.75rem',
              marginTop: '2rem',
            }}
          >
            <button
              type="button"
              disabled={currentPage <= 1 || loading}
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.55rem 1rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: currentPage <= 1 ? '#f1f5f9' : '#ffffff',
                color: currentPage <= 1 ? '#94a3b8' : '#334155',
                cursor: currentPage <= 1 ? 'not-allowed' : 'pointer',
                fontWeight: 600,
                fontSize: '0.88rem',
              }}
            >
              <ChevronLeft size={16} />
              <span>{t('pagePrev')}</span>
            </button>

            <span style={{ fontSize: '0.9rem', color: '#475569', fontWeight: 600, padding: '0 0.5rem' }}>
              {t('pageInfo', { current: pagination.page, total: pagination.total_pages })}
            </span>

            <button
              type="button"
              disabled={currentPage >= pagination.total_pages || loading}
              onClick={() => setCurrentPage((prev) => Math.min(pagination.total_pages, prev + 1))}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.55rem 1rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: currentPage >= pagination.total_pages ? '#f1f5f9' : '#ffffff',
                color: currentPage >= pagination.total_pages ? '#94a3b8' : '#334155',
                cursor: currentPage >= pagination.total_pages ? 'not-allowed' : 'pointer',
                fontWeight: 600,
                fontSize: '0.88rem',
              }}
            >
              <span>{t('pageNext')}</span>
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </section>

      {/* Regional Heritage Hubs Callout */}
      {regions.length > 0 && (
        <section
          style={{
            marginTop: '4rem',
            backgroundColor: '#fffbeb',
            borderRadius: '16px',
            border: '1px solid #fef3c7',
            padding: '2rem 1.5rem',
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
            <h3 style={{ fontSize: '1.3rem', color: '#78350f', fontWeight: 700, margin: '0 0 0.4rem 0' }}>
              {t('exploreByRegion')}
            </h3>
            <p style={{ color: '#92400e', fontSize: '0.9rem', margin: 0 }}>
              Celebrate indigenous craft traditions preserved across geographical craft clusters.
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: '0.75rem',
            }}
          >
            {regions.map((reg) => (
              <button
                key={reg.state}
                type="button"
                onClick={() => {
                  setSelectedRegion(reg.state);
                  setCurrentPage(1);
                  window.scrollTo({ top: 400, behavior: 'smooth' });
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  backgroundColor: '#ffffff',
                  border: '1px solid #fde68a',
                  padding: '0.6rem 1rem',
                  borderRadius: '10px',
                  color: '#78350f',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                  transition: 'transform 0.15s ease',
                }}
              >
                <MapPin size={15} color="#b45309" />
                <span>{reg.state}</span>
                <span
                  style={{
                    backgroundColor: '#fef3c7',
                    color: '#b45309',
                    fontSize: '0.75rem',
                    padding: '0.1rem 0.45rem',
                    borderRadius: '12px',
                    fontWeight: 700,
                  }}
                >
                  {reg.product_count}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/**
 * Reusable Product Card Component
 */
function ProductCard({ product, t, getLocalizedCategory }) {
  const imageUrl = getProductImageUrl(product.image_url);
  const location = [product.artisan?.district, product.artisan?.state].filter(Boolean).join(', ');
  const displayPrice = (product.base_price !== null && product.base_price !== undefined)
    ? `₹${Number(product.base_price).toLocaleString('en-IN')}`
    : product.price ? `₹${Number(product.price).toLocaleString('en-IN')}` : 'Price on request';

  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        borderRadius: '14px',
        border: '1px solid #e2e8f0',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 2px 5px rgba(0,0,0,0.04)',
        transition: 'transform 0.2s ease, box-shadow 0.2s ease',
      }}
    >
      {/* Product Image */}
      <Link
        to={`/products/${product.id}`}
        style={{
          position: 'relative',
          display: 'block',
          width: '100%',
          paddingTop: '75%', // 4:3 Aspect Ratio
          backgroundColor: '#f8fafc',
          overflow: 'hidden',
        }}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={product.title}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transition: 'transform 0.3s ease',
            }}
          />
        ) : (
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#94a3b8',
              backgroundColor: '#f1f5f9',
            }}
          >
            <Package size={36} />
          </div>
        )}

        {/* Stock Status Badge */}
        {product.stock_quantity > 0 ? (
          <span
            style={{
              position: 'absolute',
              bottom: '8px',
              left: '8px',
              backgroundColor: 'rgba(255, 255, 255, 0.92)',
              backdropFilter: 'blur(4px)',
              color: product.stock_quantity <= 2 ? '#b45309' : '#15803d',
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '0.2rem 0.55rem',
              borderRadius: '6px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
            }}
          >
            {product.stock_quantity <= 2
              ? t('unitsLeft', { count: product.stock_quantity })
              : t('inStock')}
          </span>
        ) : (
          <span
            style={{
              position: 'absolute',
              bottom: '8px',
              left: '8px',
              backgroundColor: 'rgba(239, 68, 68, 0.92)',
              color: '#ffffff',
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '0.2rem 0.55rem',
              borderRadius: '6px',
            }}
          >
            {t('outOfStock')}
          </span>
        )}
      </Link>

      {/* Card Content */}
      <div style={{ padding: '1.1rem', display: 'flex', flexDirection: 'column', flex: 1 }}>
        {/* Category & Craft Tag */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.4rem', flexWrap: 'wrap' }}>
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 700,
              color: '#b45309',
              textTransform: 'uppercase',
              letterSpacing: '0.03em',
            }}
          >
            {getLocalizedCategory(product.category_name)}
          </span>
          {product.craft_type && (
            <>
              <span style={{ color: '#cbd5e1', fontSize: '0.75rem' }}>•</span>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{product.craft_type}</span>
            </>
          )}
        </div>

        {/* Product Title */}
        <h3
          style={{
            fontSize: '1.02rem',
            fontWeight: 700,
            color: '#1e293b',
            margin: '0 0 0.5rem 0',
            lineHeight: 1.35,
          }}
        >
          <Link
            to={`/products/${product.id}`}
            style={{ textDecoration: 'none', color: 'inherit' }}
          >
            {product.title}
          </Link>
        </h3>

        {/* Artisan Maker */}
        {product.artisan && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.82rem',
              color: '#64748b',
              marginBottom: '0.85rem',
            }}
          >
            <MapPin size={13} color="#94a3b8" />
            <Link
              to={`/artisans/${product.artisan.id}`}
              style={{ textDecoration: 'none', color: '#475569', fontWeight: 500 }}
            >
              {product.artisan.full_name}
            </Link>
            {location && <span style={{ color: '#94a3b8' }}>• {location}</span>}
          </div>
        )}

        {/* Price & Action */}
        <div
          style={{
            marginTop: 'auto',
            paddingTop: '0.85rem',
            borderTop: '1px solid #f1f5f9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <span style={{ display: 'block', fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase' }}>
              {t('directArtisanPrice')}
            </span>
            <strong style={{ fontSize: '1.15rem', color: '#b45309', fontWeight: 800 }}>
              {displayPrice}
            </strong>
          </div>

          <Link
            to={`/products/${product.id}`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              backgroundColor: '#fef3c7',
              color: '#92400e',
              padding: '0.45rem 0.85rem',
              borderRadius: '7px',
              fontSize: '0.82rem',
              fontWeight: 700,
              textDecoration: 'none',
              transition: 'background-color 0.15s ease',
            }}
          >
            <span>{t('viewCraftDetails')}</span>
            <ArrowRight size={13} />
          </Link>
        </div>
      </div>
    </div>
  );
}

const filterSelectStyle = {
  backgroundColor: '#f8fafc',
  border: '1px solid #cbd5e1',
  borderRadius: '6px',
  padding: '0.45rem 0.75rem',
  fontSize: '0.85rem',
  color: '#334155',
  outline: 'none',
};
