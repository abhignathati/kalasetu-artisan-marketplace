import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import ArtisanLayout from '../../components/artisan/ArtisanLayout';
import { useLanguage } from '../../context/LanguageContext';
import {
  getProductPricing,
  updateProductPricingCosts,
  analyzeProductPricing,
  confirmFinalPrice,
  addMarketComparable,
  deleteMarketComparable,
  getProductImageUrl,
} from '../../services/api';
import {
  TrendingUp,
  ArrowLeft,
  DollarSign,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Plus,
  Trash2,
  Sparkles,
  Info,
  ExternalLink,
  Layers,
  Clock,
  Package,
  Check,
  Compass,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';

export default function ProductPricingPage() {
  const { id } = useParams();
  const { t, language: appLang, getLocalizedCategory } = useLanguage();

  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [savingCosts, setSavingCosts] = useState(false);
  const [confirmingPrice, setConfirmingPrice] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Core Data
  const [product, setProduct] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [comparables, setComparables] = useState([]);
  const [_marketStats, setMarketStats] = useState(null);
  const [_breakdown, setBreakdown] = useState(null);

  // Editable Cost Inputs
  const [costs, setCosts] = useState({
    material_cost: '',
    labor_hours: '',
    hourly_rate: 150,
    packaging_cost: '',
    other_cost: '',
    desired_margin_percent: 25,
  });

  // Confirmed Price
  const [confirmedPriceInput, setConfirmedPriceInput] = useState('');

  // AI Explanation Language
  const [explanationLang, setExplanationLang] = useState(appLang || 'en');

  // Add Benchmark Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [addingBenchmark, setAddingBenchmark] = useState(false);
  const [newBenchmark, setNewBenchmark] = useState({
    source_name: '',
    comparable_title: '',
    observed_price: '',
    region: '',
    source_url: '',
  });

  // Load Pricing Data
  const loadPricingData = useCallback(async (langToUse = explanationLang) => {
    try {
      setLoading(true);
      setError(null);
      const data = await getProductPricing(id, langToUse);
      if (data.status === 'success') {
        setProduct(data.product);
        setAnalysis(data.analysis);
        setComparables(data.comparables || []);
        setMarketStats(data.market_stats || {});
        setBreakdown(data.breakdown || {});

        if (data.analysis) {
          setCosts({
            material_cost: data.analysis.material_cost ?? '',
            labor_hours: data.analysis.labor_hours ?? '',
            hourly_rate: data.analysis.hourly_rate ?? 150,
            packaging_cost: data.analysis.packaging_cost ?? '',
            other_cost: data.analysis.other_cost ?? '',
            desired_margin_percent: data.analysis.desired_margin_percent ?? 25,
          });
          setConfirmedPriceInput(
            data.analysis.confirmed_price ||
            data.analysis.suggested_price ||
            data.product?.base_price ||
            ''
          );
          if (data.analysis.ai_explanation_language) {
            setExplanationLang(data.analysis.ai_explanation_language);
          }
        }
      }
    } catch (err) {
      console.error('Failed to load pricing analysis:', err);
      setError(err.message || 'Failed to load pricing analysis.');
    } finally {
      setLoading(false);
    }
  }, [id, explanationLang]);

  useEffect(() => {
    loadPricingData(appLang);
  }, [id, appLang]);

  // Recalculate with updated cost parameters
  const handleUpdateCosts = async (e) => {
    if (e) e.preventDefault();
    try {
      setSavingCosts(true);
      setError(null);
      setSuccessMsg(null);
      const data = await updateProductPricingCosts(id, costs, explanationLang);
      if (data.status === 'success') {
        setAnalysis(data.analysis);
        setComparables(data.comparables || []);
        setMarketStats(data.market_stats || {});
        setBreakdown(data.breakdown || {});
        setConfirmedPriceInput(data.analysis.suggested_price || '');
        setSuccessMsg(t('recalculatePricingBtn') + ' ' + t('success'));
        setTimeout(() => setSuccessMsg(null), 3500);
      }
    } catch (err) {
      console.error('Failed to update costs:', err);
      setError(err.message || 'Failed to update cost parameters.');
    } finally {
      setSavingCosts(false);
    }
  };

  // Re-analyze / regenerate explanation in specific language
  const handleRegenerateAnalysis = async (lang) => {
    try {
      setAnalyzing(true);
      setError(null);
      setExplanationLang(lang);
      const data = await analyzeProductPricing(id, costs, lang);
      if (data.status === 'success') {
        setAnalysis(data.analysis);
        setComparables(data.comparables || []);
        setMarketStats(data.market_stats || {});
        setBreakdown(data.breakdown || {});
      }
    } catch (err) {
      console.error('Failed to refresh pricing analysis:', err);
      setError(err.message || 'Failed to refresh analysis.');
    } finally {
      setAnalyzing(false);
    }
  };

  // Confirm Final Selling Price
  const handleConfirmPrice = async () => {
    const numPrice = parseFloat(confirmedPriceInput);
    if (!numPrice || numPrice <= 0) {
      setError('Please enter a valid positive price.');
      return;
    }
    try {
      setConfirmingPrice(true);
      setError(null);
      const data = await confirmFinalPrice(id, numPrice);
      if (data.status === 'success') {
        setAnalysis(data.analysis);
        setProduct(data.product);
        setSuccessMsg(t('confirmedPriceSuccess'));
        setTimeout(() => setSuccessMsg(null), 4500);
      }
    } catch (err) {
      console.error('Failed to confirm price:', err);
      setError(err.message || 'Failed to confirm price.');
    } finally {
      setConfirmingPrice(false);
    }
  };

  // Add Manual Comparable Benchmark
  const handleAddBenchmark = async (e) => {
    e.preventDefault();
    if (!newBenchmark.source_name || !newBenchmark.comparable_title || !newBenchmark.observed_price) {
      setError('Please fill in source name, title, and observed price.');
      return;
    }
    try {
      setAddingBenchmark(true);
      setError(null);
      await addMarketComparable(id, {
        ...newBenchmark,
        observed_price: parseFloat(newBenchmark.observed_price),
      });
      setShowAddModal(false);
      setNewBenchmark({
        source_name: '',
        comparable_title: '',
        observed_price: '',
        region: '',
        source_url: '',
      });
      await loadPricingData(explanationLang);
      setSuccessMsg(t('addBenchmarkBtn') + ' ' + t('success'));
      setTimeout(() => setSuccessMsg(null), 3500);
    } catch (err) {
      console.error('Failed to add benchmark:', err);
      setError(err.message || 'Failed to add market benchmark.');
    } finally {
      setAddingBenchmark(false);
    }
  };

  // Delete Benchmark
  const handleDeleteBenchmark = async (benchmarkId) => {
    if (!window.confirm('Are you sure you want to remove this benchmark?')) return;
    try {
      setError(null);
      await deleteMarketComparable(id, benchmarkId);
      await loadPricingData(explanationLang);
    } catch (err) {
      console.error('Failed to delete benchmark:', err);
      setError(err.message || 'Failed to delete benchmark.');
    }
  };

  // Chart Data Preparation
  const chartData = [
    {
      name: t('chartFairCost') || 'Fair Cost-Plus',
      price: analysis?.calculated_fair_price ? Math.round(Number(analysis.calculated_fair_price)) : 0,
      fill: '#0284c7', // Sky Blue
    },
    {
      name: t('chartMarketMin') || 'Market Min',
      price: analysis?.market_min_price ? Math.round(Number(analysis.market_min_price)) : 0,
      fill: '#94a3b8', // Slate Gray
    },
    {
      name: t('chartMarketAvg') || 'Market Avg',
      price: analysis?.market_avg_price ? Math.round(Number(analysis.market_avg_price)) : 0,
      fill: '#d97706', // Amber
    },
    {
      name: t('chartMarketMax') || 'Market Max',
      price: analysis?.market_max_price ? Math.round(Number(analysis.market_max_price)) : 0,
      fill: '#64748b', // Slate
    },
    {
      name: t('chartRecommended') || 'Recommended',
      price: analysis?.suggested_price ? Math.round(Number(analysis.suggested_price)) : 0,
      fill: '#b45309', // Terracotta
    },
  ].filter((d) => d.price > 0);

  // Confidence Badge Formatter
  const getConfidenceBadge = (level) => {
    switch (level) {
      case 'high':
        return {
          label: t('confidence_high'),
          bg: '#ecfdf5',
          border: '#a7f3d0',
          text: '#065f46',
        };
      case 'medium':
        return {
          label: t('confidence_medium'),
          bg: '#fffbeb',
          border: '#fde68a',
          text: '#92400e',
        };
      case 'low':
        return {
          label: t('confidence_low'),
          bg: '#fef2f2',
          border: '#fecaca',
          text: '#991b1b',
        };
      default:
        return {
          label: t('confidence_insufficient_data'),
          bg: '#f1f5f9',
          border: '#cbd5e1',
          text: '#475569',
        };
    }
  };

  const confidenceInfo = getConfidenceBadge(analysis?.confidence_level);

  if (loading) {
    return (
      <ArtisanLayout>
        <div style={{ textAlign: 'center', padding: '4rem 1rem' }}>
          <Loader2 size={36} color="#b45309" className="animate-spin" style={{ margin: '0 auto 1rem' }} />
          <p style={{ color: '#64748b', fontSize: '0.95rem' }}>{t('loading')}</p>
        </div>
      </ArtisanLayout>
    );
  }

  const activeImageUrl = getProductImageUrl(product?.enhanced_image_url || product?.image_url);

  return (
    <ArtisanLayout>
      <div style={{ maxWidth: '1100px', margin: '0 auto', paddingBottom: '3rem' }}>
        {/* Navigation Breadcrumb / Header */}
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Link
              to="/artisan/products"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.45rem 0.75rem',
                backgroundColor: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                color: '#475569',
                fontSize: '0.85rem',
                textDecoration: 'none',
                fontWeight: 500,
              }}
            >
              <ArrowLeft size={16} /> {t('backToProducts')}
            </Link>
            <h1 style={{ margin: 0, fontSize: '1.4rem', color: '#1e293b', fontWeight: 700 }}>
              {t('pricingAnalysisTitle')}
            </h1>
          </div>

          {/* Actions: View Catalog & Market Opportunities */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Link
              to={`/artisan/market-opportunities?product=${id}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.45rem 0.85rem',
                backgroundColor: '#f5f3ff',
                border: '1px solid #ddd6fe',
                borderRadius: '8px',
                color: '#6d28d9',
                fontSize: '0.85rem',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              <Compass size={16} /> {t('marketOpportunitiesNav')}
            </Link>
            <Link
              to={`/artisan/products/${id}/catalog`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.45rem 0.85rem',
                backgroundColor: '#fffbeb',
                border: '1px solid #fde68a',
                borderRadius: '8px',
                color: '#b45309',
                fontSize: '0.85rem',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              <Sparkles size={16} /> {t('viewCatalog')}
            </Link>
          </div>
        </div>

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

        {/* Product Snapshot Card */}
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            padding: '1rem 1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '1.25rem',
            marginBottom: '1.5rem',
            flexWrap: 'wrap',
          }}
        >
          {activeImageUrl ? (
            <img
              src={activeImageUrl}
              alt={product?.title}
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '8px',
                objectFit: 'cover',
                border: '1px solid #e2e8f0',
              }}
            />
          ) : (
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '8px',
                backgroundColor: '#f1f5f9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#94a3b8',
              }}
            >
              <Package size={28} />
            </div>
          )}

          <div style={{ flex: 1, minWidth: '200px' }}>
            <h2 style={{ margin: '0 0 0.25rem', fontSize: '1.15rem', color: '#0f172a', fontWeight: 700 }}>
              {product?.title}
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', fontSize: '0.82rem', color: '#64748b' }}>
              <span>
                <strong>{t('field_category')}:</strong> {getLocalizedCategory(product?.category?.name || product?.category_name || 'Handloom & Textiles')}
              </span>
              <span>•</span>
              <span>
                <strong>{t('activeSellingPrice') || 'Active Listing'}:</strong> ₹{product?.base_price ? Number(product.base_price).toLocaleString('en-IN') : '—'}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.35rem 0.75rem',
                borderRadius: '9999px',
                fontSize: '0.75rem',
                fontWeight: 600,
                backgroundColor: confidenceInfo.bg,
                border: `1px solid ${confidenceInfo.border}`,
                color: confidenceInfo.text,
              }}
            >
              <ShieldCheck size={14} />
              {confidenceInfo.label}
            </div>
          </div>
        </div>

        {/* 4 KPI Summary Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1rem',
            marginBottom: '1.5rem',
          }}
        >
          {/* Card 1: Recommended Fair Selling Price */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              border: '2px solid #b45309',
              padding: '1.1rem',
              boxShadow: '0 2px 4px rgba(180, 83, 9, 0.08)',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: '4px',
                backgroundColor: '#b45309',
              }}
            />
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#b45309', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {t('suggestedTargetLabel')}
            </span>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b', margin: '0.35rem 0 0.15rem' }}>
              ₹{analysis?.suggested_price ? Number(analysis.suggested_price).toLocaleString('en-IN') : '—'}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
              {t('suggestedRangeLabel')}: ₹{analysis?.suggested_min_price ? Number(analysis.suggested_min_price).toLocaleString('en-IN') : '—'} – ₹{analysis?.suggested_max_price ? Number(analysis.suggested_max_price).toLocaleString('en-IN') : '—'}
            </div>
          </div>

          {/* Card 2: Cost-Plus Living Wage Floor */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              padding: '1.1rem',
            }}
          >
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#0284c7', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {t('costPlusFairPriceLabel')}
            </span>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b', margin: '0.35rem 0 0.15rem' }}>
              ₹{analysis?.calculated_fair_price ? Number(analysis.calculated_fair_price).toLocaleString('en-IN') : '—'}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
              {t('totalProductionCostLabel')}: ₹{analysis?.total_production_cost ? Number(analysis.total_production_cost).toLocaleString('en-IN') : '—'}
            </div>
          </div>

          {/* Card 3: Market Benchmark Average */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              padding: '1.1rem',
            }}
          >
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#d97706', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {t('marketAvgLabel')}
            </span>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b', margin: '0.35rem 0 0.15rem' }}>
              ₹{analysis?.market_avg_price ? Number(analysis.market_avg_price).toLocaleString('en-IN') : '—'}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
              {analysis?.market_sample_count || 0} {t('marketSamplesCount')}
            </div>
          </div>

          {/* Card 4: Market Range (Min to Max) */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              padding: '1.1rem',
            }}
          >
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {t('marketComparisonHeader')}
            </span>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, color: '#1e293b', margin: '0.5rem 0 0.2rem' }}>
              ₹{analysis?.market_min_price ? Number(analysis.market_min_price).toLocaleString('en-IN') : '—'} – ₹{analysis?.market_max_price ? Number(analysis.market_max_price).toLocaleString('en-IN') : '—'}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
              {t('marketMinLabel')} vs {t('marketMaxLabel')}
            </div>
          </div>
        </div>

        {/* Main Content Grid: Cost Editor (Left) & Chart/Explanation (Right) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
            gap: '1.5rem',
            marginBottom: '1.75rem',
          }}
        >
          {/* LEFT: Transparent Cost Accounting Breakdown */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              padding: '1.25rem',
            }}
          >
            <div style={{ marginBottom: '1rem' }}>
              <h3 style={{ margin: '0 0 0.25rem', fontSize: '1.1rem', color: '#1e293b', fontWeight: 700 }}>
                {t('pricingCostTitle')}
              </h3>
              <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b' }}>
                {t('pricingCostSubtitle')}
              </p>
            </div>

            <form onSubmit={handleUpdateCosts}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem', marginBottom: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#334155', marginBottom: '0.25rem' }}>
                    {t('materialCostLabel')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={costs.material_cost}
                    onChange={(e) => setCosts({ ...costs, material_cost: e.target.value })}
                    placeholder="e.g. 1200"
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#334155', marginBottom: '0.25rem' }}>
                    {t('laborHoursLabel')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={costs.labor_hours}
                    onChange={(e) => setCosts({ ...costs, labor_hours: e.target.value })}
                    placeholder="e.g. 14"
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#334155', marginBottom: '0.25rem' }}>
                    {t('hourlyRateLabel')}
                  </label>
                  <input
                    type="number"
                    min="150"
                    step="10"
                    value={costs.hourly_rate}
                    onChange={(e) => setCosts({ ...costs, hourly_rate: e.target.value })}
                    placeholder="Min ₹150/hr"
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#334155', marginBottom: '0.25rem' }}>
                    {t('packagingCostLabel')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={costs.packaging_cost}
                    onChange={(e) => setCosts({ ...costs, packaging_cost: e.target.value })}
                    placeholder="e.g. 100"
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#334155', marginBottom: '0.25rem' }}>
                    {t('otherCostLabel')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={costs.other_cost}
                    onChange={(e) => setCosts({ ...costs, other_cost: e.target.value })}
                    placeholder="e.g. 50"
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#334155', marginBottom: '0.25rem' }}>
                    {t('marginLabel')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={costs.desired_margin_percent}
                    onChange={(e) => setCosts({ ...costs, desired_margin_percent: e.target.value })}
                    placeholder="25%"
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              {/* Living Wage Notice */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.4rem',
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  padding: '0.6rem 0.75rem',
                  borderRadius: '6px',
                  fontSize: '0.75rem',
                  color: '#64748b',
                  marginBottom: '1rem',
                }}
              >
                <Info size={14} color="#0284c7" style={{ marginTop: '2px', flexShrink: 0 }} />
                <span>{t('livingWageNotice')}</span>
              </div>

              {/* Recalculate Submit Button */}
              <button
                type="submit"
                disabled={savingCosts}
                style={{
                  width: '100%',
                  padding: '0.65rem 1rem',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#0284c7',
                  color: '#ffffff',
                  fontWeight: 600,
                  fontSize: '0.875rem',
                  cursor: savingCosts ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                }}
              >
                {savingCosts ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>{t('loading')}</span>
                  </>
                ) : (
                  <>
                    <RefreshCw size={16} />
                    <span>{t('recalculatePricingBtn')}</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* RIGHT: Visual Market Comparison Chart */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div style={{ marginBottom: '1rem' }}>
              <h3 style={{ margin: '0 0 0.25rem', fontSize: '1.1rem', color: '#1e293b', fontWeight: 700 }}>
                {t('marketComparisonHeader')}
              </h3>
              <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b' }}>
                {t('pricingSubtitle')}
              </p>
            </div>

            {/* Recharts Bar Chart */}
            <div style={{ flex: 1, minHeight: '260px' }}>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={chartData} margin={{ top: 20, right: 10, left: 10, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(val) => `₹${val}`} />
                  <Tooltip
                    formatter={(val) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Price']}
                    contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.8rem' }}
                  />
                  <Bar dataKey="price" radius={[4, 4, 0, 0]}>
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* AI Grounded Rationale Card */}
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            padding: '1.25rem',
            marginBottom: '1.75rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.75rem',
              marginBottom: '1rem',
              paddingBottom: '0.75rem',
              borderBottom: '1px solid #f1f5f9',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '6px',
                  backgroundColor: '#fffbeb',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#b45309',
                }}
              >
                <Sparkles size={18} />
              </div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#1e293b', fontWeight: 700 }}>
                {t('pricingAiExplanationTitle')}
              </h3>
            </div>

            {/* Language Switcher Buttons for Rationale */}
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
                  disabled={analyzing}
                  onClick={() => handleRegenerateAnalysis(lang.code)}
                  style={{
                    padding: '0.25rem 0.65rem',
                    borderRadius: '6px',
                    border: '1px solid',
                    borderColor: explanationLang === lang.code ? '#b45309' : '#cbd5e1',
                    backgroundColor: explanationLang === lang.code ? '#fffbeb' : '#ffffff',
                    color: explanationLang === lang.code ? '#b45309' : '#475569',
                    fontSize: '0.75rem',
                    fontWeight: explanationLang === lang.code ? 700 : 500,
                    cursor: analyzing ? 'not-allowed' : 'pointer',
                  }}
                >
                  {lang.label}
                </button>
              ))}

              <button
                type="button"
                disabled={analyzing}
                onClick={() => handleRegenerateAnalysis(explanationLang)}
                style={{
                  marginLeft: '0.5rem',
                  padding: '0.25rem 0.5rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  color: '#475569',
                  cursor: analyzing ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  fontSize: '0.75rem',
                }}
                title={t('refreshExplanationBtn')}
              >
                <RefreshCw size={13} className={analyzing ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>

          <p
            style={{
              margin: 0,
              fontSize: '0.92rem',
              lineHeight: 1.65,
              color: '#334155',
              whiteSpace: 'pre-line',
            }}
          >
            {analysis?.ai_explanation || 'No rationale generated yet. Click recalculate or refresh to synthesize fair wage analysis.'}
          </p>
        </div>

        {/* Confirm Final Selling Price Section */}
        <div
          style={{
            backgroundColor: '#fffbeb',
            borderRadius: '12px',
            border: '2px solid #fde68a',
            padding: '1.25rem',
            marginBottom: '1.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <DollarSign size={20} color="#b45309" />
            <h3 style={{ margin: 0, fontSize: '1.1rem', color: '#92400e', fontWeight: 700 }}>
              {t('confirmPriceSectionTitle')}
            </h3>
          </div>
          <p style={{ margin: '0 0 1rem', fontSize: '0.82rem', color: '#78350f' }}>
            {t('confirmPriceSectionDesc')}
          </p>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', width: '220px' }}>
              <span style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', fontWeight: 700, color: '#64748b' }}>
                ₹
              </span>
              <input
                type="number"
                min="1"
                step="1"
                value={confirmedPriceInput}
                onChange={(e) => setConfirmedPriceInput(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.55rem 0.75rem 0.55rem 1.75rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '1.05rem',
                  fontWeight: 700,
                  color: '#1e293b',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <button
              type="button"
              disabled={confirmingPrice}
              onClick={handleConfirmPrice}
              style={{
                padding: '0.6rem 1.25rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#b45309',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.875rem',
                cursor: confirmingPrice ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                boxShadow: '0 2px 4px rgba(180, 83, 9, 0.25)',
              }}
            >
              {confirmingPrice ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>{t('loading')}</span>
                </>
              ) : (
                <>
                  <Check size={16} />
                  <span>{t('confirmPriceBtn')}</span>
                </>
              )}
            </button>

            {analysis?.confirmed_price && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  fontSize: '0.8rem',
                  color: '#15803d',
                  fontWeight: 600,
                }}
              >
                <CheckCircle2 size={15} />
                {t('priceConfirmedBadge') || 'Confirmed'}: ₹{Number(analysis.confirmed_price).toLocaleString('en-IN')}
              </span>
            )}
          </div>
        </div>

        {/* Verified Market Benchmarks Table */}
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            padding: '1.25rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.75rem',
              marginBottom: '1rem',
            }}
          >
            <div>
              <h3 style={{ margin: '0 0 0.25rem', fontSize: '1.1rem', color: '#1e293b', fontWeight: 700 }}>
                {t('comparablesListTitle')}
              </h3>
              <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b' }}>
                {t('comparablesListSubtitle')}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              style={{
                padding: '0.45rem 0.85rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#334155',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
              }}
            >
              <Plus size={15} /> {t('addBenchmarkBtn')}
            </button>
          </div>

          {/* Table */}
          {comparables.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b', fontSize: '0.875rem' }}>
              {t('noBenchmarksFound')}
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.82rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#64748b' }}>
                    <th style={{ padding: '0.65rem 0.75rem', fontWeight: 600 }}>{t('benchmarkSourceName')}</th>
                    <th style={{ padding: '0.65rem 0.75rem', fontWeight: 600 }}>{t('benchmarkProductTitle')}</th>
                    <th style={{ padding: '0.65rem 0.75rem', fontWeight: 600 }}>{t('benchmarkRegion')}</th>
                    <th style={{ padding: '0.65rem 0.75rem', fontWeight: 600 }}>{t('status')}</th>
                    <th style={{ padding: '0.65rem 0.75rem', fontWeight: 600, textAlign: 'right' }}>{t('benchmarkPrice')}</th>
                    <th style={{ padding: '0.65rem 0.75rem', fontWeight: 600, textAlign: 'center' }}>{t('benchmarkActions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {comparables.map((comp) => (
                    <tr key={comp.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: 600, color: '#1e293b' }}>
                        {comp.source_name}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', color: '#334155' }}>
                        {comp.comparable_title}
                        {comp.source_url && (
                          <a
                            href={comp.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ marginLeft: '0.4rem', color: '#0284c7', display: 'inline-flex', verticalAlign: 'middle' }}
                          >
                            <ExternalLink size={12} />
                          </a>
                        )}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', color: '#64748b' }}>
                        {comp.region || '—'}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem' }}>
                        <span
                          style={{
                            padding: '0.2rem 0.5rem',
                            borderRadius: '9999px',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            backgroundColor: comp.is_verified ? '#ecfdf5' : '#fffbeb',
                            color: comp.is_verified ? '#065f46' : '#92400e',
                            border: `1px solid ${comp.is_verified ? '#a7f3d0' : '#fde68a'}`,
                          }}
                        >
                          {comp.is_verified ? t('badgeVerifiedSource') : t('badgeArtisanSource')}
                        </span>
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', fontWeight: 700, color: '#1e293b', textAlign: 'right' }}>
                        ₹{comp.observed_price ? Number(comp.observed_price).toLocaleString('en-IN') : '—'}
                      </td>
                      <td style={{ padding: '0.65rem 0.75rem', textAlign: 'center' }}>
                        {comp.is_artisan_entry ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteBenchmark(comp.id)}
                            style={{
                              border: 'none',
                              background: 'transparent',
                              color: '#dc2626',
                              cursor: 'pointer',
                              padding: '0.25rem',
                            }}
                            title={t('deleteBenchmarkBtn')}
                          >
                            <Trash2 size={15} />
                          </button>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '0.75rem' }}>—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Add Observed Market Benchmark Modal */}
        {showAddModal && (
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.55)',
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
                borderRadius: '12px',
                width: '100%',
                maxWidth: '480px',
                padding: '1.5rem',
                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
              }}
            >
              <h3 style={{ margin: '0 0 1rem', fontSize: '1.15rem', color: '#1e293b', fontWeight: 700 }}>
                {t('addBenchmarkBtn')}
              </h3>

              <form onSubmit={handleAddBenchmark}>
                <div style={{ marginBottom: '0.85rem' }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#334155', marginBottom: '0.25rem' }}>
                    {t('benchmarkSourceName')} *
                  </label>
                  <input
                    type="text"
                    required
                    value={newBenchmark.source_name}
                    onChange={(e) => setNewBenchmark({ ...newBenchmark, source_name: e.target.value })}
                    placeholder="e.g. Shilparamam Craft Fair, Local Co-operative"
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div style={{ marginBottom: '0.85rem' }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#334155', marginBottom: '0.25rem' }}>
                    {t('benchmarkProductTitle')} *
                  </label>
                  <input
                    type="text"
                    required
                    value={newBenchmark.comparable_title}
                    onChange={(e) => setNewBenchmark({ ...newBenchmark, comparable_title: e.target.value })}
                    placeholder="e.g. Pure Mulberry Handloom Pochampally Saree"
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem', marginBottom: '0.85rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#334155', marginBottom: '0.25rem' }}>
                      {t('benchmarkPrice')} *
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      step="1"
                      value={newBenchmark.observed_price}
                      onChange={(e) => setNewBenchmark({ ...newBenchmark, observed_price: e.target.value })}
                      placeholder="e.g. 5200"
                      style={{
                        width: '100%',
                        padding: '0.5rem 0.75rem',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.85rem',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#334155', marginBottom: '0.25rem' }}>
                      {t('benchmarkRegion')}
                    </label>
                    <input
                      type="text"
                      value={newBenchmark.region}
                      onChange={(e) => setNewBenchmark({ ...newBenchmark, region: e.target.value })}
                      placeholder="e.g. Telangana / Hyderabad"
                      style={{
                        width: '100%',
                        padding: '0.5rem 0.75rem',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.85rem',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                </div>

                <div style={{ marginBottom: '1.25rem' }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#334155', marginBottom: '0.25rem' }}>
                    {t('benchmarkUrl')}
                  </label>
                  <input
                    type="url"
                    value={newBenchmark.source_url}
                    onChange={(e) => setNewBenchmark({ ...newBenchmark, source_url: e.target.value })}
                    placeholder="https://..."
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    style={{
                      padding: '0.5rem 1rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      color: '#475569',
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                    }}
                  >
                    {t('cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={addingBenchmark}
                    style={{
                      padding: '0.5rem 1rem',
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: '#b45309',
                      color: '#ffffff',
                      fontWeight: 600,
                      fontSize: '0.85rem',
                      cursor: addingBenchmark ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                    }}
                  >
                    {addingBenchmark && <Loader2 size={14} className="animate-spin" />}
                    <span>{t('saveBenchmarkBtn')}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </ArtisanLayout>
  );
}
