import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../context/LanguageContext';
import { getArtisanProfile, saveArtisanProfile } from '../../services/api';
import OnboardingProgress from '../../components/artisan/OnboardingProgress';
import FormInput from '../../components/common/FormInput';
import {
  Sparkles,
  MapPin,
  Mic,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Award,
  BookOpen,
} from 'lucide-react';

const CRAFT_CATEGORIES = [
  'Handloom & Textiles',
  'Pottery & Ceramics',
  'Woodcraft & Carving',
  'Metal Craft',
  'Jewelry & Beadwork',
  'Leather & Footwear',
  'Painting & Folk Art',
  'Stone & Marble Work',
  'Other Traditional Craft',
];

export default function ArtisanOnboardingPage() {
  const { user, updateUser } = useAuth();
  const { t, getLocalizedCategory } = useLanguage();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [errors, setErrors] = useState({});

  const [formData, setFormData] = useState({
    fullName: user?.full_name || '',
    phone: user?.phone_number || '',
    preferredLanguage: user?.preferred_language || 'en',

    state: '',
    district: '',
    villageOrTown: '',
    communityOrRegion: '',

    craftCategory: '',
    craftType: '',
    yearsOfExperience: 5,
    bio: '',
  });

  // Load existing profile if available
  useEffect(() => {
    async function loadProfile() {
      try {
        const res = await getArtisanProfile();
        if (res?.profile) {
          const p = res.profile;
          setFormData((prev) => ({
            ...prev,
            fullName: res.user?.full_name || prev.fullName,
            phone: res.user?.phone_number || prev.phone,
            preferredLanguage: res.user?.preferred_language || prev.preferredLanguage,
            state: p.state || '',
            district: p.district || '',
            villageOrTown: p.village_or_town || '',
            communityOrRegion: p.community_or_region || '',
            craftCategory: p.craft_category || '',
            craftType: p.craft_type || '',
            yearsOfExperience: p.years_of_experience ?? 5,
            bio: p.bio || '',
          }));
        }
      } catch (err) {
        // First-time onboarding, default state is fine
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    setErrorMsg('');
  };

  const validateStep = (current) => {
    const errs = {};
    if (current === 1) {
      if (!formData.fullName.trim()) errs.fullName = 'Full name is required.';
    } else if (current === 2) {
      if (!formData.state.trim()) errs.state = 'State is required.';
      if (!formData.district.trim()) errs.district = 'District is required.';
      if (!formData.villageOrTown.trim()) errs.villageOrTown = 'Village or town is required.';
      if (!formData.craftCategory) errs.craftCategory = 'Please choose your primary craft category.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleNext = () => {
    if (validateStep(step)) {
      setStep((prev) => Math.min(prev + 1, 3));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrevious = () => {
    setStep((prev) => Math.max(prev - 1, 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveAndComplete = async (e) => {
    e.preventDefault();
    if (!validateStep(2) && step === 3) {
      setStep(2);
      return;
    }

    setSaving(true);
    setErrorMsg('');

    try {
      const payload = {
        full_name: formData.fullName.trim(),
        phone_number: formData.phone.trim() || null,
        preferred_language: formData.preferredLanguage,
        state: formData.state.trim(),
        district: formData.district.trim(),
        village_or_town: formData.villageOrTown.trim(),
        community_or_region: formData.communityOrRegion.trim() || null,
        craft_category: formData.craftCategory,
        craftType: formData.craftType.trim() || null,
        years_of_experience: Number(formData.yearsOfExperience) || 0,
        bio: formData.bio.trim() || null,
      };

      const res = await saveArtisanProfile(payload);
      if (res.user) {
        updateUser(res.user);
      }
      navigate('/artisan/dashboard', { replace: true });
    } catch (err) {
      setErrorMsg(err.message || 'Could not save profile. Please check your connection.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <Loader2 size={32} style={{ animation: 'spin 1s linear infinite', color: '#b45309' }} />
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '820px', margin: '0 auto', padding: '2rem 1rem' }}>
      {/* Top Header & Language Picker */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.5rem',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#b45309', textTransform: 'uppercase' }}>
            {t('appName')}
          </span>
          <h1 style={{ fontSize: '1.75rem', color: '#1e293b', margin: '0.2rem 0' }}>
            {t('onboardingTitle')}
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem', margin: 0 }}>
            {t('onboardingSubtitle')}
          </p>
        </div>
      </div>

      {/* Progress Bar */}
      <OnboardingProgress currentStep={step} onStepClick={(s) => s < step && setStep(s)} />

      {/* Error Alert */}
      {errorMsg && (
        <div
          style={{
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            borderRadius: '8px',
            padding: '0.75rem 1rem',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.9rem',
          }}
        >
          <AlertCircle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Step Form Box */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
          padding: '2rem',
          marginBottom: '2rem',
        }}
      >
        {/* STEP 1: Account & Contact */}
        {step === 1 && (
          <div>
            <div style={{ marginBottom: '1.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
              <h2 style={{ fontSize: '1.25rem', color: '#1e293b', margin: '0 0 0.25rem 0' }}>
                {t('step1')}
              </h2>
              <p style={{ color: '#64748b', fontSize: '0.85rem', margin: 0 }}>
                Confirm your identity and preferred contact method.
              </p>
            </div>

            <FormInput
              label={t('fullName')}
              name="fullName"
              value={formData.fullName}
              onChange={handleChange}
              placeholder={t('fullNamePlaceholder')}
              error={errors.fullName}
              required
            />

            <FormInput
              label={t('phone')}
              name="phone"
              type="tel"
              value={formData.phone}
              onChange={handleChange}
              placeholder={t('phonePlaceholder')}
              error={errors.phone}
              hint="Used by buyers to contact you regarding custom orders."
            />

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.9rem', fontWeight: 600, color: '#334155', marginBottom: '0.4rem' }}>
                {t('preferredLanguage')}
              </label>
              <select
                name="preferredLanguage"
                value={formData.preferredLanguage}
                onChange={handleChange}
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  fontSize: '0.95rem',
                  borderRadius: '8px',
                  border: '1.5px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                }}
              >
                <option value="te">తెలుగు (Telugu)</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>
        )}

        {/* STEP 2: Craft & Location */}
        {step === 2 && (
          <div>
            <div style={{ marginBottom: '1.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
              <h2 style={{ fontSize: '1.25rem', color: '#1e293b', margin: '0 0 0.25rem 0' }}>
                {t('step2')}
              </h2>
              <p style={{ color: '#64748b', fontSize: '0.85rem', margin: 0 }}>
                Tell us where your craft originates and what you create.
              </p>
            </div>

            {/* Craft Category */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.9rem', fontWeight: 600, color: '#334155', marginBottom: '0.4rem' }}>
                {t('craftCategory')} <span style={{ color: '#dc2626' }}>*</span>
              </label>
              <select
                name="craftCategory"
                value={formData.craftCategory}
                onChange={handleChange}
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  fontSize: '0.95rem',
                  borderRadius: '8px',
                  border: `1.5px solid ${errors.craftCategory ? '#ef4444' : '#cbd5e1'}`,
                  backgroundColor: '#ffffff',
                }}
              >
                <option value="">{t('selectCategory')}</option>
                {CRAFT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {getLocalizedCategory(cat)}
                  </option>
                ))}
              </select>
              {errors.craftCategory && (
                <span style={{ color: '#dc2626', fontSize: '0.8rem', marginTop: '0.3rem', display: 'block' }}>
                  {errors.craftCategory}
                </span>
              )}
            </div>

            <FormInput
              label={t('craftType')}
              name="craftType"
              value={formData.craftType}
              onChange={handleChange}
              placeholder={t('craftTypePlaceholder')}
              hint="e.g. Pochampally Ikat Silk, Blue Pottery, Bidriware, Kondapalli toys"
            />

            {/* Location Fields */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <FormInput
                label={t('state')}
                name="state"
                value={formData.state}
                onChange={handleChange}
                placeholder={t('statePlaceholder')}
                error={errors.state}
                required
              />

              <FormInput
                label={t('district')}
                name="district"
                value={formData.district}
                onChange={handleChange}
                placeholder={t('districtPlaceholder')}
                error={errors.district}
                required
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <FormInput
                label={t('villageOrTown')}
                name="villageOrTown"
                value={formData.villageOrTown}
                onChange={handleChange}
                placeholder={t('villagePlaceholder')}
                error={errors.villageOrTown}
                required
              />

              <FormInput
                label={t('communityOrRegion')}
                name="communityOrRegion"
                value={formData.communityOrRegion}
                onChange={handleChange}
                placeholder={t('communityPlaceholder')}
              />
            </div>
          </div>
        )}

        {/* STEP 3: Experience & Heritage Story */}
        {step === 3 && (
          <div>
            <div style={{ marginBottom: '1.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
              <h2 style={{ fontSize: '1.25rem', color: '#1e293b', margin: '0 0 0.25rem 0' }}>
                {t('step3')}
              </h2>
              <p style={{ color: '#64748b', fontSize: '0.85rem', margin: 0 }}>
                Celebrate your years of dedication and personal artisan heritage.
              </p>
            </div>

            {/* Experience */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.9rem', fontWeight: 600, color: '#334155', marginBottom: '0.4rem' }}>
                {t('yearsOfExperience')}: <span style={{ color: '#b45309', fontWeight: 700 }}>{formData.yearsOfExperience} years</span>
              </label>
              <input
                type="range"
                min="0"
                max="50"
                step="1"
                name="yearsOfExperience"
                value={formData.yearsOfExperience}
                onChange={handleChange}
                style={{ width: '100%', accentColor: '#b45309', cursor: 'pointer' }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748b' }}>
                <span>Just starting</span>
                <span>25 years</span>
                <span>50+ master artisan</span>
              </div>
            </div>

            {/* Biography */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.9rem', fontWeight: 600, color: '#334155', marginBottom: '0.4rem' }}>
                {t('bio')}
              </label>
              <textarea
                name="bio"
                rows={4}
                value={formData.bio}
                onChange={handleChange}
                placeholder={t('bioPlaceholder')}
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  fontSize: '0.95rem',
                  borderRadius: '8px',
                  border: '1.5px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  boxSizing: 'border-box',
                  outline: 'none',
                  fontFamily: 'inherit',
                  resize: 'vertical',
                }}
              />
            </div>

            {/* Future Voice Onboarding Architecture Readiness Card */}
            <div
              style={{
                backgroundColor: '#fffbeb',
                border: '1.5px dashed #f59e0b',
                borderRadius: '12px',
                padding: '1.25rem',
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
                <Mic size={22} />
              </div>
              <div>
                <strong style={{ fontSize: '0.95rem', color: '#78350f' }}>{t('voiceReady')}</strong>
                <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.82rem', color: '#92400e', lineHeight: 1.4 }}>
                  {t('voiceReadyDesc')}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Action Buttons */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: '2rem',
            borderTop: '1px solid #f1f5f9',
            paddingTop: '1.5rem',
            gap: '1rem',
          }}
        >
          {step > 1 ? (
            <button
              type="button"
              onClick={handlePrevious}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.75rem 1.25rem',
                backgroundColor: '#f8fafc',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                color: '#334155',
                fontSize: '0.92rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <ArrowLeft size={16} /> {t('previousStep')}
            </button>
          ) : (
            <div />
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={handleNext}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.75rem 1.5rem',
                backgroundColor: '#b45309',
                border: 'none',
                borderRadius: '8px',
                color: '#ffffff',
                fontSize: '0.95rem',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 4px 6px -1px rgba(180, 83, 9, 0.25)',
              }}
            >
              <span>{t('nextStep')}</span>
              <ArrowRight size={18} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSaveAndComplete}
              disabled={saving}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.85rem 1.75rem',
                backgroundColor: '#15803d',
                border: 'none',
                borderRadius: '8px',
                color: '#ffffff',
                fontSize: '1rem',
                fontWeight: 700,
                cursor: saving ? 'not-allowed' : 'pointer',
                boxShadow: '0 4px 6px -1px rgba(21, 128, 61, 0.25)',
              }}
            >
              {saving ? (
                <>
                  <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />
                  <span>{t('saving')}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={18} />
                  <span>{t('completeOnboarding')}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
