import { useState, useEffect, useRef, useCallback } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import {
  enhanceProductImage,
  selectProductImageVersion,
  getProductEnhancement,
  getProductImageUrl,
} from '../../services/api';
import {
  Sparkles,
  Check,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Sliders,
  Maximize2,
  Columns,
  RefreshCw,
  ShieldCheck,
  Sun,
  Contrast,
  Image as ImageIcon,
  ArrowRight,
  ArrowLeftRight,
} from 'lucide-react';

export default function ImageEnhancerModal({
  isOpen,
  onClose,
  productId,
  initialImageUrl,
  onImageSelected,
}) {
  const { t } = useLanguage();

  const [originalUrl, setOriginalUrl] = useState(initialImageUrl || '');
  const [enhancedUrl, setEnhancedUrl] = useState('');
  const [activeSelection, setActiveSelection] = useState('original');
  const [selectedPreset, setSelectedPreset] = useState('balanced');
  const [viewMode, setViewMode] = useState('slider'); // 'slider' | 'side-by-side'
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [enhancementData, setEnhancementData] = useState(null);

  const containerRef = useRef(null);

  // Load existing enhancement if product already has one
  const loadExistingEnhancement = useCallback(async () => {
    if (!productId) {
      if (initialImageUrl) {
        setOriginalUrl(initialImageUrl);
      }
      return;
    }
    try {
      const res = await getProductEnhancement(productId);
      if (res.has_enhancement) {
        if (res.original_image_url) setOriginalUrl(res.original_image_url);
        if (res.enhanced_image_url) setEnhancedUrl(res.enhanced_image_url);
        if (res.active_image_url) {
          if (res.active_image_url === res.enhanced_image_url) {
            setActiveSelection('enhanced');
          } else {
            setActiveSelection('original');
          }
        }
        if (res.enhancement) setEnhancementData(res.enhancement);
      } else if (initialImageUrl) {
        setOriginalUrl(initialImageUrl);
      }
    } catch (err) {
      // Non-blocking
    }
  }, [productId, initialImageUrl]);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg('');
      setSuccessMsg('');
      loadExistingEnhancement();
    }
  }, [isOpen, loadExistingEnhancement]);

  // Handle Dragging Slider
  const handleMove = useCallback((clientX) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const pos = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPosition(pos);
  }, []);

  const handleTouchMove = useCallback((e) => {
    if (e.touches && e.touches[0]) {
      handleMove(e.touches[0].clientX);
    }
  }, [handleMove]);

  const handleMouseMove = useCallback((e) => {
    if (isDragging) {
      handleMove(e.clientX);
    }
  }, [isDragging, handleMove]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, handleMouseMove, handleMouseUp]);

  // Trigger Enhancement
  const handleEnhance = async (presetToUse = selectedPreset) => {
    setIsProcessing(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const payload = {
        product_id: productId || undefined,
        image_url: originalUrl || initialImageUrl,
        preset: presetToUse,
      };

      const res = await enhanceProductImage(payload);
      setOriginalUrl(res.original_image_url);
      setEnhancedUrl(res.enhanced_image_url);
      setEnhancementData(res.enhancement);
      setActiveSelection('enhanced');
      setSliderPosition(50);
      setSuccessMsg(t('enhancementSuccess'));

      // If callback is provided and product is unlinked, propagate the enhanced url
      if (onImageSelected && !productId) {
        onImageSelected(res.enhanced_image_url, true);
      }
    } catch (err) {
      setErrorMsg(err.message || t('enhancementFailed'));
    } finally {
      setIsProcessing(false);
    }
  };

  // Select active version (enhanced or original)
  const handleSelectVersion = async (version) => {
    setIsSaving(true);
    setErrorMsg('');
    try {
      if (productId) {
        await selectProductImageVersion(productId, version, enhancementData?.id);
      }
      setActiveSelection(version);
      const chosenUrl = version === 'enhanced' ? enhancedUrl : originalUrl;
      setSuccessMsg(
        version === 'enhanced'
          ? t('enhancedSelectedSuccess')
          : t('originalSelectedSuccess')
      );

      if (onImageSelected) {
        onImageSelected(chosenUrl, version === 'enhanced');
      }

      setTimeout(() => setSuccessMsg(''), 3500);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update selected image.');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  const presets = [
    { id: 'balanced', label: t('presetBalanced'), desc: t('presetBalancedDesc'), icon: Sun },
    { id: 'clarity', label: t('presetClarity'), desc: t('presetClarityDesc'), icon: Contrast },
    { id: 'studio_light', label: t('presetStudioLight'), desc: t('presetStudioLightDesc'), icon: Sparkles },
    { id: 'vivid', label: t('presetVivid'), desc: t('presetVividDesc'), icon: ImageIcon },
    { id: 'studio_clean', label: t('presetStudioClean'), desc: t('presetStudioCleanDesc'), icon: Columns },
  ];

  const fullOriginalUrl = getProductImageUrl(originalUrl);
  const fullEnhancedUrl = getProductImageUrl(enhancedUrl);

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isProcessing && !isSaving) {
          onClose();
        }
      }}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '920px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
          overflow: 'hidden',
          border: '1px solid #e2e8f0',
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid #f1f5f9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#fafaf9',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                backgroundColor: '#fef3c7',
                color: '#b45309',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 4px rgba(180, 83, 9, 0.15)',
              }}
            >
              <Sparkles size={22} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#1e293b' }}>
                {t('imageEnhancementTitle')}
              </h2>
              <span style={{ fontSize: '0.82rem', color: '#64748b' }}>
                {t('imageEnhancementSub')}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing || isSaving}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: '#64748b',
              padding: '0.4rem',
              borderRadius: '8px',
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <div style={{ padding: '1.5rem', overflowY: 'auto', flex: 1 }}>
          {errorMsg && (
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
                fontSize: '0.88rem',
              }}
            >
              <AlertCircle size={18} />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              style={{
                backgroundColor: '#f0fdf4',
                border: '1px solid #bbf7d0',
                color: '#15803d',
                padding: '0.75rem 1rem',
                borderRadius: '8px',
                marginBottom: '1rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.88rem',
                fontWeight: 600,
              }}
            >
              <CheckCircle2 size={18} />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Preset Selector */}
          <div style={{ marginBottom: '1.25rem' }}>
            <label
              style={{
                display: 'block',
                fontSize: '0.88rem',
                fontWeight: 700,
                color: '#1e293b',
                marginBottom: '0.5rem',
              }}
            >
              {t('presetLabel')}
            </label>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: '0.65rem',
              }}
            >
              {presets.map((p) => {
                const IconComponent = p.icon;
                const isSelected = selectedPreset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPreset(p.id);
                      if (enhancedUrl) {
                        handleEnhance(p.id);
                      }
                    }}
                    disabled={isProcessing}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      padding: '0.75rem',
                      borderRadius: '10px',
                      border: isSelected ? '2px solid #b45309' : '1.5px solid #e2e8f0',
                      backgroundColor: isSelected ? '#fffbeb' : '#ffffff',
                      cursor: isProcessing ? 'not-allowed' : 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.3rem' }}>
                      <IconComponent size={16} color={isSelected ? '#b45309' : '#64748b'} />
                      <strong style={{ fontSize: '0.85rem', color: isSelected ? '#92400e' : '#1e293b' }}>
                        {p.label}
                      </strong>
                    </div>
                    <span style={{ fontSize: '0.72rem', color: '#64748b', lineHeight: 1.3 }}>
                      {p.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visual Preview Section (Slider or Side-by-Side) */}
          <div style={{ marginBottom: '1rem' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '0.5rem',
                flexWrap: 'wrap',
                gap: '0.5rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#1e293b' }}>
                  {t('compareBeforeAfter')}
                </span>
                {enhancedUrl && (
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    ({t('sliderHint')})
                  </span>
                )}
              </div>

              {enhancedUrl && (
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <button
                    type="button"
                    onClick={() => setViewMode('slider')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.3rem 0.65rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: viewMode === 'slider' ? '#b45309' : '#ffffff',
                      color: viewMode === 'slider' ? '#ffffff' : '#475569',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <Sliders size={13} /> {t('splitSliderView')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('side-by-side')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.3rem 0.65rem',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: viewMode === 'side-by-side' ? '#b45309' : '#ffffff',
                      color: viewMode === 'side-by-side' ? '#ffffff' : '#475569',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <Columns size={13} /> {t('sideBySideView')}
                  </button>
                </div>
              )}
            </div>

            {/* PREVIEW CONTAINER */}
            {!enhancedUrl ? (
              // Initial Single Preview with "Enhance Image" CTA
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  height: '380px',
                  backgroundColor: '#f8fafc',
                  borderRadius: '12px',
                  border: '1.5px dashed #cbd5e1',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '1rem',
                  boxSizing: 'border-box',
                }}
              >
                {fullOriginalUrl ? (
                  <>
                    <img
                      src={fullOriginalUrl}
                      alt="Original product"
                      style={{
                        maxWidth: '100%',
                        maxHeight: '280px',
                        objectFit: 'contain',
                        borderRadius: '8px',
                        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                      }}
                    />
                    <div style={{ marginTop: '1rem', textAlign: 'center' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          padding: '0.2rem 0.6rem',
                          borderRadius: '9999px',
                          backgroundColor: '#e2e8f0',
                          color: '#475569',
                          marginBottom: '0.5rem',
                        }}
                      >
                        {t('photoOriginalBadge')}
                      </span>
                    </div>
                  </>
                ) : (
                  <div style={{ textAlign: 'center', color: '#64748b' }}>
                    <ImageIcon size={48} style={{ color: '#cbd5e1', margin: '0 auto 0.5rem' }} />
                    <p>{t('valImageRequired')}</p>
                  </div>
                )}
              </div>
            ) : viewMode === 'slider' ? (
              // Interactive Before/After Split Comparison Slider
              <div
                ref={containerRef}
                onMouseDown={() => setIsDragging(true)}
                onTouchStart={() => setIsDragging(true)}
                onTouchMove={handleTouchMove}
                onTouchEnd={() => setIsDragging(false)}
                onClick={(e) => handleMove(e.clientX)}
                style={{
                  position: 'relative',
                  width: '100%',
                  height: '420px',
                  backgroundColor: '#18181b',
                  borderRadius: '12px',
                  overflow: 'hidden',
                  cursor: isDragging ? 'ew-resize' : 'pointer',
                  userSelect: 'none',
                  boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                }}
              >
                {/* Original Image (Left / Base) */}
                <img
                  src={fullOriginalUrl}
                  alt="Original artisan photo"
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    pointerEvents: 'none',
                  }}
                />

                {/* Enhanced Image (Right / Clipped Overlay) */}
                <img
                  src={fullEnhancedUrl}
                  alt="Enhanced artisan photo"
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    clipPath: `inset(0 0 0 ${sliderPosition}%)`,
                    pointerEvents: 'none',
                  }}
                />

                {/* Divider Line & Handle */}
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: `${sliderPosition}%`,
                    width: '3px',
                    backgroundColor: '#ffffff',
                    boxShadow: '0 0 10px rgba(0, 0, 0, 0.6)',
                    zIndex: 20,
                    transform: 'translateX(-50%)',
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      top: '50%',
                      left: '50%',
                      transform: 'translate(-50%, -50%)',
                      width: '38px',
                      height: '38px',
                      borderRadius: '50%',
                      backgroundColor: '#b45309',
                      color: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 4px 10px rgba(0, 0, 0, 0.35)',
                      border: '2.5px solid #ffffff',
                    }}
                  >
                    <ArrowLeftRight size={17} />
                  </div>
                </div>

                {/* Overlay Badges */}
                <div
                  style={{
                    position: 'absolute',
                    top: '12px',
                    left: '12px',
                    backgroundColor: 'rgba(15, 23, 42, 0.8)',
                    color: '#ffffff',
                    padding: '0.25rem 0.65rem',
                    borderRadius: '6px',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    backdropFilter: 'blur(4px)',
                    zIndex: 10,
                    border: activeSelection === 'original' ? '1.5px solid #f59e0b' : 'none',
                  }}
                >
                  {t('photoOriginalBadge')} {activeSelection === 'original' && `(${t('activeBadge')})`}
                </div>

                <div
                  style={{
                    position: 'absolute',
                    top: '12px',
                    right: '12px',
                    backgroundColor: 'rgba(180, 83, 9, 0.9)',
                    color: '#ffffff',
                    padding: '0.25rem 0.65rem',
                    borderRadius: '6px',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    backdropFilter: 'blur(4px)',
                    zIndex: 10,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    border: activeSelection === 'enhanced' ? '1.5px solid #fde68a' : 'none',
                  }}
                >
                  <Sparkles size={12} />
                  <span>
                    {t('photoEnhancedBadge')} {activeSelection === 'enhanced' && `(${t('activeBadge')})`}
                  </span>
                </div>
              </div>
            ) : (
              // Side-by-Side Dual View
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                  gap: '1rem',
                }}
              >
                {/* Original Card */}
                <div
                  style={{
                    border: activeSelection === 'original' ? '2px solid #b45309' : '1px solid #e2e8f0',
                    borderRadius: '12px',
                    padding: '0.75rem',
                    backgroundColor: activeSelection === 'original' ? '#fffbeb' : '#fafaf9',
                  }}
                >
                  <div
                    style={{
                      height: '280px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: '#f1f5f9',
                      borderRadius: '8px',
                      overflow: 'hidden',
                      marginBottom: '0.75rem',
                    }}
                  >
                    <img
                      src={fullOriginalUrl}
                      alt="Original photo"
                      style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.85rem', color: '#1e293b' }}>
                      {t('originalPhotoLabel')}
                    </strong>
                    <button
                      type="button"
                      onClick={() => handleSelectVersion('original')}
                      disabled={isSaving}
                      style={{
                        padding: '0.3rem 0.75rem',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        backgroundColor: activeSelection === 'original' ? '#b45309' : '#ffffff',
                        color: activeSelection === 'original' ? '#ffffff' : '#334155',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {activeSelection === 'original' ? t('activeBadge') : t('useOriginalBtn')}
                    </button>
                  </div>
                </div>

                {/* Enhanced Card */}
                <div
                  style={{
                    border: activeSelection === 'enhanced' ? '2px solid #b45309' : '1px solid #e2e8f0',
                    borderRadius: '12px',
                    padding: '0.75rem',
                    backgroundColor: activeSelection === 'enhanced' ? '#fffbeb' : '#fafaf9',
                  }}
                >
                  <div
                    style={{
                      height: '280px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: '#f1f5f9',
                      borderRadius: '8px',
                      overflow: 'hidden',
                      marginBottom: '0.75rem',
                    }}
                  >
                    <img
                      src={fullEnhancedUrl}
                      alt="Enhanced photo"
                      style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <Sparkles size={14} color="#b45309" />
                      <strong style={{ fontSize: '0.85rem', color: '#92400e' }}>
                        {t('enhancedPhotoLabel')}
                      </strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectVersion('enhanced')}
                      disabled={isSaving}
                      style={{
                        padding: '0.3rem 0.75rem',
                        borderRadius: '6px',
                        border: '1px solid #b45309',
                        backgroundColor: activeSelection === 'enhanced' ? '#b45309' : '#ffffff',
                        color: activeSelection === 'enhanced' ? '#ffffff' : '#b45309',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {activeSelection === 'enhanced' ? t('activeBadge') : t('useEnhancedBtn')}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Authenticity Guarantee Note */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '0.75rem 1rem',
              fontSize: '0.82rem',
              color: '#475569',
            }}
          >
            <ShieldCheck size={18} color="#059669" style={{ flexShrink: 0 }} />
            <span>{t('naturalCraftPreservationNote')}</span>
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div
          style={{
            padding: '1rem 1.5rem',
            borderTop: '1px solid #f1f5f9',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
            backgroundColor: '#ffffff',
          }}
        >
          {/* Re-enhance Button */}
          <button
            type="button"
            onClick={() => handleEnhance(selectedPreset)}
            disabled={isProcessing || isSaving}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.65rem 1.25rem',
              borderRadius: '8px',
              border: '1.5px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#334155',
              fontSize: '0.88rem',
              fontWeight: 700,
              cursor: isProcessing ? 'not-allowed' : 'pointer',
            }}
          >
            {isProcessing ? (
              <>
                <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
                <span>{t('enhancingImage')}</span>
              </>
            ) : (
              <>
                <RefreshCw size={16} />
                <span>{enhancedUrl ? t('enhanceImageBtn') : t('enhanceImageBtn')}</span>
              </>
            )}
          </button>

          {/* Selection Actions */}
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            {enhancedUrl && (
              <>
                <button
                  type="button"
                  onClick={() => handleSelectVersion('original')}
                  disabled={isProcessing || isSaving}
                  style={{
                    padding: '0.65rem 1.1rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    backgroundColor: activeSelection === 'original' ? '#f1f5f9' : '#ffffff',
                    color: '#475569',
                    fontSize: '0.88rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {t('useOriginalBtn')}
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectVersion('enhanced')}
                  disabled={isProcessing || isSaving}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.65rem 1.35rem',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: '#b45309',
                    color: '#ffffff',
                    fontSize: '0.88rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: '0 4px 6px -1px rgba(180, 83, 9, 0.25)',
                  }}
                >
                  <Check size={16} />
                  <span>{t('useEnhancedBtn')}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              style={{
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
              {t('closeEnhancementModal')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
