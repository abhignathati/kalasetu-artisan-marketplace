import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import ArtisanLayout from '../../components/artisan/ArtisanLayout';
import FormInput from '../../components/common/FormInput';
import VoiceInputButton, { SUPPORTED_SPEECH_LANGUAGES } from '../../components/artisan/VoiceInputButton';
import ImageEnhancerModal from '../../components/artisan/ImageEnhancerModal';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../context/LanguageContext';
import {
  createArtisanProduct,
  updateArtisanProduct,
  getArtisanProduct,
  getCategories,
  uploadProductImage,
  getProductImageUrl,
  analyzeMarketPrice,
  analyzeProductPricing,
  getProductPricing,
} from '../../services/api';
import {
  Package,
  PlusCircle,
  Save,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Sparkles,
  Camera,
  UploadCloud,
  X,
  RefreshCw,
  Image as ImageIcon,
  Eye,
  ExternalLink,
  Mic,
  TrendingUp,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export default function AddProductPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const { user } = useAuth();
  const { t, getLocalizedCategory, language: currentAppLang } = useLanguage();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(isEditing);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [errors, setErrors] = useState({});

  // Image Upload State
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [fileError, setFileError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [generatingCatalog, setGeneratingCatalog] = useState(false);
  const [isEnhancerOpen, setIsEnhancerOpen] = useState(false);
  const [isEnhancedPhoto, setIsEnhancedPhoto] = useState(false);
  const [isViewProductModalOpen, setIsViewProductModalOpen] = useState(false);

  // Pricing Recommendation State
  const [analyzingPrice, setAnalyzingPrice] = useState(false);
  const [pricingRecommendation, setPricingRecommendation] = useState(null);
  const [pricingError, setPricingError] = useState('');
  const [priceAppliedSuccess, setPriceAppliedSuccess] = useState(false);
  const [showCostOptions, setShowCostOptions] = useState(false);
  const [showBenchmarks, setShowBenchmarks] = useState(false);
  const [customCostInputs, setCustomCostInputs] = useState({
    material_cost: '',
    labor_hours: '',
    hourly_rate: '',
  });

  const defaultLang = user?.preferred_language || currentAppLang || 'en';

  const [formData, setFormData] = useState({
    title: '',
    category_id: '',
    base_price: '',
    suggested_market_price: '',
    stock_quantity: 1,
    dimensions: '',
    materials: '',
    story: '',
    description: '',
    voice_description: '',
    description_language: defaultLang,
    image_url: '',
    status: 'draft',
  });

  useEffect(() => {
    async function initData() {
      try {
        const catRes = await getCategories();
        setCategories(catRes.categories || []);

        if (isEditing) {
          const prodRes = await getArtisanProduct(id);
          const p = prodRes.product;
          setFormData({
            title: p.title || '',
            category_id: p.category_id || '',
            base_price: p.base_price !== null ? p.base_price : '',
            suggested_market_price: p.suggested_market_price !== null ? p.suggested_market_price : '',
            stock_quantity: p.stock_quantity ?? 1,
            dimensions: p.dimensions || '',
            materials: Array.isArray(p.materials) ? p.materials.join(', ') : '',
            story: p.story || '',
            description: p.description || '',
            voice_description: p.voice_description || '',
            description_language: p.description_language || defaultLang,
            image_url: p.image_url || '',
            status: p.status || 'draft',
          });

          if (p.image_url) {
            setPreviewUrl(getProductImageUrl(p.image_url));
            setUploadSuccess(true);
          }

          // Fetch existing pricing analysis if already generated
          try {
            const pricingRes = await getProductPricing(id, defaultLang);
            if (pricingRes && pricingRes.status === 'success') {
              setPricingRecommendation(pricingRes);
            }
          } catch {
            // Non-blocking on initial load
          }
        }
      } catch (err) {
        setErrorMsg(err.message || t('valNetworkError'));
      } finally {
        setLoading(false);
      }
    }
    initData();
  }, [id, isEditing, defaultLang, t]);

  // Sync voice speaking dialect when user switches language in the main navbar
  useEffect(() => {
    if (currentAppLang) {
      setFormData((prev) => ({ ...prev, description_language: currentAppLang }));
    }
  }, [currentAppLang]);

  // -------------------------------------------------------------
  // Automatic Market Price Recommendation Handlers
  // -------------------------------------------------------------
  const handleAnalyzeMarketPrice = async () => {
    setPricingError('');
    setPriceAppliedSuccess(false);

    if (!formData.category_id) {
      setPricingError(t('categoryRequiredForPricing') || 'Please select a craft category before analyzing market price.');
      return;
    }

    setAnalyzingPrice(true);
    try {
      const selectedCat = categories.find((c) => String(c.id) === String(formData.category_id));
      const payload = {
        title: formData.title.trim(),
        category_id: Number(formData.category_id),
        category_name: selectedCat?.name || '',
        materials: formData.materials
          ? formData.materials.split(',').map((m) => m.trim()).filter(Boolean)
          : [],
        description: formData.description.trim() || formData.story.trim() || '',
        base_price: formData.base_price !== '' ? Number(formData.base_price) : null,
        language: currentAppLang || 'en',
      };

      if (
        customCostInputs.material_cost !== '' ||
        customCostInputs.labor_hours !== '' ||
        customCostInputs.hourly_rate !== ''
      ) {
        payload.cost_inputs = {};
        if (customCostInputs.material_cost !== '') {
          payload.cost_inputs.material_cost = Number(customCostInputs.material_cost);
        }
        if (customCostInputs.labor_hours !== '') {
          payload.cost_inputs.labor_hours = Number(customCostInputs.labor_hours);
        }
        if (customCostInputs.hourly_rate !== '') {
          payload.cost_inputs.hourly_rate = Number(customCostInputs.hourly_rate);
        }
      }

      let res;
      if (isEditing && id) {
        res = await analyzeProductPricing(id, payload.cost_inputs || {}, currentAppLang || 'en');
      } else {
        res = await analyzeMarketPrice(payload);
      }

      if (res && res.status === 'success') {
        setPricingRecommendation(res);
        // Set suggested_market_price in form state for submission, but DO NOT overwrite base_price
        if (res.analysis?.suggested_price) {
          setFormData((prev) => ({
            ...prev,
            suggested_market_price: res.analysis.suggested_price,
          }));
        }
      } else {
        setPricingError(res?.message || 'Failed to analyze market price.');
      }
    } catch (err) {
      setPricingError(err.message || 'Unable to connect to market pricing service.');
    } finally {
      setAnalyzingPrice(false);
    }
  };

  const handleApplyRecommendedPrice = () => {
    if (!pricingRecommendation?.analysis?.suggested_price) return;
    const recommended = pricingRecommendation.analysis.suggested_price;
    setFormData((prev) => ({
      ...prev,
      base_price: recommended,
      suggested_market_price: recommended,
    }));
    setPriceAppliedSuccess(true);
    setTimeout(() => setPriceAppliedSuccess(false), 3500);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    setErrorMsg('');
  };

  // -------------------------------------------------------------
  // Image Selection & Validation
  // -------------------------------------------------------------
  const validateAndSelectFile = (file) => {
    if (!file) return;

    setFileError('');
    setUploadSuccess(false);

    // 1. Extension check
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const isMimeValid = ALLOWED_MIME_TYPES.includes(file.type);
    const isExtValid = ALLOWED_EXTENSIONS.includes(ext);

    if (!isMimeValid && !isExtValid) {
      setFileError(t('valFileInvalidFormat'));
      return;
    }

    // 2. Size check (5 MB limit)
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFileError(t('valFileTooLarge'));
      return;
    }

    // Create instant local preview URL
    const objectUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(objectUrl);
    setUploadProgress(0);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    validateAndSelectFile(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    validateAndSelectFile(file);
  };

  const handleRemoveImage = () => {
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl('');
    setUploadProgress(0);
    setUploadSuccess(false);
    setFileError('');
    setFormData((prev) => ({ ...prev, image_url: '' }));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Immediate upload trigger if artisan wants to upload right away
  const handleDirectUpload = async () => {
    if (!selectedFile) return;

    setIsUploading(true);
    setFileError('');
    setUploadProgress(0);

    try {
      const data = new FormData();
      data.append('file', selectedFile);
      if (isEditing && id) {
        data.append('product_id', id);
      }
      if (formData.voice_description) {
        data.append('voice_description', formData.voice_description.trim());
      }
      if (formData.description_language) {
        data.append('description_language', formData.description_language);
      }

      const res = await uploadProductImage(data, (percent) => {
        setUploadProgress(percent);
      });

      setFormData((prev) => ({ ...prev, image_url: res.image_url }));
      setUploadSuccess(true);
      setSelectedFile(null); // Marked as uploaded
    } catch (err) {
      setFileError(err.message || t('productSaveFailed'));
    } finally {
      setIsUploading(false);
    }
  };

  const handleOpenEnhancer = async () => {
    if (selectedFile && !uploadSuccess) {
      setIsUploading(true);
      setFileError('');
      setUploadProgress(0);
      try {
        const data = new FormData();
        data.append('file', selectedFile);
        if (isEditing && id) {
          data.append('product_id', id);
        }
        const res = await uploadProductImage(data, (percent) => {
          setUploadProgress(percent);
        });
        setFormData((prev) => ({ ...prev, image_url: res.image_url }));
        setPreviewUrl(getProductImageUrl(res.image_url));
        setUploadSuccess(true);
        setIsEnhancerOpen(true);
      } catch (err) {
        setFileError(err.message || 'Failed to upload photo for enhancement.');
      } finally {
        setIsUploading(false);
      }
    } else {
      setIsEnhancerOpen(true);
    }
  };

  const handleEnhancerSelected = (newUrl, isEnhanced) => {
    setFormData((prev) => ({
      ...prev,
      image_url: newUrl,
    }));
    setPreviewUrl(getProductImageUrl(newUrl));
    setIsEnhancedPhoto(isEnhanced);
  };

  // -------------------------------------------------------------
  // Form Submission
  // -------------------------------------------------------------
  const validateForm = () => {
    const errs = {};
    if (!formData.title.trim()) {
      errs.title = t('valTitleRequired');
    }

    if (formData.base_price === '' || isNaN(formData.base_price) || Number(formData.base_price) < 0) {
      errs.base_price = t('valPricePositive');
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleGenerateCatalog = async () => {
    // 1. Must have an image selected or already uploaded
    if (!selectedFile && !previewUrl && !formData.image_url) {
      setErrorMsg(t('valImageRequired') || 'Please upload a product photograph first.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // 2. Validate essential fields
    if (!validateForm()) {
      window.scrollTo({ top: 300, behavior: 'smooth' });
      return;
    }

    setGeneratingCatalog(true);
    setErrorMsg('');

    try {
      let finalImageUrl = formData.image_url;

      // Upload image if newly selected
      if (selectedFile) {
        setIsUploading(true);
        setUploadProgress(0);

        const data = new FormData();
        data.append('file', selectedFile);
        if (isEditing && id) {
          data.append('product_id', id);
        }

        const uploadRes = await uploadProductImage(data, (percent) => {
          setUploadProgress(percent);
        });

        finalImageUrl = uploadRes.image_url;
        setUploadSuccess(true);
        setIsUploading(false);
      }

      const payload = {
        title: formData.title.trim(),
        category_id: formData.category_id ? Number(formData.category_id) : null,
        base_price: Number(formData.base_price),
        suggested_market_price:
          formData.suggested_market_price !== '' ? Number(formData.suggested_market_price) : null,
        stock_quantity: Number(formData.stock_quantity) || 1,
        dimensions: formData.dimensions.trim() || null,
        materials: formData.materials
          ? formData.materials.split(',').map((m) => m.trim()).filter(Boolean)
          : [],
        story: formData.story.trim() || null,
        description: formData.description.trim() || null,
        voice_description: formData.voice_description.trim() || null,
        description_language: formData.description_language || 'en',
        image_url: finalImageUrl || null,
        status: formData.status,
      };

      let targetId = id;
      if (isEditing && id) {
        await updateArtisanProduct(id, payload);
      } else {
        const res = await createArtisanProduct(payload);
        targetId = res?.product?.id;
      }

      if (targetId) {
        navigate(`/artisan/products/${targetId}/catalog?auto=true`);
      }
    } catch (err) {
      setErrorMsg(err.message || t('productSaveFailed'));
      setIsUploading(false);
      setGeneratingCatalog(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    setErrorMsg('');

    try {
      let finalImageUrl = formData.image_url;

      // If artisan selected a new photo that hasn't been uploaded yet, upload it first
      if (selectedFile) {
        setIsUploading(true);
        setUploadProgress(0);

        const data = new FormData();
        data.append('file', selectedFile);
        if (isEditing && id) {
          data.append('product_id', id);
        }

        const uploadRes = await uploadProductImage(data, (percent) => {
          setUploadProgress(percent);
        });

        finalImageUrl = uploadRes.image_url;
        setUploadSuccess(true);
        setIsUploading(false);
      }

      const payload = {
        title: formData.title.trim(),
        category_id: formData.category_id ? Number(formData.category_id) : null,
        base_price: Number(formData.base_price),
        suggested_market_price:
          formData.suggested_market_price !== '' ? Number(formData.suggested_market_price) : null,
        stock_quantity: Number(formData.stock_quantity) || 1,
        dimensions: formData.dimensions.trim() || null,
        materials: formData.materials
          ? formData.materials.split(',').map((m) => m.trim()).filter(Boolean)
          : [],
        story: formData.story.trim() || null,
        description: formData.description.trim() || null,
        voice_description: formData.voice_description.trim() || null,
        description_language: formData.description_language || 'en',
        image_url: finalImageUrl || null,
        status: formData.status,
      };

      if (isEditing) {
        await updateArtisanProduct(id, payload);
      } else {
        await createArtisanProduct(payload);
      }

      navigate('/artisan/products');
    } catch (err) {
      setErrorMsg(err.message || t('productSaveFailed'));
      setIsUploading(false);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <ArtisanLayout activeTab="products">
        <div style={{ padding: '4rem', textAlign: 'center', color: '#64748b' }}>
          <Loader2
            size={32}
            style={{ animation: 'spin 1s linear infinite', color: '#b45309', margin: '0 auto 0.5rem' }}
          />
          <span>{t('loading')}</span>
        </div>
      </ArtisanLayout>
    );
  }

  return (
    <ArtisanLayout activeTab="products">
      <div style={{ maxWidth: '840px', margin: '0 auto' }}>
        {/* Back Link & Header */}
        <div style={{ marginBottom: '1.5rem' }}>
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
              marginBottom: '0.5rem',
            }}
          >
            <ArrowLeft size={16} /> {t('backToProducts')}
          </Link>
          <h1 style={{ fontSize: '1.75rem', color: '#1e293b', margin: '0.2rem 0', fontWeight: 800 }}>
            {isEditing ? t('editProductTitle') : t('addProductTitle')}
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.88rem', margin: 0 }}>
            {t('addProductPageSubtitle')}
          </p>
        </div>

        {errorMsg && (
          <div
            style={{
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#991b1b',
              padding: '0.85rem 1.25rem',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              marginBottom: '1.5rem',
              fontSize: '0.9rem',
            }}
          >
            <AlertCircle size={18} />
            <span>{errorMsg}</span>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '2rem',
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.02)',
          }}
        >
          {/* ------------------------------------------------------------- */}
          {/* SECTION 1: PRODUCT PHOTOGRAPH UPLOAD                          */}
          {/* ------------------------------------------------------------- */}
          <div style={{ marginBottom: '2rem' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: '1px solid #f1f5f9',
                paddingBottom: '0.5rem',
                marginBottom: '1.25rem',
              }}
            >
              <div>
                <h3 style={{ fontSize: '1.1rem', color: '#1e293b', margin: 0, fontWeight: 700 }}>
                  {t('productPhotoSection')}
                </h3>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  {t('productPhotoSub')}
                </span>
              </div>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  padding: '0.2rem 0.6rem',
                  borderRadius: '9999px',
                  backgroundColor: '#fef3c7',
                  color: '#92400e',
                }}
              >
                {t('photoLimitBadge')}
              </span>
            </div>

            {/* Hidden native file input supporting mobile camera & gallery */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              capture="environment"
              style={{ display: 'none' }}
            />

            {/* Upload Area / Image Preview */}
            {!previewUrl ? (
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                style={{
                  border: isDragging ? '2px dashed #b45309' : '2px dashed #cbd5e1',
                  backgroundColor: isDragging ? '#fffbeb' : '#fafaf9',
                  borderRadius: '12px',
                  padding: '2.5rem 1.5rem',
                  textAlign: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                }}
              >
                <div
                  style={{
                    width: '56px',
                    height: '56px',
                    borderRadius: '50%',
                    backgroundColor: '#fef3c7',
                    color: '#b45309',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 1rem',
                  }}
                >
                  <Camera size={26} />
                </div>
                <h4 style={{ fontSize: '1rem', color: '#1e293b', margin: '0 0 0.4rem', fontWeight: 700 }}>
                  {t('dropzoneHeading')}
                </h4>
                <p style={{ color: '#64748b', fontSize: '0.85rem', maxWidth: '420px', margin: '0 auto 1rem' }}>
                  {t('dropzoneSub')}
                </p>
                <button
                  type="button"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.55rem 1.25rem',
                    borderRadius: '8px',
                    border: '1.5px solid #d97706',
                    backgroundColor: '#ffffff',
                    color: '#b45309',
                    fontSize: '0.88rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    pointerEvents: 'none',
                  }}
                >
                  <UploadCloud size={16} /> {t('chooseFileBtn')}
                </button>
              </div>
            ) : (
              /* Image Preview Card */
              <div
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '1.25rem',
                  backgroundColor: '#ffffff',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1rem',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    {/* Thumbnail preview */}
                    <div
                      onClick={() => setIsViewProductModalOpen(true)}
                      style={{
                        width: '100px',
                        height: '100px',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                        overflow: 'hidden',
                        backgroundColor: '#f8fafc',
                        flexShrink: 0,
                        cursor: 'pointer',
                        position: 'relative',
                      }}
                      title="Click to view product preview"
                    >
                      <img
                        src={previewUrl}
                        alt="Product preview"
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    </div>

                    <div>
                      <h4 style={{ fontSize: '0.95rem', color: '#1e293b', margin: '0 0 0.35rem', fontWeight: 700 }}>
                        {selectedFile ? selectedFile.name : t('photoAttached')}
                      </h4>
                      {selectedFile && (
                        <span style={{ fontSize: '0.78rem', color: '#64748b', display: 'block', marginBottom: '0.35rem' }}>
                          {t('photoSizeLabel', { size: (selectedFile.size / 1024).toFixed(1) })}
                        </span>
                      )}
                      {uploadSuccess ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            color: '#15803d',
                            backgroundColor: '#dcfce7',
                            padding: '0.2rem 0.6rem',
                            borderRadius: '9999px',
                          }}
                        >
                          <CheckCircle2 size={14} /> {t('readyToList')}
                        </span>
                      ) : (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            color: '#b45309',
                            backgroundColor: '#fef3c7',
                            padding: '0.2rem 0.6rem',
                            borderRadius: '9999px',
                          }}
                        >
                          {t('photoWillUploadOnSave')}
                        </span>
                      )}
                      {isEnhancedPhoto && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            color: '#b45309',
                            backgroundColor: '#fef3c7',
                            border: '1px solid #fde68a',
                            padding: '0.2rem 0.6rem',
                            borderRadius: '9999px',
                            marginTop: '0.3rem',
                          }}
                        >
                          <Sparkles size={12} /> {t('photoEnhancedBadge')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action buttons: View Product, Replace, Remove, AI Enhance */}
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={() => setIsViewProductModalOpen(true)}
                      disabled={isUploading}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        padding: '0.5rem 0.95rem',
                        borderRadius: '6px',
                        border: '1.5px solid #B85C38',
                        backgroundColor: '#FFF7ED',
                        color: '#B85C38',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        cursor: isUploading ? 'not-allowed' : 'pointer',
                        boxShadow: '0 1px 3px rgba(184, 92, 56, 0.12)',
                        transition: 'all 0.15s ease',
                      }}
                      title="View product details and preview"
                    >
                      <Eye size={14} /> {t('viewProductBtn') || 'View Product'}
                    </button>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        padding: '0.5rem 0.85rem',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        backgroundColor: '#ffffff',
                        color: '#334155',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        cursor: isUploading ? 'not-allowed' : 'pointer',
                      }}
                    >
                      <RefreshCw size={14} /> {t('replacePhotoBtn')}
                    </button>

                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      disabled={isUploading}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        padding: '0.5rem 0.85rem',
                        borderRadius: '6px',
                        border: '1px solid #fee2e2',
                        backgroundColor: '#fef2f2',
                        color: '#dc2626',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        cursor: isUploading ? 'not-allowed' : 'pointer',
                      }}
                    >
                      <X size={14} /> {t('removePhotoBtn')}
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenEnhancer}
                      disabled={isUploading}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        padding: '0.5rem 0.95rem',
                        borderRadius: '6px',
                        border: '1.5px solid #d97706',
                        backgroundColor: '#fffbeb',
                        color: '#b45309',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        cursor: isUploading ? 'not-allowed' : 'pointer',
                        boxShadow: '0 1px 2px rgba(180, 83, 9, 0.1)',
                      }}
                    >
                      <Sparkles size={14} /> {t('enhanceImageBtn')}
                    </button>

                    {selectedFile && !uploadSuccess && (
                      <button
                        type="button"
                        onClick={handleDirectUpload}
                        disabled={isUploading}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          padding: '0.5rem 1rem',
                          borderRadius: '6px',
                          border: 'none',
                          backgroundColor: '#b45309',
                          color: '#ffffff',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          cursor: isUploading ? 'not-allowed' : 'pointer',
                        }}
                      >
                        {isUploading ? (
                          <>
                            <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
                            <span>{t('uploading')}</span>
                          </>
                        ) : (
                          <>
                            <UploadCloud size={14} />
                            <span>{t('uploadNowBtn')}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Upload Progress Bar */}
                {isUploading && (
                  <div style={{ marginTop: '0.5rem' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.78rem',
                        color: '#64748b',
                        marginBottom: '0.35rem',
                      }}
                    >
                      <span>{t('uploadingPhotoProgress')}</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div
                      style={{
                        width: '100%',
                        height: '6px',
                        backgroundColor: '#f1f5f9',
                        borderRadius: '9999px',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          width: `${uploadProgress}%`,
                          backgroundColor: '#b45309',
                          transition: 'width 0.2s ease',
                          borderRadius: '9999px',
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {fileError && (
              <div
                style={{
                  marginTop: '0.75rem',
                  padding: '0.65rem 1rem',
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: '6px',
                  color: '#991b1b',
                  fontSize: '0.84rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                }}
              >
                <AlertCircle size={16} />
                <span>{fileError}</span>
              </div>
            )}
          </div>

          {/* ------------------------------------------------------------- */}
          {/* SECTION 2: MULTILINGUAL VOICE INPUT ASSISTANT                */}
          {/* ------------------------------------------------------------- */}
          <div
            style={{
              backgroundColor: '#FAF5EE',
              border: '1.5px solid #EADDCF',
              borderRadius: '12px',
              padding: '1rem 1.25rem',
              marginBottom: '1.75rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.85rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '8px',
                  backgroundColor: '#B85C38',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  boxShadow: '0 2px 4px rgba(184, 92, 56, 0.2)',
                }}
              >
                <Mic size={18} />
              </div>
              <div>
                <strong style={{ fontSize: '0.92rem', color: '#1B2A4A', display: 'block', fontWeight: 700 }}>
                  {t('voiceAssistantBannerTitle') || 'Multilingual Voice Input Enabled'}
                </strong>
                <span style={{ fontSize: '0.78rem', color: '#64748B' }}>
                  {t('voiceAssistantBannerDesc') || 'Tap the mic in Basic Information, Craft Specifications, or Story to speak in your dialect.'}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569' }}>{t('speakingLanguageLabel') || 'Speaking Language:'}</span>
              <div style={{ display: 'inline-flex', backgroundColor: '#FFFFFF', borderRadius: '8px', padding: '0.2rem', border: '1px solid #CBD5E1' }}>
                {SUPPORTED_SPEECH_LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, description_language: lang.code }))}
                    style={{
                      background: formData.description_language === lang.code ? '#B85C38' : 'transparent',
                      color: formData.description_language === lang.code ? '#FFFFFF' : '#475569',
                      border: 'none',
                      borderRadius: '6px',
                      padding: '0.3rem 0.75rem',
                      fontSize: '0.78rem',
                      fontWeight: formData.description_language === lang.code ? 700 : 500,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {lang.label} ({lang.name})
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ------------------------------------------------------------- */}
          {/* SECTION 3: BASIC INFORMATION                                  */}
          {/* ------------------------------------------------------------- */}
          <h3
            style={{
              fontSize: '1.05rem',
              color: '#1e293b',
              borderBottom: '1px solid #f1f5f9',
              paddingBottom: '0.5rem',
              marginBottom: '1.25rem',
            }}
          >
            {t('basicInfoSection')}
          </h3>

          <div style={{ marginBottom: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
              <label
                htmlFor="title"
                style={{
                  fontSize: '0.9rem',
                  fontWeight: 600,
                  color: '#334155',
                  margin: 0,
                }}
              >
                {t('productTitleLabel')} <span style={{ color: '#dc2626' }}>*</span>
              </label>

              <VoiceInputButton
                mode="inline"
                label={t('speakTitleBtn') || 'Speak Title'}
                language={formData.description_language}
                onLanguageChange={(lang) => setFormData((prev) => ({ ...prev, description_language: lang }))}
                value={formData.title}
                onChange={(val) => {
                  setFormData((prev) => ({ ...prev, title: val }));
                  if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
                }}
                disabled={submitting || isUploading}
              />
            </div>

            <input
              id="title"
              name="title"
              type="text"
              value={formData.title}
              onChange={handleChange}
              placeholder={t('productTitlePlaceholder')}
              required
              style={{
                width: '100%',
                padding: '0.75rem 0.85rem',
                fontSize: '0.95rem',
                borderRadius: '8px',
                border: `1.5px solid ${errors.title ? '#ef4444' : '#cbd5e1'}`,
                backgroundColor: '#ffffff',
                color: '#1e293b',
                outline: 'none',
                boxSizing: 'border-box',
                transition: 'border-color 0.2s',
              }}
              onFocus={(e) => {
                if (!errors.title) e.target.style.borderColor = '#B85C38';
              }}
              onBlur={(e) => {
                if (!errors.title) e.target.style.borderColor = '#cbd5e1';
              }}
            />
            {errors.title && (
              <div style={{ color: '#dc2626', fontSize: '0.8rem', marginTop: '0.35rem', fontWeight: 500 }}>
                {errors.title}
              </div>
            )}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '1rem',
              marginBottom: '1.25rem',
            }}
          >
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.9rem',
                  fontWeight: 600,
                  color: '#334155',
                  marginBottom: '0.4rem',
                }}
              >
                {t('categoryLabel')}
              </label>
              <select
                name="category_id"
                value={formData.category_id}
                onChange={handleChange}
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  fontSize: '0.92rem',
                  borderRadius: '8px',
                  border: '1.5px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                }}
              >
                <option value="">{t('selectCategory')}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {getLocalizedCategory(c.name)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.9rem',
                  fontWeight: 600,
                  color: '#334155',
                  marginBottom: '0.4rem',
                }}
              >
                {t('listingStatusLabel')}
              </label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  fontSize: '0.92rem',
                  borderRadius: '8px',
                  border: '1.5px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                }}
              >
                <option value="draft">{t('draftOptionLabel')}</option>
                <option value="listed">{t('listedOptionLabel')}</option>
              </select>
            </div>
          </div>

          {/* ------------------------------------------------------------- */}
          {/* SECTION 4: PRICING & INVENTORY                                */}
          {/* ------------------------------------------------------------- */}
          <h3
            style={{
              fontSize: '1.05rem',
              color: '#1e293b',
              borderBottom: '1px solid #f1f5f9',
              paddingBottom: '0.5rem',
              marginTop: '1.75rem',
              marginBottom: '1.25rem',
            }}
          >
            {t('pricingInventorySection')}
          </h3>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '1rem',
              marginBottom: '1rem',
            }}
          >
            <FormInput
              label={t('basePriceLabel')}
              name="base_price"
              type="number"
              step="0.01"
              value={formData.base_price}
              onChange={handleChange}
              placeholder={t('basePricePlaceholder')}
              error={errors.base_price}
              required
            />

            <FormInput
              label={t('stockQuantityLabel')}
              name="stock_quantity"
              type="number"
              value={formData.stock_quantity}
              onChange={handleChange}
              placeholder="1"
            />
          </div>

          {/* ------------------------------------------------------------- */}
          {/* AI MARKET PRICE RECOMMENDATION PANEL                           */}
          {/* ------------------------------------------------------------- */}
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '12px',
              padding: '1.25rem',
              marginBottom: '1.25rem',
              boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
                marginBottom: '0.75rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '8px',
                    background: '#fdf2f2',
                    color: '#832729',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <TrendingUp size={19} />
                </div>
                <div>
                  <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: '#1e293b' }}>
                    {t('aiMarketPriceTitle')}
                  </h4>
                  <p style={{ margin: '0.15rem 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                    {t('basedOnBenchmarkData')}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleAnalyzeMarketPrice}
                  disabled={analyzingPrice}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.55rem 1rem',
                    borderRadius: '8px',
                    background: '#832729',
                    color: '#ffffff',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    border: 'none',
                    cursor: analyzingPrice ? 'not-allowed' : 'pointer',
                    opacity: analyzingPrice ? 0.75 : 1,
                    transition: 'all 0.15s ease',
                  }}
                >
                  {analyzingPrice ? (
                    <>
                      <Loader2 size={16} className="spin-animation" />
                      <span>{t('analyzingMarketPrice')}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} />
                      <span>{t('analyzeMarketPriceBtn')}</span>
                    </>
                  )}
                </button>

                {pricingRecommendation?.analysis?.suggested_price && (
                  <button
                    type="button"
                    onClick={handleApplyRecommendedPrice}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.55rem 1rem',
                      borderRadius: '8px',
                      background: '#047857',
                      color: '#ffffff',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      border: 'none',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <CheckCircle2 size={16} />
                    <span>{t('useRecommendedPriceBtn')}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Price Applied Confirmation */}
            {priceAppliedSuccess && (
              <div
                style={{
                  padding: '0.65rem 0.85rem',
                  background: '#ecfdf5',
                  border: '1px solid #a7f3d0',
                  borderRadius: '8px',
                  color: '#065f46',
                  fontSize: '0.83rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  marginBottom: '0.75rem',
                }}
              >
                <CheckCircle2 size={17} />
                <span>{t('priceAppliedSuccess')}</span>
              </div>
            )}

            {/* Error Banner with Retry */}
            {pricingError && (
              <div
                style={{
                  padding: '0.65rem 0.85rem',
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: '8px',
                  color: '#b91c1c',
                  fontSize: '0.83rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  marginBottom: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <AlertCircle size={17} />
                  <span>{pricingError}</span>
                </div>
                <button
                  type="button"
                  onClick={handleAnalyzeMarketPrice}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#b91c1c',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    textDecoration: 'underline',
                  }}
                >
                  {t('retryAnalysisBtn')}
                </button>
              </div>
            )}

            {/* Recommendation Cards & Details */}
            {pricingRecommendation && (
              <div
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '1.1rem',
                  marginTop: '0.5rem',
                }}
              >
                {/* Insufficient Market Data Banner */}
                {pricingRecommendation.market_stats?.confidence_level === 'insufficient_data' ||
                !pricingRecommendation.market_stats?.sample_count ? (
                  <div
                    style={{
                      padding: '0.65rem 0.85rem',
                      background: '#fffbeb',
                      border: '1px solid #fde68a',
                      borderRadius: '8px',
                      color: '#92400e',
                      fontSize: '0.83rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      marginBottom: '0.85rem',
                    }}
                  >
                    <AlertCircle size={17} />
                    <span>{t('insufficientMarketData')}</span>
                  </div>
                ) : null}

                {/* Metrics Grid */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                    gap: '1rem',
                    marginBottom: '0.85rem',
                  }}
                >
                  {/* Estimated Market Range */}
                  <div
                    style={{
                      padding: '0.85rem',
                      background: '#f8fafc',
                      borderRadius: '8px',
                      border: '1px solid #f1f5f9',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '0.74rem',
                        color: '#64748b',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                      }}
                    >
                      {t('estimatedMarketRange')}
                    </div>
                    <div
                      style={{
                        fontSize: '1.2rem',
                        fontWeight: 700,
                        color: '#1e293b',
                        marginTop: '0.25rem',
                      }}
                    >
                      ₹{pricingRecommendation.analysis?.suggested_min_price?.toLocaleString('en-IN') || '—'} – ₹{pricingRecommendation.analysis?.suggested_max_price?.toLocaleString('en-IN') || '—'}
                    </div>
                  </div>

                  {/* Recommended Selling Price */}
                  <div
                    style={{
                      padding: '0.85rem',
                      background: '#ecfdf5',
                      borderRadius: '8px',
                      border: '1px solid #d1fae5',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '0.74rem',
                        color: '#047857',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                      }}
                    >
                      {t('recommendedSellingPrice')}
                    </div>
                    <div
                      style={{
                        fontSize: '1.3rem',
                        fontWeight: 800,
                        color: '#065f46',
                        marginTop: '0.25rem',
                      }}
                    >
                      ₹{pricingRecommendation.analysis?.suggested_price?.toLocaleString('en-IN') || '—'}
                    </div>
                  </div>

                  {/* Confidence / Sample Indicator */}
                  <div
                    style={{
                      padding: '0.85rem',
                      background: '#f8fafc',
                      borderRadius: '8px',
                      border: '1px solid #f1f5f9',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '0.74rem',
                        color: '#64748b',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                      }}
                    >
                      {t('sampleCountLabel')}
                    </div>
                    <div
                      style={{
                        fontSize: '0.9rem',
                        fontWeight: 600,
                        color: '#334155',
                        marginTop: '0.4rem',
                      }}
                    >
                      {pricingRecommendation.market_stats?.sample_count > 0 ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            color: '#059669',
                          }}
                        >
                          <span
                            style={{
                              width: '8px',
                              height: '8px',
                              borderRadius: '50%',
                              background: '#10b981',
                            }}
                          ></span>
                          {pricingRecommendation.market_stats.sample_count} samples (
                          {pricingRecommendation.market_stats.confidence_level === 'high'
                            ? t('confidenceHigh')
                            : t('confidenceMedium')}
                          )
                        </span>
                      ) : (
                        <span
                          style={{
                            color: '#d97706',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                          }}
                        >
                          <span
                            style={{
                              width: '8px',
                              height: '8px',
                              borderRadius: '50%',
                              background: '#f59e0b',
                            }}
                          ></span>
                          {t('confidenceInsufficient')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Grounded Pricing Explanation */}
                {pricingRecommendation.analysis?.ai_explanation && (
                  <div
                    style={{
                      marginTop: '0.85rem',
                      padding: '0.85rem 1rem',
                      background: '#fafafa',
                      borderLeft: '4px solid #832729',
                      borderRadius: '4px',
                      fontSize: '0.83rem',
                      color: '#334155',
                      lineHeight: 1.55,
                    }}
                  >
                    <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: '0.25rem' }}>
                      {t('pricingExplanationTitle')}
                    </div>
                    <div>{pricingRecommendation.analysis.ai_explanation}</div>
                  </div>
                )}

                {/* Collapsible Verified Benchmarks */}
                {pricingRecommendation.comparables && pricingRecommendation.comparables.length > 0 && (
                  <div style={{ marginTop: '0.85rem' }}>
                    <button
                      type="button"
                      onClick={() => setShowBenchmarks((prev) => !prev)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#475569',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      <span>
                        {t('comparableBenchmarksTitle')} ({pricingRecommendation.comparables.length})
                      </span>
                      {showBenchmarks ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </button>

                    {showBenchmarks && (
                      <div
                        style={{
                          marginTop: '0.5rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.45rem',
                        }}
                      >
                        {pricingRecommendation.comparables.map((c, idx) => (
                          <div
                            key={idx}
                            style={{
                              padding: '0.5rem 0.8rem',
                              background: '#f1f5f9',
                              borderRadius: '6px',
                              fontSize: '0.8rem',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: '0.5rem',
                            }}
                          >
                            <div>
                              <span style={{ fontWeight: 600, color: '#1e293b' }}>
                                {c.comparable_title}
                              </span>
                              <span style={{ color: '#64748b', marginLeft: '0.45rem' }}>
                                ({c.source_name}
                                {c.region ? ` • ${c.region}` : ''})
                              </span>
                            </div>
                            <div style={{ fontWeight: 700, color: '#047857', whiteSpace: 'nowrap' }}>
                              ₹{c.observed_price?.toLocaleString('en-IN')}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Optional Custom Cost Inputs Toggle */}
            <div style={{ marginTop: '0.85rem' }}>
              <button
                type="button"
                onClick={() => setShowCostOptions((prev) => !prev)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#64748b',
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: 0,
                }}
              >
                <span>{t('customCostOptionsToggle')}</span>
                {showCostOptions ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>

              {showCostOptions && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                    gap: '0.75rem',
                    marginTop: '0.6rem',
                    padding: '0.85rem',
                    background: '#ffffff',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  <div>
                    <label style={{ fontSize: '0.77rem', color: '#475569', fontWeight: 600 }}>
                      {t('materialCostLabel')}
                    </label>
                    <input
                      type="number"
                      value={customCostInputs.material_cost}
                      onChange={(e) =>
                        setCustomCostInputs((prev) => ({ ...prev, material_cost: e.target.value }))
                      }
                      placeholder="e.g. 500"
                      style={{
                        width: '100%',
                        padding: '0.45rem 0.55rem',
                        fontSize: '0.83rem',
                        border: '1px solid #cbd5e1',
                        borderRadius: '6px',
                        marginTop: '0.2rem',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.77rem', color: '#475569', fontWeight: 600 }}>
                      {t('laborHoursLabel')}
                    </label>
                    <input
                      type="number"
                      value={customCostInputs.labor_hours}
                      onChange={(e) =>
                        setCustomCostInputs((prev) => ({ ...prev, labor_hours: e.target.value }))
                      }
                      placeholder="e.g. 8"
                      style={{
                        width: '100%',
                        padding: '0.45rem 0.55rem',
                        fontSize: '0.83rem',
                        border: '1px solid #cbd5e1',
                        borderRadius: '6px',
                        marginTop: '0.2rem',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.77rem', color: '#475569', fontWeight: 600 }}>
                      {t('hourlyWageLabel')}
                    </label>
                    <input
                      type="number"
                      value={customCostInputs.hourly_rate}
                      onChange={(e) =>
                        setCustomCostInputs((prev) => ({ ...prev, hourly_rate: e.target.value }))
                      }
                      placeholder="100"
                      style={{
                        width: '100%',
                        padding: '0.45rem 0.55rem',
                        fontSize: '0.83rem',
                        border: '1px solid #cbd5e1',
                        borderRadius: '6px',
                        marginTop: '0.2rem',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ------------------------------------------------------------- */}
          {/* SECTION 5: SPECIFICATIONS & HERITAGE STORY                     */}
          {/* ------------------------------------------------------------- */}
          <h3
            style={{
              fontSize: '1.05rem',
              color: '#1e293b',
              borderBottom: '1px solid #f1f5f9',
              paddingBottom: '0.5rem',
              marginTop: '1.75rem',
              marginBottom: '1.25rem',
            }}
          >
            {t('craftSpecsSection')}
          </h3>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '1rem',
              marginBottom: '1.25rem',
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <label style={{ fontSize: '0.9rem', fontWeight: 600, color: '#334155', margin: 0 }}>
                  {t('dimensionsLabel')}
                </label>
                <VoiceInputButton
                  mode="inline"
                  label={t('speakDimensionsBtn') || 'Speak Dimensions'}
                  language={formData.description_language}
                  onLanguageChange={(lang) => setFormData((prev) => ({ ...prev, description_language: lang }))}
                  value={formData.dimensions}
                  onChange={(val) => setFormData((prev) => ({ ...prev, dimensions: val }))}
                  disabled={submitting || isUploading}
                />
              </div>
              <input
                name="dimensions"
                value={formData.dimensions}
                onChange={handleChange}
                placeholder={t('dimensionsPlaceholder')}
                style={{
                  width: '100%',
                  padding: '0.75rem 0.85rem',
                  fontSize: '0.95rem',
                  borderRadius: '8px',
                  border: '1.5px solid #cbd5e1',
                  boxSizing: 'border-box',
                  backgroundColor: '#ffffff',
                }}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <label style={{ fontSize: '0.9rem', fontWeight: 600, color: '#334155', margin: 0 }}>
                  {t('materialsLabel')}
                </label>
                <VoiceInputButton
                  mode="inline"
                  label={t('speakMaterialsBtn') || 'Speak Materials'}
                  language={formData.description_language}
                  onLanguageChange={(lang) => setFormData((prev) => ({ ...prev, description_language: lang }))}
                  value={formData.materials}
                  onChange={(val) => setFormData((prev) => ({ ...prev, materials: val }))}
                  disabled={submitting || isUploading}
                />
              </div>
              <input
                name="materials"
                value={formData.materials}
                onChange={handleChange}
                placeholder={t('materialsPlaceholder')}
                style={{
                  width: '100%',
                  padding: '0.75rem 0.85rem',
                  fontSize: '0.95rem',
                  borderRadius: '8px',
                  border: '1.5px solid #cbd5e1',
                  boxSizing: 'border-box',
                  backgroundColor: '#ffffff',
                }}
              />
              <div style={{ color: '#64748b', fontSize: '0.78rem', marginTop: '0.3rem' }}>
                {t('materialsHint')}
              </div>
            </div>
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <label
              style={{
                display: 'block',
                fontSize: '0.9rem',
                fontWeight: 600,
                color: '#334155',
                marginBottom: '0.4rem',
              }}
            >
              {t('craftHeritageStoryLabel')}
            </label>
            <VoiceInputButton
              mode="bar"
              label={t('speakStoryBtn') || 'Speak Craft Heritage & Story'}
              language={formData.description_language}
              onLanguageChange={(lang) => setFormData((prev) => ({ ...prev, description_language: lang }))}
              value={formData.story}
              onChange={(val) =>
                setFormData((prev) => ({
                  ...prev,
                  story: val,
                  voice_description: val,
                }))
              }
              disabled={submitting || isUploading}
            />
            <textarea
              name="story"
              rows={3}
              value={formData.story}
              onChange={handleChange}
              placeholder={t('craftHeritageStoryPlaceholder')}
              style={{
                width: '100%',
                padding: '0.75rem',
                fontSize: '0.92rem',
                borderRadius: '8px',
                border: '1.5px solid #cbd5e1',
                boxSizing: 'border-box',
                fontFamily: 'inherit',
                resize: 'vertical',
              }}
            />
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <label
              style={{
                display: 'block',
                fontSize: '0.9rem',
                fontWeight: 600,
                color: '#334155',
                marginBottom: '0.4rem',
              }}
            >
              {t('productDescLabel')}
            </label>
            <VoiceInputButton
              mode="bar"
              label={t('speakDescBtn') || 'Speak Product Description'}
              language={formData.description_language}
              onLanguageChange={(lang) => setFormData((prev) => ({ ...prev, description_language: lang }))}
              value={formData.description}
              onChange={(val) =>
                setFormData((prev) => ({
                  ...prev,
                  description: val,
                  voice_description: prev.voice_description || val,
                }))
              }
              disabled={submitting || isUploading}
            />
            <textarea
              name="description"
              rows={3}
              value={formData.description}
              onChange={handleChange}
              placeholder={t('productDescPlaceholder')}
              style={{
                width: '100%',
                padding: '0.75rem',
                fontSize: '0.92rem',
                borderRadius: '8px',
                border: '1.5px solid #cbd5e1',
                boxSizing: 'border-box',
                fontFamily: 'inherit',
                resize: 'vertical',
              }}
            />
          </div>

          {/* Form Actions */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '0.75rem',
              borderTop: '1px solid #f1f5f9',
              paddingTop: '1.5rem',
            }}
          >
            <button
              type="button"
              onClick={() => navigate('/artisan/products')}
              style={{
                padding: '0.75rem 1.25rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#475569',
                fontWeight: 600,
                fontSize: '0.92rem',
                cursor: 'pointer',
              }}
            >
              {t('cancel')}
            </button>

            <button
              type="button"
              onClick={handleGenerateCatalog}
              disabled={generatingCatalog || submitting || isUploading}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.75rem 1.5rem',
                borderRadius: '8px',
                border: '1.5px solid #d97706',
                backgroundColor: '#fffbeb',
                color: '#b45309',
                fontWeight: 700,
                fontSize: '0.92rem',
                cursor: generatingCatalog || submitting || isUploading ? 'not-allowed' : 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              {generatingCatalog ? (
                <>
                  <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />
                  <span>{t('generatingAiCatalog')}</span>
                </>
              ) : (
                <>
                  <Sparkles size={18} />
                  <span>{t('generateAiCatalog')}</span>
                </>
              )}
            </button>

            <button
              type="submit"
              disabled={submitting || isUploading || generatingCatalog}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.75rem 1.75rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#B85C38',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.95rem',
                cursor: submitting || isUploading ? 'not-allowed' : 'pointer',
                boxShadow: '0 4px 10px rgba(184, 92, 56, 0.28)',
                transition: 'background-color 0.15s ease',
              }}
            >
              {submitting || isUploading ? (
                <>
                  <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />
                  <span>{isUploading ? t('uploadingPhoto') : t('savingProduct')}</span>
                </>
              ) : (
                <>
                  <Save size={18} />
                  <span>{isEditing ? t('updateProductBtn') : t('saveProductBtn')}</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Image Enhancer Modal */}
        <ImageEnhancerModal
          isOpen={isEnhancerOpen}
          onClose={() => setIsEnhancerOpen(false)}
          productId={isEditing && id ? id : null}
          initialImageUrl={formData.image_url || previewUrl}
          onImageSelected={handleEnhancerSelected}
        />

        {/* View Product Preview Modal */}
        {isViewProductModalOpen && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.65)',
              backdropFilter: 'blur(3px)',
              zIndex: 1000,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1.25rem',
              overflowY: 'auto',
            }}
            onClick={() => setIsViewProductModalOpen(false)}
          >
            <div
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '16px',
                maxWidth: '820px',
                width: '100%',
                maxHeight: '90vh',
                overflowY: 'auto',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                border: '1px solid #E2E8F0',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div
                style={{
                  padding: '1.25rem 1.5rem',
                  borderBottom: '1px solid #F1F5F9',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  backgroundColor: '#FAF5EE',
                  borderTopLeftRadius: '16px',
                  borderTopRightRadius: '16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      backgroundColor: '#B85C38',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Eye size={18} />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#1B2A4A', fontFamily: 'serif' }}>
                      {t('productPreviewModalTitle') || 'Product Preview'}
                    </h3>
                    <span style={{ fontSize: '0.75rem', color: '#64748B' }}>
                      {isEditing ? 'Live KalaSetu Marketplace View' : 'Draft Preview'}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  {isEditing && id && (
                    <>
                      <a
                        href={`/products/${id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.45rem 0.8rem',
                          borderRadius: '6px',
                          backgroundColor: '#B85C38',
                          color: '#FFFFFF',
                          textDecoration: 'none',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          boxShadow: '0 2px 4px rgba(184, 92, 56, 0.2)',
                        }}
                      >
                        <span>{t('openInMarketplace') || 'Open in Marketplace'}</span>
                        <ExternalLink size={14} />
                      </a>
                      <a
                        href={`/artisan/products/${id}/catalog`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.45rem 0.8rem',
                          borderRadius: '6px',
                          backgroundColor: '#F8FAFC',
                          border: '1px solid #CBD5E1',
                          color: '#334155',
                          textDecoration: 'none',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                        }}
                      >
                        <span>{t('viewCatalog') || 'View AI Catalog'}</span>
                        <ExternalLink size={14} />
                      </a>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsViewProductModalOpen(false)}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: '#64748B',
                      padding: '0.4rem',
                      borderRadius: '6px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                    title="Close preview"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div style={{ padding: '1.75rem' }}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                    gap: '1.75rem',
                    alignItems: 'start',
                  }}
                >
                  {/* Photo Column */}
                  <div>
                    <div
                      style={{
                        borderRadius: '12px',
                        overflow: 'hidden',
                        border: '1px solid #E2E8F0',
                        backgroundColor: '#F8FAFC',
                        aspectRatio: '1/1',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
                        position: 'relative',
                      }}
                    >
                      {previewUrl ? (
                        <img
                          src={previewUrl}
                          alt={formData.title || 'Product'}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        <div style={{ textAlign: 'center', color: '#94A3B8' }}>
                          <Camera size={48} style={{ margin: '0 auto 0.5rem', opacity: 0.5 }} />
                          <p style={{ margin: 0, fontSize: '0.85rem' }}>No photo uploaded</p>
                        </div>
                      )}

                      {isEnhancedPhoto && (
                        <span
                          style={{
                            position: 'absolute',
                            top: '12px',
                            left: '12px',
                            backgroundColor: 'rgba(254, 243, 199, 0.95)',
                            color: '#B45309',
                            border: '1px solid #FDE68A',
                            borderRadius: '9999px',
                            padding: '0.25rem 0.65rem',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                          }}
                        >
                          <Sparkles size={12} /> {t('photoEnhancedBadge') || 'Enhanced'}
                        </span>
                      )}

                      <span
                        style={{
                          position: 'absolute',
                          top: '12px',
                          right: '12px',
                          backgroundColor: formData.status === 'listed' ? '#DCFCE7' : '#FEF3C7',
                          color: formData.status === 'listed' ? '#15803D' : '#B45309',
                          borderRadius: '9999px',
                          padding: '0.25rem 0.65rem',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          textTransform: 'capitalize',
                        }}
                      >
                        {formData.status || 'Draft'}
                      </span>
                    </div>
                  </div>

                  {/* Details Column */}
                  <div>
                    <div style={{ marginBottom: '0.75rem' }}>
                      <span
                        style={{
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          color: '#B85C38',
                          textTransform: 'uppercase',
                          letterSpacing: '0.5px',
                        }}
                      >
                        {categories.find((c) => String(c.id) === String(formData.category_id))?.name || 'Handicrafts'}
                      </span>
                      <h2
                        style={{
                          margin: '0.35rem 0 0.5rem',
                          fontSize: '1.45rem',
                          color: '#1B2A4A',
                          fontWeight: 800,
                          fontFamily: 'serif',
                          lineHeight: 1.25,
                        }}
                      >
                        {formData.title || t('untitledProduct') || 'Untitled Craft Piece'}
                      </h2>
                    </div>

                    {/* Price Block */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'baseline',
                        gap: '0.75rem',
                        padding: '0.75rem 1rem',
                        backgroundColor: '#FAF5EE',
                        borderRadius: '8px',
                        border: '1px solid #EADDCF',
                        marginBottom: '1rem',
                      }}
                    >
                      <span style={{ fontSize: '1.5rem', fontWeight: 800, color: '#B85C38' }}>
                        ₹{formData.suggested_market_price || formData.base_price || '0'}
                      </span>
                      {formData.base_price && formData.suggested_market_price && (
                        <span style={{ fontSize: '0.85rem', color: '#64748B' }}>
                          Base: ₹{formData.base_price}
                        </span>
                      )}
                      <span
                        style={{
                          marginLeft: 'auto',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          color: formData.stock_quantity > 0 ? '#15803D' : '#DC2626',
                        }}
                      >
                        {formData.stock_quantity > 0 ? `${formData.stock_quantity} in stock` : 'Out of stock'}
                      </span>
                    </div>

                    {/* Materials & Dimensions */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
                      {formData.materials && (
                        <div style={{ fontSize: '0.82rem' }}>
                          <strong style={{ color: '#64748B', display: 'block' }}>Materials:</strong>
                          <span style={{ color: '#1E293B', fontWeight: 600 }}>{formData.materials}</span>
                        </div>
                      )}
                      {formData.dimensions && (
                        <div style={{ fontSize: '0.82rem' }}>
                          <strong style={{ color: '#64748B', display: 'block' }}>Dimensions:</strong>
                          <span style={{ color: '#1E293B', fontWeight: 600 }}>{formData.dimensions}</span>
                        </div>
                      )}
                    </div>

                    {/* Craft Story / Description */}
                    {(formData.story || formData.description) && (
                      <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '0.85rem', marginBottom: '1rem' }}>
                        <strong style={{ fontSize: '0.82rem', color: '#64748B', display: 'block', marginBottom: '0.35rem' }}>
                          Craft Heritage & Story:
                        </strong>
                        <p style={{ margin: 0, fontSize: '0.88rem', color: '#334155', lineHeight: 1.55 }}>
                          {formData.story || formData.description}
                        </p>
                      </div>
                    )}

                    {/* Artisan Attribution */}
                    <div
                      style={{
                        borderTop: '1px solid #F1F5F9',
                        paddingTop: '0.85rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '0.82rem',
                      }}
                    >
                      <span style={{ color: '#64748B' }}>
                        Crafted by <strong style={{ color: '#1B2A4A' }}>{user?.full_name || 'Master Artisan'}</strong>
                      </span>
                      <span style={{ color: '#059669', fontWeight: 600 }}>✓ Verified Artisan</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div
                style={{
                  padding: '1rem 1.5rem',
                  borderTop: '1px solid #F1F5F9',
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '0.75rem',
                  backgroundColor: '#FAFAFA',
                  borderBottomLeftRadius: '16px',
                  borderBottomRightRadius: '16px',
                }}
              >
                <button
                  type="button"
                  onClick={() => setIsViewProductModalOpen(false)}
                  style={{
                    padding: '0.55rem 1.1rem',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    backgroundColor: '#FFFFFF',
                    color: '#475569',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Close Preview
                </button>

                {isEditing && id ? (
                  <a
                    href={`/products/${id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.55rem 1.25rem',
                      borderRadius: '8px',
                      backgroundColor: '#B85C38',
                      color: '#FFFFFF',
                      textDecoration: 'none',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      boxShadow: '0 2px 6px rgba(184, 92, 56, 0.25)',
                    }}
                  >
                    <Eye size={15} />
                    <span>{t('openInMarketplace') || 'Open in Marketplace'}</span>
                    <ExternalLink size={13} />
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        )}
      </div>
    </ArtisanLayout>
  );
}
