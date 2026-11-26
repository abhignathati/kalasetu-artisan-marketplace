import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom';
import ArtisanLayout from '../../components/artisan/ArtisanLayout';
import ImageEnhancerModal from '../../components/artisan/ImageEnhancerModal';
import { useLanguage } from '../../context/LanguageContext';
import {
  getProductCatalog,
  generateProductCatalog,
  saveProductCatalog,
  publishProductCatalog,
  getAiConfigStatus,
  getProductImageUrl,
} from '../../services/api';
import {
  Sparkles,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Edit3,
  Save,
  Globe,
  Share2,
  Package,
  Layers,
  MapPin,
  Clock,
  ShieldCheck,
  TrendingUp,
  Tag,
  Mic,
  RefreshCw,
  Eye,
  Check,
  X,
  Sliders,
  DollarSign,
  Heart,
} from 'lucide-react';

export default function CatalogPreviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { t, language: appLang, getLocalizedCategory, getLocalizedStatus } = useLanguage();

  const [catalog, setCatalog] = useState(null);
  const [product, setProduct] = useState(null);
  const [hasCatalog, setHasCatalog] = useState(false);
  const [catalogLang, setCatalogLang] = useState(appLang || 'en');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [modalError, setModalError] = useState('');
  const [missingAiConfig, setMissingAiConfig] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');
  const [isEnhancerOpen, setIsEnhancerOpen] = useState(false);
  const autoTriggeredRef = useRef(false);

  // Edit Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editFormData, setEditFormData] = useState({
    title: '',
    description: '',
    story: '',
    craft_category: '',
    suggested_price: '',
    dimensions: '',
    materials: '',
    highlights: '',
    tags: '',
    market_price_insights: '',
  });

  const fetchCatalogData = useCallback(async (langToFetch) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await getProductCatalog(id, langToFetch);
      setCatalog(res.catalog || null);
      setProduct(res.product || null);
      setHasCatalog(Boolean(res.has_catalog));
      if (res.catalog?.language) {
        setCatalogLang(res.catalog.language);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load product catalog.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchCatalogData(catalogLang);
  }, [fetchCatalogData, catalogLang]);

  // Check if AI config is available
  useEffect(() => {
    async function checkAI() {
      try {
        const config = await getAiConfigStatus();
        if (!config.is_configured) {
          setMissingAiConfig(true);
        } else {
          setMissingAiConfig(false);
        }
      } catch (err) {
        // Non-blocking
      }
    }
    checkAI();
  }, []);

  const handleGenerate = async (targetLanguage = catalogLang) => {
    setGenerating(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await generateProductCatalog(id, targetLanguage);
      setCatalog(res.catalog);
      setProduct(res.product);
      setHasCatalog(true);
      setCatalogLang(targetLanguage);
      setSuccessMsg(t('catalogSavedDraftSuccess') || 'AI Catalog successfully generated!');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err.data?.error === 'MissingAIConfiguration') {
        setErrorMsg(
          err.data?.message ||
          'AI Vision service is not configured on the backend server. Please contact the platform administrator.'
        );
        setMissingAiConfig(true);
      } else {
        setErrorMsg(err.message || 'AI Catalog generation failed. Please try again.');
      }
    } finally {
      setGenerating(false);
    }
  };

  // If navigated with ?auto=true and product has image but no catalog yet, auto-trigger generation
  useEffect(() => {
    if (
      !loading &&
      searchParams.get('auto') === 'true' &&
      !autoTriggeredRef.current &&
      !hasCatalog &&
      product?.image_url &&
      !generating
    ) {
      autoTriggeredRef.current = true;
      handleGenerate(catalogLang);
    }
  }, [loading, searchParams, hasCatalog, product?.image_url, generating, catalogLang]);

  const handleSaveDraft = async () => {
    if (!catalog) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const res = await saveProductCatalog(id, {
        ...catalog,
        status: 'draft',
        language: catalogLang || catalog.language || 'en',
      });
      setCatalog(res.catalog);
      setProduct(res.product);
      setSuccessMsg(t('catalogSavedDraftSuccess') || 'Catalog saved as draft successfully!');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      const msg = err.data?.message || err.message || 'Failed to save catalog.';
      setErrorMsg(msg);
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    setErrorMsg('');
    try {
      const payload = catalog
        ? {
            ...catalog,
            language: catalogLang || catalog.language || 'en',
            status: 'listed',
          }
        : { language: catalogLang, status: 'listed' };
      const res = await publishProductCatalog(id, payload);
      setCatalog(res.catalog);
      setProduct(res.product);
      setSuccessMsg(t('catalogPublishedSuccess') || 'Product published successfully! It is now live in your catalog.');
      setTimeout(() => setSuccessMsg(''), 5000);
    } catch (err) {
      const msg = err.data?.message || err.message || 'Failed to publish product.';
      setErrorMsg(msg);
    } finally {
      setPublishing(false);
    }
  };

  const openEditModal = () => {
    if (!catalog) return;
    setModalError('');
    setEditFormData({
      title: catalog.title || '',
      description: catalog.description || '',
      story: catalog.story || '',
      craft_category: catalog.craft_category || '',
      suggested_price: catalog.suggested_price ? String(catalog.suggested_price) : '',
      dimensions: catalog.dimensions || '',
      materials: Array.isArray(catalog.materials) ? catalog.materials.join(', ') : '',
      highlights: Array.isArray(catalog.highlights) ? catalog.highlights.join('\n') : '',
      tags: Array.isArray(catalog.tags) ? catalog.tags.join(', ') : '',
      market_price_insights: catalog.market_price_insights || '',
    });
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    setModalError('');
    try {
      const payload = {
        title: editFormData.title.trim(),
        description: editFormData.description.trim(),
        story: editFormData.story.trim(),
        craft_category: editFormData.craft_category.trim(),
        suggested_price: editFormData.suggested_price !== '' ? Number(editFormData.suggested_price) : null,
        dimensions: editFormData.dimensions.trim(),
        materials: editFormData.materials
          ? editFormData.materials.split(',').map((m) => m.trim()).filter(Boolean)
          : [],
        highlights: editFormData.highlights
          ? editFormData.highlights.split('\n').map((h) => h.trim()).filter(Boolean)
          : [],
        tags: editFormData.tags
          ? editFormData.tags.split(',').map((t) => t.trim()).filter(Boolean)
          : [],
        market_price_insights: editFormData.market_price_insights.trim(),
        language: catalogLang || catalog?.language || 'en',
        status: catalog?.status || 'draft',
      };

      const res = await saveProductCatalog(id, payload);
      setCatalog(res.catalog);
      setProduct(res.product);
      setIsEditModalOpen(false);
      setSuccessMsg('Catalog updated successfully!');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      const msg = err.data?.message || err.message || 'Failed to update catalog.';
      setModalError(msg);
      setErrorMsg(msg);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <ArtisanLayout activeTab="products">
        <div style={{ padding: '4rem', textAlign: 'center', color: '#64748b' }}>
          <Loader2 size={36} style={{ animation: 'spin 1s linear infinite', color: '#b45309', margin: '0 auto 0.75rem' }} />
          <h3 style={{ margin: 0, fontSize: '1.1rem', color: '#1e293b' }}>{t('loading')}</h3>
        </div>
      </ArtisanLayout>
    );
  }

  const isListed = catalog?.status === 'listed' || catalog?.status === 'published' || product?.status === 'listed';

  return (
    <ArtisanLayout activeTab="products">
      {/* Top Breadcrumb & Actions Bar */}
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
          <Link
            to="/artisan/products"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              color: '#b45309',
              textDecoration: 'none',
              fontSize: '0.88rem',
              fontWeight: 600,
              marginBottom: '0.4rem',
            }}
          >
            <ArrowLeft size={16} /> {t('backToProducts')}
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <h1 style={{ fontSize: '1.75rem', color: '#1e293b', margin: 0, fontWeight: 800 }}>
              {t('catalogPreviewTitle')}
            </h1>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.74rem',
                fontWeight: 700,
                padding: '0.2rem 0.6rem',
                borderRadius: '9999px',
                backgroundColor: isListed ? '#dcfce7' : '#fef3c7',
                color: isListed ? '#15803d' : '#92400e',
                textTransform: 'uppercase',
              }}
            >
              {isListed ? (
                <>
                  <CheckCircle2 size={12} /> {t('listedStatus')}
                </>
              ) : (
                <>
                  <Clock size={12} /> {t('draftStatus')}
                </>
              )}
            </span>
          </div>
          <p style={{ color: '#64748b', fontSize: '0.88rem', margin: '0.25rem 0 0' }}>
            {t('catalogPreviewSubtitle')}
          </p>
        </div>

        {/* Language Switcher for Catalog */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#ffffff', padding: '0.35rem 0.6rem', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
          <Globe size={16} color="#b45309" />
          <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#475569' }}>
            {t('catalogLanguage')}:
          </span>
          {['te', 'hi', 'en'].map((code) => {
            const isSelected = catalogLang === code;
            const labels = { te: 'తెలుగు', hi: 'हिन्दी', en: 'English' };
            return (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setCatalogLang(code);
                }}
                disabled={generating}
                style={{
                  padding: '0.25rem 0.6rem',
                  borderRadius: '6px',
                  border: isSelected ? '1.5px solid #b45309' : '1px solid transparent',
                  backgroundColor: isSelected ? '#fffbeb' : 'transparent',
                  color: isSelected ? '#92400e' : '#64748b',
                  fontSize: '0.82rem',
                  fontWeight: isSelected ? 800 : 500,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                {labels[code]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Notifications */}
      {successMsg && (
        <div
          style={{
            backgroundColor: '#dcfce7',
            border: '1px solid #bbf7d0',
            color: '#15803d',
            padding: '0.85rem 1.25rem',
            borderRadius: '10px',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.9rem',
            fontWeight: 600,
          }}
        >
          <CheckCircle2 size={18} />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div
          style={{
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            padding: '0.85rem 1.25rem',
            borderRadius: '10px',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.5rem',
            fontSize: '0.9rem',
          }}
        >
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong style={{ display: 'block', marginBottom: '0.2rem' }}>Notice:</strong>
            <span>{errorMsg}</span>
          </div>
        </div>
      )}

      {/* Unconfigured AI Banner (if key missing) */}
      {missingAiConfig && (
        <div
          style={{
            backgroundColor: '#fffbeb',
            border: '1.5px dashed #f59e0b',
            borderRadius: '12px',
            padding: '1.25rem',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.85rem',
          }}
        >
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '8px',
              backgroundColor: '#fef3c7',
              color: '#b45309',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Sparkles size={22} />
          </div>
          <div style={{ flex: 1 }}>
            <strong style={{ fontSize: '0.95rem', color: '#78350f', display: 'block' }}>
              {t('missingAiKeyAlert')}
            </strong>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: '#92400e', lineHeight: 1.45 }}>
              {t('missingAiKeyHelp')}
            </p>
          </div>
        </div>
      )}

      {/* Hero Action Bar: Generate / Regenerate, Edit, Draft, Publish */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          border: '1px solid #e2e8f0',
          padding: '1rem 1.25rem',
          marginBottom: '1.75rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {/* Generate / Regenerate AI Catalog Button */}
          <button
            type="button"
            onClick={() => handleGenerate(catalogLang)}
            disabled={generating || saving || publishing}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.65rem 1.25rem',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: '#b45309',
              color: '#ffffff',
              fontSize: '0.92rem',
              fontWeight: 700,
              cursor: generating ? 'not-allowed' : 'pointer',
              boxShadow: '0 4px 6px -1px rgba(180, 83, 9, 0.25)',
              transition: 'all 0.15s ease',
            }}
          >
            {generating ? (
              <>
                <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
                <span>{t('generatingAiCatalog')}</span>
              </>
            ) : (
              <>
                <Sparkles size={16} />
                <span>{hasCatalog ? t('regenerateCatalog') : t('generateAiCatalog')}</span>
              </>
            )}
          </button>

          {/* Edit Catalog Button */}
          <button
            type="button"
            onClick={openEditModal}
            disabled={generating || !catalog}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.65rem 1.1rem',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#334155',
              fontSize: '0.88rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Edit3 size={15} /> {t('editCatalog')}
          </button>
        </div>

        {/* Right Actions: Save Draft & Publish */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={saving || generating || !catalog}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.65rem 1.15rem',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#f8fafc',
              color: '#334155',
              fontSize: '0.88rem',
              fontWeight: 600,
              cursor: saving ? 'not-allowed' : 'pointer',
            }}
          >
            {saving ? <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> : <Save size={15} />}
            <span>{t('saveAsDraft')}</span>
          </button>

          <button
            type="button"
            onClick={handlePublish}
            disabled={publishing || generating || !catalog}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.65rem 1.35rem',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: '#15803d',
              color: '#ffffff',
              fontSize: '0.92rem',
              fontWeight: 700,
              cursor: publishing ? 'not-allowed' : 'pointer',
              boxShadow: '0 4px 6px -1px rgba(21, 128, 61, 0.25)',
            }}
          >
            {publishing ? (
              <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
            ) : (
              <CheckCircle2 size={16} />
            )}
            <span>{t('publishProduct')}</span>
          </button>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* PROFESSIONAL E-COMMERCE CATALOG SHOWCASE VIEW                 */}
      {/* ------------------------------------------------------------- */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(300px, 460px) 1fr',
          gap: '2rem',
          backgroundColor: '#ffffff',
          borderRadius: '18px',
          border: '1px solid #e2e8f0',
          padding: '2rem',
          boxShadow: '0 4px 8px -2px rgba(0, 0, 0, 0.04)',
          marginBottom: '2rem',
        }}
        className="catalog-grid"
      >
        {/* ---------------- LEFT SECTION: PRODUCT PHOTOGRAPHY ----------- */}
        <div>
          <div
            style={{
              position: 'relative',
              borderRadius: '14px',
              overflow: 'hidden',
              border: '1px solid #e2e8f0',
              backgroundColor: '#fafaf9',
              minHeight: '380px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {catalog?.image_url || product?.image_url ? (
              <img
                src={getProductImageUrl(catalog?.image_url || product?.image_url)}
                alt={catalog?.title || product?.title || 'Handcrafted Artisan Product'}
                style={{
                  width: '100%',
                  height: 'auto',
                  maxHeight: '480px',
                  objectFit: 'cover',
                  display: 'block',
                }}
              />
            ) : (
              <div style={{ textAlign: 'center', color: '#94a3b8', padding: '2rem' }}>
                <Package size={56} style={{ margin: '0 auto 0.5rem', opacity: 0.5 }} />
                <span>No product photograph uploaded</span>
              </div>
            )}

            {/* Authentic Artisan Badge Overlay */}
            <div
              style={{
                position: 'absolute',
                top: '1rem',
                left: '1rem',
                backgroundColor: 'rgba(255, 255, 255, 0.95)',
                backdropFilter: 'blur(4px)',
                padding: '0.35rem 0.75rem',
                borderRadius: '9999px',
                fontSize: '0.78rem',
                fontWeight: 700,
                color: '#78350f',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                boxShadow: '0 2px 4px rgba(0, 0, 0, 0.08)',
              }}
            >
              <ShieldCheck size={14} color="#b45309" />
              <span>Certified Handcrafted</span>
            </div>

            {/* Enhanced Status Badge */}
            {product?.image_enhancement_status === 'enhanced_selected' && (
              <div
                style={{
                  position: 'absolute',
                  top: '1rem',
                  right: '1rem',
                  backgroundColor: '#fef3c7',
                  color: '#92400e',
                  border: '1px solid #fde68a',
                  padding: '0.35rem 0.75rem',
                  borderRadius: '9999px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  boxShadow: '0 2px 4px rgba(0, 0, 0, 0.08)',
                }}
              >
                <Sparkles size={13} /> {t('photoEnhancedBadge')}
              </div>
            )}

            {/* AI Enhance Photo Button */}
            {(catalog?.image_url || product?.image_url) && (
              <button
                type="button"
                onClick={() => setIsEnhancerOpen(true)}
                style={{
                  position: 'absolute',
                  bottom: '1rem',
                  right: '1rem',
                  backgroundColor: 'rgba(255, 255, 255, 0.95)',
                  color: '#b45309',
                  border: '1.5px solid #fde68a',
                  borderRadius: '8px',
                  padding: '0.45rem 0.85rem',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                  backdropFilter: 'blur(4px)',
                }}
              >
                <Sparkles size={14} /> {t('enhanceImageBtn')}
              </button>
            )}
          </div>

          {/* Original Voice Description Card Below Image */}
          {catalog?.original_voice_description && (
            <div
              style={{
                marginTop: '1.25rem',
                padding: '1rem 1.15rem',
                borderRadius: '12px',
                backgroundColor: '#fffbeb',
                border: '1px solid #fde68a',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.4rem' }}>
                <Mic size={15} color="#b45309" />
                <strong style={{ fontSize: '0.85rem', color: '#78350f' }}>
                  {t('originalVoicePreserved')}
                </strong>
                <span
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    padding: '0.1rem 0.4rem',
                    borderRadius: '4px',
                    backgroundColor: '#fef3c7',
                    color: '#92400e',
                    marginLeft: 'auto',
                    textTransform: 'uppercase',
                  }}
                >
                  {catalog.original_voice_language || 'VOICE'}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '0.84rem', color: '#92400e', lineHeight: 1.5, fontStyle: 'italic' }}>
                "{catalog.original_voice_description}"
              </p>
            </div>
          )}
        </div>

        {/* ---------------- RIGHT SECTION: PRODUCT SPECIFICATIONS & PRICING --- */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {/* Craft Category & Region Badges */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
            <span
              style={{
                fontSize: '0.78rem',
                fontWeight: 700,
                color: '#b45309',
                backgroundColor: '#fef3c7',
                padding: '0.25rem 0.7rem',
                borderRadius: '6px',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              {getLocalizedCategory(catalog?.craft_category || product?.category_name || 'Traditional Craft')}
            </span>

            {catalog?.artisan_location && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  fontSize: '0.78rem',
                  color: '#64748b',
                  backgroundColor: '#f1f5f9',
                  padding: '0.25rem 0.65rem',
                  borderRadius: '6px',
                  fontWeight: 500,
                }}
              >
                <MapPin size={13} /> {catalog.artisan_location}
              </span>
            )}
          </div>

          {/* Product Title */}
          <h2
            style={{
              fontSize: '1.75rem',
              color: '#1e293b',
              margin: '0 0 0.65rem 0',
              fontWeight: 800,
              lineHeight: 1.25,
            }}
          >
            {catalog?.title || product?.title || 'Handcrafted Artisan Product'}
          </h2>

          {/* Maker Lineage & Availability */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.25rem', fontSize: '0.86rem', color: '#475569' }}>
            <span style={{ fontWeight: 600, color: '#1e293b' }}>
              {t('artisanMaker', { name: catalog?.artisan_name || 'Indigenous Artisan' })}
            </span>
            <span>•</span>
            <span style={{ color: (product?.stock_quantity ?? 1) > 0 ? '#15803d' : '#dc2626', fontWeight: 600 }}>
              {t('productAvailability', { count: product?.stock_quantity ?? 1 })}
            </span>
          </div>

          {/* Price Showcase Card */}
          <div
            style={{
              backgroundColor: '#fafaf9',
              border: '1px solid #e7e5e4',
              borderRadius: '12px',
              padding: '1rem 1.25rem',
              marginBottom: '1.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <div>
              <span style={{ display: 'block', fontSize: '0.78rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', marginBottom: '0.2rem' }}>
                {t('suggestedFairPrice')}
              </span>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
                <strong style={{ fontSize: '2rem', color: '#b45309', fontWeight: 800 }}>
                  ₹{catalog?.suggested_price ? catalog.suggested_price.toLocaleString() : (product?.base_price ? product.base_price.toLocaleString() : '0')}
                </strong>
                {product?.base_price && product.base_price > 0 && catalog?.suggested_price !== product.base_price && (
                  <span style={{ fontSize: '0.84rem', color: '#64748b' }}>
                    (Artisan Base: ₹{product.base_price.toLocaleString()})
                  </span>
                )}
              </div>
            </div>

            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.75rem',
                fontWeight: 700,
                color: '#15803d',
                backgroundColor: '#dcfce7',
                padding: '0.3rem 0.75rem',
                borderRadius: '9999px',
              }}
            >
              <TrendingUp size={13} />
              <span>Fair Trade Verified</span>
            </span>
          </div>

          {/* Product Description */}
          <div style={{ marginBottom: '1.5rem' }}>
            <h4 style={{ fontSize: '0.95rem', color: '#1e293b', margin: '0 0 0.5rem 0', fontWeight: 700 }}>
              {t('productDescLabel')}
            </h4>
            <p
              style={{
                color: '#475569',
                fontSize: '0.92rem',
                lineHeight: 1.65,
                margin: 0,
                whiteSpace: 'pre-line',
              }}
            >
              {catalog?.description || product?.description || 'No detailed description available yet. Generate an AI catalog to describe this product.'}
            </p>
          </div>

          {/* Product Highlights */}
          {catalog?.highlights && catalog.highlights.length > 0 && (
            <div style={{ marginBottom: '1.5rem' }}>
              <h4 style={{ fontSize: '0.95rem', color: '#1e293b', margin: '0 0 0.5rem 0', fontWeight: 700 }}>
                {t('productHighlights')}
              </h4>
              <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {catalog.highlights.map((h, i) => (
                  <li
                    key={i}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.5rem',
                      fontSize: '0.88rem',
                      color: '#334155',
                      lineHeight: 1.45,
                    }}
                  >
                    <div
                      style={{
                        width: '18px',
                        height: '18px',
                        borderRadius: '50%',
                        backgroundColor: '#fef3c7',
                        color: '#b45309',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        marginTop: '2px',
                      }}
                    >
                      <Check size={12} />
                    </div>
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Materials & Dimensions Pills */}
          <div style={{ marginTop: 'auto', borderTop: '1px solid #f1f5f9', paddingTop: '1.25rem' }}>
            <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
              {catalog?.materials && catalog.materials.length > 0 && (
                <div>
                  <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block', fontWeight: 600, textTransform: 'uppercase', marginBottom: '0.25rem' }}>
                    {t('materialsLabel')}
                  </span>
                  <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                    {catalog.materials.map((m, i) => (
                      <span
                        key={i}
                        style={{
                          fontSize: '0.78rem',
                          backgroundColor: '#f1f5f9',
                          color: '#334155',
                          padding: '0.2rem 0.55rem',
                          borderRadius: '6px',
                          fontWeight: 500,
                        }}
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {catalog?.dimensions && (
                <div>
                  <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block', fontWeight: 600, textTransform: 'uppercase', marginBottom: '0.25rem' }}>
                    {t('dimensionsLabel')}
                  </span>
                  <span style={{ fontSize: '0.86rem', color: '#1e293b', fontWeight: 600 }}>
                    {catalog.dimensions}
                  </span>
                </div>
              )}
            </div>

            {/* Tags Cloud */}
            {catalog?.tags && catalog.tags.length > 0 && (
              <div style={{ marginTop: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                <Tag size={13} color="#94a3b8" />
                {catalog.tags.map((tag, i) => (
                  <span
                    key={i}
                    style={{
                      fontSize: '0.74rem',
                      color: '#64748b',
                      backgroundColor: '#fafaf9',
                      border: '1px solid #e2e8f0',
                      padding: '0.15rem 0.45rem',
                      borderRadius: '4px',
                    }}
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* BOTTOM SECTION: HERITAGE STORY & FAIR PRICING EVIDENCE        */}
      {/* ------------------------------------------------------------- */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '1.5rem',
          marginBottom: '2.5rem',
        }}
      >
        {/* Heritage & Maker Story Card */}
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '1.75rem',
            boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '1rem' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '8px',
                backgroundColor: '#fef3c7',
                color: '#b45309',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Heart size={20} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.1rem', color: '#1e293b', margin: 0, fontWeight: 700 }}>
                {t('productStory')}
              </h3>
              <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                Authentic cultural lineage & traditional technique
              </span>
            </div>
          </div>
          <p
            style={{
              color: '#475569',
              fontSize: '0.9rem',
              lineHeight: 1.65,
              margin: 0,
              whiteSpace: 'pre-line',
            }}
          >
            {catalog?.story || product?.story || 'No heritage story added yet. Generate an AI catalog to create a culturally grounded story.'}
          </p>
        </div>

        {/* AI Fair Pricing & Market Evidence Card */}
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '1.75rem',
            boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '8px',
                  backgroundColor: '#dcfce7',
                  color: '#15803d',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <TrendingUp size={20} />
              </div>
              <div>
                <h3 style={{ fontSize: '1.1rem', color: '#1e293b', margin: 0, fontWeight: 700 }}>
                  {t('marketPriceInsights')}
                </h3>
                <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                  Evidence-based fair livelihood recommendation
                </span>
              </div>
            </div>
            <Link
              to={`/artisan/products/${id}/pricing`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.8rem',
                fontWeight: 600,
                color: '#b45309',
                backgroundColor: '#fffbeb',
                border: '1px solid #fde68a',
                padding: '0.35rem 0.65rem',
                borderRadius: '6px',
                textDecoration: 'none',
              }}
            >
              <DollarSign size={14} /> {t('pricingAnalysisTitle')}
            </Link>
          </div>
          <p
            style={{
              color: '#475569',
              fontSize: '0.9rem',
              lineHeight: 1.65,
              margin: 0,
              whiteSpace: 'pre-line',
            }}
          >
            {catalog?.market_price_insights || product?.market_price_insights || 'Generate an AI catalog to receive real-time market pricing insights based on materials and handcrafting labor.'}
          </p>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* EDIT CATALOG MODAL                                            */}
      {/* ------------------------------------------------------------- */}
      {isEditModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(3px)',
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              maxWidth: '680px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '2rem',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: '1px solid #f1f5f9',
                paddingBottom: '1rem',
                marginBottom: '1.5rem',
              }}
            >
              <div>
                <h3 style={{ fontSize: '1.25rem', color: '#1e293b', margin: 0, fontWeight: 800 }}>
                  {t('editCatalog')}
                </h3>
                <span style={{ fontSize: '0.82rem', color: '#64748b' }}>
                  Fine-tune titles, pricing, highlights, and description in {catalogLang.toUpperCase()}.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '0.25rem',
                }}
              >
                <X size={20} />
              </button>
            </div>

            {modalError && (
              <div
                style={{
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#991b1b',
                  padding: '0.75rem 1rem',
                  borderRadius: '8px',
                  fontSize: '0.86rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  marginBottom: '1rem',
                }}
              >
                <AlertCircle size={16} />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleEditSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                  {t('productTitleLabel')}
                </label>
                <input
                  type="text"
                  value={editFormData.title}
                  onChange={(e) => setEditFormData({ ...editFormData, title: e.target.value })}
                  required
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '0.9rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                    {t('suggestedFairPrice')} (INR ₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editFormData.suggested_price}
                    onChange={(e) => setEditFormData({ ...editFormData, suggested_price: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      border: '1.5px solid #cbd5e1',
                      fontSize: '0.9rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                    {t('dimensionsLabel')}
                  </label>
                  <input
                    type="text"
                    value={editFormData.dimensions}
                    onChange={(e) => setEditFormData({ ...editFormData, dimensions: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      border: '1.5px solid #cbd5e1',
                      fontSize: '0.9rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                  {t('materialsLabel')} (comma-separated)
                </label>
                <input
                  type="text"
                  value={editFormData.materials}
                  onChange={(e) => setEditFormData({ ...editFormData, materials: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '0.9rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                  {t('productDescLabel')}
                </label>
                <textarea
                  rows={3}
                  value={editFormData.description}
                  onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '0.9rem',
                    boxSizing: 'border-box',
                    fontFamily: 'inherit',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                  {t('productHighlights')} (one per line)
                </label>
                <textarea
                  rows={3}
                  value={editFormData.highlights}
                  onChange={(e) => setEditFormData({ ...editFormData, highlights: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '0.9rem',
                    boxSizing: 'border-box',
                    fontFamily: 'inherit',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                  {t('productStory')}
                </label>
                <textarea
                  rows={2}
                  value={editFormData.story}
                  onChange={(e) => setEditFormData({ ...editFormData, story: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '0.9rem',
                    boxSizing: 'border-box',
                    fontFamily: 'inherit',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                  {t('marketPriceInsights')}
                </label>
                <textarea
                  rows={2}
                  value={editFormData.market_price_insights}
                  onChange={(e) => setEditFormData({ ...editFormData, market_price_insights: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '0.9rem',
                    boxSizing: 'border-box',
                    fontFamily: 'inherit',
                  }}
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '0.75rem',
                  borderTop: '1px solid #f1f5f9',
                  paddingTop: '1rem',
                  marginTop: '0.5rem',
                }}
              >
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  style={{
                    padding: '0.65rem 1.25rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    color: '#475569',
                    fontWeight: 600,
                    fontSize: '0.88rem',
                    cursor: 'pointer',
                  }}
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    padding: '0.65rem 1.5rem',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: '#b45309',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.9rem',
                    cursor: saving ? 'not-allowed' : 'pointer',
                  }}
                >
                  {saving ? t('saving') : t('save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Image Enhancer Modal */}
      <ImageEnhancerModal
        isOpen={isEnhancerOpen}
        onClose={() => setIsEnhancerOpen(false)}
        productId={id}
        initialImageUrl={catalog?.image_url || product?.image_url}
        onImageSelected={(newUrl) => {
          setProduct((prev) => (prev ? { ...prev, image_url: newUrl } : prev));
          setCatalog((prev) => (prev ? { ...prev, image_url: newUrl } : prev));
        }}
      />
    </ArtisanLayout>
  );
}
