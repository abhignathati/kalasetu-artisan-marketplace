import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import ArtisanLayout from '../../components/artisan/ArtisanLayout';
import { useLanguage } from '../../context/LanguageContext';
import {
  getMarketOpportunities,
  analyzeProductMarketOpportunities,
  getProductMarketOpportunities,
  saveArtisanOpportunity,
  unsaveArtisanOpportunity,
  updateOpportunityStatus,
  getPortfolioMarketInsights,
  getArtisanProducts,
} from '../../services/api';
import {
  Compass,
  MapPin,
  Calendar,
  Users,
  TrendingUp,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Package,
  Layers,
  ArrowRight,
  Info,
  Check,
  X,
  Filter,
} from 'lucide-react';

export default function MarketOpportunitiesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialProductId = searchParams.get('product') || '';

  const { t, language: appLang, getLocalizedCategory } = useLanguage();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Active Tab: 'markets' | 'segments' | 'insights' | 'ai' | 'saved'
  const [activeTab, setActiveTab] = useState('markets');

  // Product Selection & Portfolio Mode
  const [products, setProducts] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState(initialProductId);

  // Data states
  const [opportunities, setOpportunities] = useState([]);
  const [summary, setSummary] = useState({
    total_opportunities: 0,
    regional_opportunities: 0,
    online_opportunities: 0,
    saved_count: 0,
  });
  const [customerSegments, setCustomerSegments] = useState([]);
  const [insights, setInsights] = useState(null);
  const [aiRecommendations, setAiRecommendations] = useState('');
  const [aiLanguage, setAiLanguage] = useState(appLang || 'en');

  // Directory Filters
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  // Opportunity Details Modal
  const [selectedOpp, setSelectedOpp] = useState(null);

  // Load Artisan Products for dropdown
  useEffect(() => {
    async function loadProducts() {
      try {
        const res = await getArtisanProducts();
        if (res.status === 'success') {
          setProducts(res.products || []);
        }
      } catch (err) {
        console.error('Failed to load artisan products:', err);
      }
    }
    loadProducts();
  }, []);

  // Main Data Loader
  const loadMarketData = useCallback(async (prodId = selectedProductId, lang = aiLanguage) => {
    try {
      setLoading(true);
      setError(null);

      if (prodId) {
        // Product-specific market analysis
        const res = await getProductMarketOpportunities(prodId, lang);
        if (res.status === 'success') {
          setOpportunities(res.opportunities || []);
          setCustomerSegments(res.customer_segments || []);
          setInsights(res.insights || {});
          setAiRecommendations(res.analysis?.ai_recommendations || '');
          if (res.analysis?.ai_recommendations_language) {
            setAiLanguage(res.analysis.ai_recommendations_language);
          }

          // Calculate summary for this product's opportunities
          const opps = res.opportunities || [];
          setSummary({
            total_opportunities: opps.length,
            regional_opportunities: opps.filter((o) => ['exhibition_fair', 'tourist_market'].includes(o.opportunity_type)).length,
            online_opportunities: opps.filter((o) => ['online_marketplace', 'cooperative_channel'].includes(o.opportunity_type)).length,
            saved_count: opps.filter((o) => o.is_saved).length,
          });
        }
      } else {
        // Portfolio-wide craft market insights & directory
        const [dirRes, insRes] = await Promise.all([
          getMarketOpportunities({ category: categoryFilter, type: typeFilter }),
          getPortfolioMarketInsights(lang),
        ]);

        if (dirRes.status === 'success') {
          setOpportunities(dirRes.opportunities || []);
          setSummary({
            total_opportunities: dirRes.summary?.total_opportunities || 0,
            regional_opportunities: dirRes.summary?.regional_opportunities || 0,
            online_opportunities: dirRes.summary?.online_opportunities || 0,
            saved_count: dirRes.summary?.saved_count || 0,
          });
        }

        if (insRes.status === 'success') {
          setCustomerSegments(insRes.customer_segments || []);
          setInsights({
            demand_indicators: {
              overall_demand_trend: 'High domestic demand for verified handmade Indian crafts with living wage ethics.',
              pricing_synergy: 'Direct linkage channels allow full margin retention without middleman discount cuts.',
            },
            seasonal_insights: insRes.seasonal_calendar || {},
            regional_insights: insRes.regional_synergy || {},
            confidence_level: 'high',
            confidence_reason: `Supported by ${dirRes.opportunities?.length || 0} active craft opportunities across India.`,
          });
        }
      }
    } catch (err) {
      console.error('Failed to load market opportunities:', err);
      setError(err.message || 'Failed to load market opportunities.');
    } finally {
      setLoading(false);
    }
  }, [selectedProductId, aiLanguage, categoryFilter, typeFilter]);

  useEffect(() => {
    loadMarketData(selectedProductId, appLang);
  }, [selectedProductId, appLang, categoryFilter, typeFilter]);

  // Handle Product Dropdown Switch
  const handleProductChange = (e) => {
    const newId = e.target.value;
    setSelectedProductId(newId);
    if (newId) {
      setSearchParams({ product: newId });
    } else {
      setSearchParams({});
    }
  };

  // Trigger Fresh AI Analysis
  const handleRefreshAnalysis = async (lang = aiLanguage) => {
    try {
      setRefreshing(true);
      setError(null);
      setAiLanguage(lang);

      if (selectedProductId) {
        const res = await analyzeProductMarketOpportunities(selectedProductId, lang);
        if (res.status === 'success') {
          setOpportunities(res.opportunities || []);
          setCustomerSegments(res.customer_segments || []);
          setInsights(res.insights || {});
          setAiRecommendations(res.analysis?.ai_recommendations || '');
          setSuccessMsg(t('refreshInsightsBtn') + ' ' + t('success'));
          setTimeout(() => setSuccessMsg(null), 3500);
        }
      } else {
        await loadMarketData('', lang);
        setSuccessMsg(t('refreshInsightsBtn') + ' ' + t('success'));
        setTimeout(() => setSuccessMsg(null), 3500);
      }
    } catch (err) {
      console.error('Failed to refresh market analysis:', err);
      setError(err.message || 'Failed to refresh market analysis.');
    } finally {
      setRefreshing(false);
    }
  };

  // Save / Bookmark Opportunity
  const handleToggleSave = async (opp) => {
    try {
      setSavingId(opp.id);
      setError(null);

      if (opp.is_saved) {
        await unsaveArtisanOpportunity(opp.id);
        setOpportunities((prev) =>
          prev.map((o) => (o.id === opp.id ? { ...o, is_saved: false, saved_status: null } : o))
        );
        setSummary((prev) => ({ ...prev, saved_count: Math.max(0, prev.saved_count - 1) }));
      } else {
        await saveArtisanOpportunity(opp.id, {
          product_id: selectedProductId || null,
          notes: 'Saved from market opportunities dashboard',
        });
        setOpportunities((prev) =>
          prev.map((o) => (o.id === opp.id ? { ...o, is_saved: true, saved_status: 'saved' } : o))
        );
        setSummary((prev) => ({ ...prev, saved_count: prev.saved_count + 1 }));
        setSuccessMsg(t('savedBadge') + '!');
        setTimeout(() => setSuccessMsg(null), 2500);
      }
    } catch (err) {
      console.error('Failed to toggle save opportunity:', err);
      setError(err.message || 'Failed to update saved opportunity.');
    } finally {
      setSavingId(null);
    }
  };

  // Update Status ('saved' -> 'explored')
  const handleUpdateStatus = async (oppId, newStatus) => {
    try {
      setError(null);
      await updateOpportunityStatus(oppId, newStatus);
      setOpportunities((prev) =>
        prev.map((o) => (o.id === oppId ? { ...o, saved_status: newStatus } : o))
      );
    } catch (err) {
      console.error('Failed to update status:', err);
      setError(err.message || 'Failed to update opportunity status.');
    }
  };

  // Helper: Format Opportunity Type Label
  const getChannelBadge = (type) => {
    switch (type) {
      case 'exhibition_fair':
        return { label: t('filterExhibitions'), bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe' };
      case 'state_emporium':
        return { label: t('filterStateEmporiums'), bg: '#fef3c7', text: '#92400e', border: '#fde68a' };
      case 'tourist_market':
        return { label: t('filterTouristMarkets'), bg: '#ecfdf5', text: '#065f46', border: '#a7f3d0' };
      case 'online_marketplace':
      case 'cooperative_channel':
        return { label: t('filterOnlineCoops'), bg: '#f3e8ff', text: '#6b21a8', border: '#e9d5ff' };
      default:
        return { label: type, bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' };
    }
  };

  // Filtered list for display
  const displayedOpportunities = activeTab === 'saved'
    ? opportunities.filter((o) => o.is_saved)
    : opportunities;

  const selectedProduct = products.find((p) => p.id === selectedProductId);

  return (
    <ArtisanLayout>
      <div style={{ maxWidth: '1150px', margin: '0 auto', paddingBottom: '3rem' }}>
        {/* Page Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
            marginBottom: '1.25rem',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
              <Compass size={24} color="#b45309" />
              <h1 style={{ margin: 0, fontSize: '1.5rem', color: '#1e293b', fontWeight: 800 }}>
                {t('marketOpportunitiesTitle')}
              </h1>
            </div>
            <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b', maxWidth: '700px' }}>
              {t('marketOpportunitiesSubtitle')}
            </p>
          </div>

          {/* Product Filter Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>
              {t('filterByProduct')}:
            </span>
            <select
              value={selectedProductId}
              onChange={handleProductChange}
              style={{
                padding: '0.5rem 0.85rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                fontSize: '0.85rem',
                color: '#1e293b',
                fontWeight: 500,
                cursor: 'pointer',
                minWidth: '240px',
              }}
            >
              <option value="">{t('allProductsPortfolio')}</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.category?.name || 'Craft'})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Selected Product Banner (when product selected) */}
        {selectedProduct && (
          <div
            style={{
              backgroundColor: '#fffbeb',
              borderRadius: '10px',
              border: '1px solid #fde68a',
              padding: '0.85rem 1.25rem',
              marginBottom: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.75rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <Package size={20} color="#b45309" />
              <div>
                <span style={{ fontSize: '0.78rem', color: '#92400e', fontWeight: 600, textTransform: 'uppercase' }}>
                  Analyzing Opportunities for:
                </span>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#1e293b' }}>
                  {selectedProduct.title}
                  {selectedProduct.base_price && (
                    <span style={{ marginLeft: '0.5rem', color: '#059669', fontSize: '0.85rem' }}>
                      (₹{Number(selectedProduct.base_price).toLocaleString('en-IN')})
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Link
                to={`/artisan/products/${selectedProduct.id}/pricing`}
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  color: '#b45309',
                  textDecoration: 'none',
                  backgroundColor: '#ffffff',
                  border: '1px solid #fde68a',
                  padding: '0.35rem 0.65rem',
                  borderRadius: '6px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                }}
              >
                <TrendingUp size={13} /> {t('priceAnalysisNav')}
              </Link>
              <button
                type="button"
                onClick={() => setSelectedProductId('')}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#92400e',
                  cursor: 'pointer',
                  padding: '0.35rem',
                }}
                title="Clear product filter"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        )}

        {/* Notifications */}
        {error && (
          <div
            style={{
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#991b1b',
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              marginBottom: '1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.875rem',
            }}
          >
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div
            style={{
              backgroundColor: '#ecfdf5',
              border: '1px solid #a7f3d0',
              color: '#065f46',
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              marginBottom: '1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.875rem',
            }}
          >
            <CheckCircle2 size={18} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* 4 KPI Summary Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1rem',
            marginBottom: '1.5rem',
          }}
        >
          {/* Card 1: Total Opportunities */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              padding: '1.1rem',
              borderLeft: '4px solid #b45309',
            }}
          >
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
              {t('totalOpportunities')}
            </span>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b', margin: '0.35rem 0 0.15rem' }}>
              {summary.total_opportunities}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#059669', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <ShieldCheck size={13} /> Verified market sources
            </div>
          </div>

          {/* Card 2: Regional Melas & Exhibitions */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              padding: '1.1rem',
              borderLeft: '4px solid #0284c7',
            }}
          >
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
              {t('regionalOpportunities')}
            </span>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b', margin: '0.35rem 0 0.15rem' }}>
              {summary.regional_opportunities}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
              Direct physical stall expos & haats
            </div>
          </div>

          {/* Card 3: Online & Cooperative Channels */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              padding: '1.1rem',
              borderLeft: '4px solid #8b5cf6',
            }}
          >
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
              {t('onlineOpportunities')}
            </span>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b', margin: '0.35rem 0 0.15rem' }}>
              {summary.online_opportunities}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
              ONDC, TRIFED & cooperative portals
            </div>
          </div>

          {/* Card 4: Saved / Tracked Opportunities */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              padding: '1.1rem',
              borderLeft: '4px solid #10b981',
            }}
          >
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
              {t('savedOpportunitiesCount')}
            </span>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b', margin: '0.35rem 0 0.15rem' }}>
              {summary.saved_count}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
              Saved for active application tracking
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            borderBottom: '2px solid #e2e8f0',
            marginBottom: '1.5rem',
            overflowX: 'auto',
          }}
        >
          {[
            { id: 'markets', label: t('recommendedMarketsTab'), icon: Compass, count: displayedOpportunities.length },
            { id: 'segments', label: t('customerSegmentsTab'), icon: Users, count: customerSegments.length },
            { id: 'insights', label: t('marketInsightsTab'), icon: TrendingUp },
            { id: 'ai', label: t('aiRecommendationsTab'), icon: Sparkles },
            { id: 'saved', label: t('savedOpportunitiesTab'), icon: BookmarkCheck, count: summary.saved_count },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.65rem 1rem',
                  border: 'none',
                  borderBottom: isActive ? '3px solid #b45309' : '3px solid transparent',
                  backgroundColor: 'transparent',
                  color: isActive ? '#b45309' : '#64748b',
                  fontWeight: isActive ? 700 : 500,
                  fontSize: '0.875rem',
                  cursor: 'pointer',
                  marginBottom: '-2px',
                  whiteSpace: 'nowrap',
                }}
              >
                <Icon size={16} />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    style={{
                      padding: '0.1rem 0.45rem',
                      borderRadius: '9999px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      backgroundColor: isActive ? '#fffbeb' : '#f1f5f9',
                      color: isActive ? '#b45309' : '#64748b',
                      border: `1px solid ${isActive ? '#fde68a' : '#e2e8f0'}`,
                    }}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Loading Indicator */}
        {loading && (
          <div style={{ textAlign: 'center', padding: '4rem 1rem' }}>
            <Loader2 size={36} color="#b45309" className="animate-spin" style={{ margin: '0 auto 1rem' }} />
            <p style={{ color: '#64748b', fontSize: '0.95rem' }}>{t('loading')}</p>
          </div>
        )}

        {!loading && (
          <>
            {/* ------------------------------------------------------------- */}
            {/* TAB 1: RECOMMENDED MARKETS & DIRECTORY                        */}
            {/* ------------------------------------------------------------- */}
            {(activeTab === 'markets' || activeTab === 'saved') && (
              <div>
                {/* Optional Filters when in 'markets' tab without product selected */}
                {!selectedProductId && activeTab === 'markets' && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.75rem',
                      flexWrap: 'wrap',
                      marginBottom: '1rem',
                      padding: '0.75rem 1rem',
                      backgroundColor: '#ffffff',
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <Filter size={15} color="#64748b" />
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      style={{
                        padding: '0.35rem 0.65rem',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.8rem',
                        color: '#334155',
                      }}
                    >
                      <option value="all">{t('filterAllCategories')}</option>
                      <option value="Handloom & Textiles">Handloom & Textiles</option>
                      <option value="Pottery & Ceramics">Pottery & Ceramics</option>
                      <option value="Woodcraft & Carving">Woodcraft & Carving</option>
                      <option value="Metal Craft">Metal Craft</option>
                      <option value="Jewelry & Beadwork">Jewelry & Beadwork</option>
                    </select>

                    <select
                      value={typeFilter}
                      onChange={(e) => setTypeFilter(e.target.value)}
                      style={{
                        padding: '0.35rem 0.65rem',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.8rem',
                        color: '#334155',
                      }}
                    >
                      <option value="all">{t('filterAllTypes')}</option>
                      <option value="exhibition_fair">{t('filterExhibitions')}</option>
                      <option value="state_emporium">{t('filterStateEmporiums')}</option>
                      <option value="tourist_market">{t('filterTouristMarkets')}</option>
                      <option value="online_marketplace">{t('filterOnlineCoops')}</option>
                    </select>
                  </div>
                )}

                {displayedOpportunities.length === 0 ? (
                  <div
                    style={{
                      textAlign: 'center',
                      padding: '3rem 1rem',
                      backgroundColor: '#ffffff',
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      color: '#64748b',
                    }}
                  >
                    <Compass size={36} color="#94a3b8" style={{ margin: '0 auto 0.75rem' }} />
                    <p style={{ margin: 0, fontSize: '0.9rem' }}>
                      {activeTab === 'saved' ? t('noSavedOpportunities') : t('noOpportunitiesFound')}
                    </p>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1.25rem' }}>
                    {displayedOpportunities.map((opp) => {
                      const badge = getChannelBadge(opp.opportunity_type);
                      return (
                        <div
                          key={opp.id}
                          style={{
                            backgroundColor: '#ffffff',
                            borderRadius: '12px',
                            border: '1px solid #e2e8f0',
                            padding: '1.25rem',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                            position: 'relative',
                          }}
                        >
                          <div>
                            {/* Card Top: Type Badge & Verified Icon */}
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                              <span
                                style={{
                                  padding: '0.2rem 0.55rem',
                                  borderRadius: '9999px',
                                  fontSize: '0.72rem',
                                  fontWeight: 600,
                                  backgroundColor: badge.bg,
                                  color: badge.text,
                                  border: `1px solid ${badge.border}`,
                                }}
                              >
                                {badge.label}
                              </span>

                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.2rem',
                                    fontSize: '0.72rem',
                                    fontWeight: 600,
                                    color: '#065f46',
                                    backgroundColor: '#ecfdf5',
                                    padding: '0.15rem 0.45rem',
                                    borderRadius: '6px',
                                  }}
                                  title={opp.evidence_notes || 'Verified craft channel'}
                                >
                                  <ShieldCheck size={12} /> Verified
                                </span>

                                <button
                                  type="button"
                                  onClick={() => handleToggleSave(opp)}
                                  disabled={savingId === opp.id}
                                  style={{
                                    border: 'none',
                                    background: 'transparent',
                                    cursor: 'pointer',
                                    color: opp.is_saved ? '#b45309' : '#94a3b8',
                                    padding: '0.25rem',
                                  }}
                                  title={opp.is_saved ? t('unsaveBtn') : t('saveOpportunityBtn')}
                                >
                                  {opp.is_saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
                                </button>
                              </div>
                            </div>

                            {/* Title & Location */}
                            <h3 style={{ margin: '0 0 0.4rem', fontSize: '1.05rem', color: '#1e293b', fontWeight: 700 }}>
                              {opp.title}
                            </h3>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#64748b', fontSize: '0.8rem', marginBottom: '0.75rem' }}>
                              <MapPin size={14} color="#b45309" />
                              <span>{opp.location}</span>
                            </div>

                            <p style={{ margin: '0 0 0.85rem', color: '#475569', fontSize: '0.84rem', lineHeight: 1.5 }}>
                              {opp.description}
                            </p>

                            {/* Seasonal Timing */}
                            {opp.seasonal_timing && (
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.4rem',
                                  backgroundColor: '#f8fafc',
                                  padding: '0.45rem 0.65rem',
                                  borderRadius: '6px',
                                  fontSize: '0.75rem',
                                  color: '#334155',
                                  marginBottom: '0.85rem',
                                }}
                              >
                                <Calendar size={13} color="#0284c7" />
                                <span>
                                  <strong>{t('seasonalTimingLabel')}:</strong> {opp.seasonal_timing}
                                </span>
                              </div>
                            )}

                            {/* Status Tag when saved */}
                            {opp.is_saved && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                                <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Stage:</span>
                                {['saved', 'explored', 'applied'].map((st) => (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() => handleUpdateStatus(opp.id, st)}
                                    style={{
                                      padding: '0.15rem 0.45rem',
                                      borderRadius: '4px',
                                      border: '1px solid',
                                      borderColor: opp.saved_status === st ? '#b45309' : '#cbd5e1',
                                      backgroundColor: opp.saved_status === st ? '#fffbeb' : '#ffffff',
                                      color: opp.saved_status === st ? '#b45309' : '#64748b',
                                      fontSize: '0.7rem',
                                      fontWeight: opp.saved_status === st ? 700 : 500,
                                      cursor: 'pointer',
                                    }}
                                  >
                                    {st.charAt(0).toUpperCase() + st.slice(1)}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Card Bottom: Action buttons */}
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              paddingTop: '0.75rem',
                              borderTop: '1px solid #f1f5f9',
                              marginTop: '0.5rem',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedOpp(opp)}
                              style={{
                                padding: '0.35rem 0.65rem',
                                borderRadius: '6px',
                                border: '1px solid #cbd5e1',
                                backgroundColor: '#ffffff',
                                color: '#334155',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              {t('viewDetailsBtn')}
                            </button>

                            {opp.source_url && (
                              <a
                                href={opp.source_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  fontSize: '0.78rem',
                                  color: '#0284c7',
                                  fontWeight: 600,
                                  textDecoration: 'none',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                }}
                              >
                                {t('openSourceUrl')} <ExternalLink size={12} />
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* TAB 2: CUSTOMER SEGMENTS                                      */}
            {/* ------------------------------------------------------------- */}
            {activeTab === 'segments' && (
              <div>
                <div
                  style={{
                    backgroundColor: '#fffbeb',
                    borderRadius: '8px',
                    border: '1px solid #fde68a',
                    padding: '0.75rem 1rem',
                    marginBottom: '1.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    fontSize: '0.8rem',
                    color: '#92400e',
                  }}
                >
                  <Info size={16} />
                  <span>{t('aiRecommendationNotice')}</span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
                  {customerSegments.map((seg, idx) => (
                    <div
                      key={idx}
                      style={{
                        backgroundColor: '#ffffff',
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        padding: '1.25rem',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem' }}>
                        <div
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '8px',
                            backgroundColor: '#eff6ff',
                            color: '#1d4ed8',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Users size={16} />
                        </div>
                        <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#1e293b', fontWeight: 700 }}>
                          {seg.segment_name}
                        </h3>
                      </div>

                      <p style={{ margin: '0 0 0.85rem', color: '#475569', fontSize: '0.85rem', lineHeight: 1.5 }}>
                        {seg.description}
                      </p>

                      <div style={{ marginBottom: '0.75rem' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#b45309', textTransform: 'uppercase' }}>
                          {t('whySuitableLabel')}:
                        </span>
                        <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem', color: '#334155', lineHeight: 1.45 }}>
                          {seg.interest_reason}
                        </p>
                      </div>

                      <div style={{ marginBottom: '0.75rem' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#0284c7', textTransform: 'uppercase' }}>
                          {t('purchasingChannelLabel')}:
                        </span>
                        <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem', color: '#334155' }}>
                          {seg.purchasing_channel}
                        </p>
                      </div>

                      {seg.price_tier_suitability && (
                        <div
                          style={{
                            backgroundColor: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            padding: '0.5rem 0.75rem',
                            borderRadius: '6px',
                            fontSize: '0.78rem',
                            color: '#475569',
                          }}
                        >
                          <strong>{t('priceTierLabel')}:</strong> {seg.price_tier_suitability}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* TAB 3: MARKET DEMAND & SEASONAL INSIGHTS                      */}
            {/* ------------------------------------------------------------- */}
            {activeTab === 'insights' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.25rem' }}>
                {/* Demand & Pricing Synergy Card */}
                <div
                  style={{
                    backgroundColor: '#ffffff',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    padding: '1.25rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem' }}>
                    <TrendingUp size={20} color="#b45309" />
                    <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#1e293b', fontWeight: 700 }}>
                      {t('demandIndicatorsTitle')}
                    </h3>
                  </div>

                  <p style={{ margin: '0 0 1rem', fontSize: '0.85rem', color: '#475569', lineHeight: 1.55 }}>
                    {insights?.demand_indicators?.overall_demand_trend || 'Strong sustained national demand for authentic handmade craft products.'}
                  </p>

                  <div
                    style={{
                      backgroundColor: '#f0fdf4',
                      border: '1px solid #bbf7d0',
                      padding: '0.75rem',
                      borderRadius: '8px',
                      marginBottom: '1rem',
                    }}
                  >
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#166534', textTransform: 'uppercase' }}>
                      {t('pricingLinkageBadge')} (Milestone 8 Integration):
                    </span>
                    <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: '#14532d', lineHeight: 1.45 }}>
                      {insights?.demand_indicators?.pricing_synergy || t('livingWageProtected')}
                    </p>
                  </div>

                  {insights?.confidence_level && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', color: '#64748b' }}>
                      <ShieldCheck size={14} color="#059669" />
                      <span>{insights?.confidence_reason}</span>
                    </div>
                  )}
                </div>

                {/* Seasonal Calendar Card */}
                <div
                  style={{
                    backgroundColor: '#ffffff',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    padding: '1.25rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem' }}>
                    <Calendar size={20} color="#0284c7" />
                    <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#1e293b', fontWeight: 700 }}>
                      {t('seasonalInsightsTitle')}
                    </h3>
                  </div>

                  <div style={{ marginBottom: '1rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#0284c7', textTransform: 'uppercase' }}>
                      Peak Window:
                    </span>
                    <p style={{ margin: '0.2rem 0 0', fontSize: '0.9rem', fontWeight: 600, color: '#1e293b' }}>
                      {insights?.seasonal_insights?.peak_season || 'October – February (Festive & Winter Melas)'}
                    </p>
                  </div>

                  {insights?.seasonal_insights?.secondary_season && (
                    <div style={{ marginBottom: '1rem' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
                        Secondary Surge:
                      </span>
                      <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem', color: '#475569' }}>
                        {insights?.seasonal_insights?.secondary_season}
                      </p>
                    </div>
                  )}

                  <div
                    style={{
                      backgroundColor: '#eff6ff',
                      border: '1px solid #bfdbfe',
                      padding: '0.75rem',
                      borderRadius: '8px',
                    }}
                  >
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#1d4ed8', textTransform: 'uppercase' }}>
                      Artisan Action Advice:
                    </span>
                    <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: '#1e3a8a' }}>
                      {insights?.seasonal_insights?.calendar_action || 'Complete catalog listings 4–6 weeks prior to major festive melas.'}
                    </p>
                  </div>
                </div>

                {/* Competition Differentiation Card */}
                <div
                  style={{
                    backgroundColor: '#ffffff',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    padding: '1.25rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem' }}>
                    <Layers size={20} color="#8b5cf6" />
                    <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#1e293b', fontWeight: 700 }}>
                      {t('competitionIndicatorsTitle')}
                    </h3>
                  </div>

                  <p style={{ margin: '0 0 1rem', fontSize: '0.85rem', color: '#475569', lineHeight: 1.55 }}>
                    {insights?.competition_indicators?.market_differentiation || 'Handmade crafts stand apart from industrial mass products through certified artisan provenance and natural materials.'}
                  </p>

                  <div
                    style={{
                      backgroundColor: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      padding: '0.75rem',
                      borderRadius: '8px',
                    }}
                  >
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#334155', textTransform: 'uppercase' }}>
                      Winning Craft Advantage:
                    </span>
                    <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: '#475569' }}>
                      {insights?.competition_indicators?.key_advantage || 'Direct maker provenance and zero middleman markup.'}
                    </p>
                  </div>
                </div>

                {/* Regional Synergies Card */}
                <div
                  style={{
                    backgroundColor: '#ffffff',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    padding: '1.25rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem' }}>
                    <MapPin size={20} color="#ea580c" />
                    <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#1e293b', fontWeight: 700 }}>
                      {t('regionalInsightsTitle')}
                    </h3>
                  </div>

                  <div style={{ marginBottom: '0.75rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
                      Your Registered State / Hub:
                    </span>
                    <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem', color: '#1e293b', fontWeight: 600 }}>
                      {insights?.regional_insights?.artisan_region || 'India'}
                    </p>
                  </div>

                  <div style={{ marginBottom: '0.75rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
                      Key Exhibition Circuit:
                    </span>
                    <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem', color: '#475569' }}>
                      {insights?.regional_insights?.primary_hub || 'Metro Craft Haats (Delhi, Hyderabad, Mumbai, Bengaluru)'}
                    </p>
                  </div>

                  <div
                    style={{
                      backgroundColor: '#fbf8f5',
                      border: '1px solid #fed7aa',
                      padding: '0.65rem',
                      borderRadius: '8px',
                    }}
                  >
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#9a3412', textTransform: 'uppercase' }}>
                      Digital Expansion:
                    </span>
                    <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: '#7c2d12' }}>
                      {insights?.regional_insights?.digital_opportunity || 'ONDC digital network enables selling across India from your home workshop.'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* TAB 4: AI STRATEGIC GUIDANCE                                  */}
            {/* ------------------------------------------------------------- */}
            {activeTab === 'ai' && (
              <div
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  padding: '1.5rem',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                    marginBottom: '1.25rem',
                    paddingBottom: '0.85rem',
                    borderBottom: '1px solid #f1f5f9',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '8px',
                        backgroundColor: '#fffbeb',
                        color: '#b45309',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Sparkles size={20} />
                    </div>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1.15rem', color: '#1e293b', fontWeight: 700 }}>
                        {t('aiRecommendationsTab')}
                      </h3>
                      <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        Personalized market linkage steps tailored to your craft portfolio
                      </span>
                    </div>
                  </div>

                  {/* Language Switcher & Refresh */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span style={{ fontSize: '0.78rem', color: '#64748b', marginRight: '0.25rem' }}>Language:</span>
                    {[
                      { code: 'te', label: 'తెలుగు' },
                      { code: 'hi', label: 'हिन्दी' },
                      { code: 'en', label: 'English' },
                    ].map((lang) => (
                      <button
                        key={lang.code}
                        type="button"
                        disabled={refreshing}
                        onClick={() => handleRefreshAnalysis(lang.code)}
                        style={{
                          padding: '0.3rem 0.65rem',
                          borderRadius: '6px',
                          border: '1px solid',
                          borderColor: aiLanguage === lang.code ? '#b45309' : '#cbd5e1',
                          backgroundColor: aiLanguage === lang.code ? '#fffbeb' : '#ffffff',
                          color: aiLanguage === lang.code ? '#b45309' : '#475569',
                          fontSize: '0.75rem',
                          fontWeight: aiLanguage === lang.code ? 700 : 500,
                          cursor: refreshing ? 'not-allowed' : 'pointer',
                        }}
                      >
                        {lang.label}
                      </button>
                    ))}

                    <button
                      type="button"
                      disabled={refreshing}
                      onClick={() => handleRefreshAnalysis(aiLanguage)}
                      style={{
                        marginLeft: '0.5rem',
                        padding: '0.35rem 0.75rem',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        backgroundColor: '#ffffff',
                        color: '#334155',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: refreshing ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                      }}
                      title={t('refreshInsightsBtn')}
                    >
                      <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
                      <span>{t('refreshInsightsBtn')}</span>
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    backgroundColor: '#fafaf9',
                    borderRadius: '8px',
                    padding: '1.25rem',
                    border: '1px solid #f5f5f4',
                  }}
                >
                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.92rem',
                      lineHeight: 1.75,
                      color: '#1e293b',
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {aiRecommendations ||
                      'Market recommendations generated dynamically. Select a product above or click "Refresh Market Analysis" to synthesize personalized suggestions.'}
                  </p>
                </div>
              </div>
            )}
          </>
        )}

        {/* Opportunity Details Modal */}
        {selectedOpp && (
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 100,
              padding: '1rem',
            }}
          >
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '16px',
                width: '100%',
                maxWidth: '560px',
                padding: '1.75rem',
                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
                maxHeight: '90vh',
                overflowY: 'auto',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '1rem' }}>
                <div>
                  <span
                    style={{
                      padding: '0.2rem 0.55rem',
                      borderRadius: '9999px',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      backgroundColor: '#eff6ff',
                      color: '#1d4ed8',
                      border: '1px solid #bfdbfe',
                    }}
                  >
                    {selectedOpp.opportunity_type.replace('_', ' ').toUpperCase()}
                  </span>
                  <h2 style={{ margin: '0.5rem 0 0.25rem', fontSize: '1.25rem', color: '#1e293b', fontWeight: 800 }}>
                    {selectedOpp.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOpp(null)}
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b' }}
                >
                  <X size={20} />
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#64748b', fontSize: '0.85rem', marginBottom: '1rem' }}>
                <MapPin size={15} color="#b45309" />
                <span>{selectedOpp.location}</span>
              </div>

              <p style={{ color: '#334155', fontSize: '0.88rem', lineHeight: 1.6, marginBottom: '1.25rem' }}>
                {selectedOpp.description}
              </p>

              <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '8px', marginBottom: '1.25rem', fontSize: '0.82rem' }}>
                <div style={{ marginBottom: '0.5rem' }}>
                  <strong>{t('organizerLabel')}:</strong> {selectedOpp.organizer_or_source}
                </div>
                {selectedOpp.seasonal_timing && (
                  <div style={{ marginBottom: '0.5rem' }}>
                    <strong>{t('seasonalTimingLabel')}:</strong> {selectedOpp.seasonal_timing}
                  </div>
                )}
                {selectedOpp.evidence_notes && (
                  <div>
                    <strong>{t('verifiedSourceLabel')}:</strong> {selectedOpp.evidence_notes}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => setSelectedOpp(null)}
                  style={{
                    padding: '0.5rem 1rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    color: '#475569',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                  }}
                >
                  {t('closeDetailsBtn')}
                </button>
                {selectedOpp.source_url && (
                  <a
                    href={selectedOpp.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      padding: '0.5rem 1rem',
                      borderRadius: '8px',
                      backgroundColor: '#b45309',
                      color: '#ffffff',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      textDecoration: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                    }}
                  >
                    <span>{t('openSourceUrl')}</span>
                    <ExternalLink size={14} />
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </ArtisanLayout>
  );
}
