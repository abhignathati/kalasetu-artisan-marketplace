import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from '../../layouts/AuthLayout';
import FormInput from '../../components/common/FormInput';
import PasswordInput from '../../components/common/PasswordInput';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../context/LanguageContext';
import { User, Mail, Phone, AlertCircle, ArrowRight, Loader2, Sparkles, ShoppingBag } from 'lucide-react';

export default function RegisterPage() {
  const { register } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialRole = searchParams.get('role') === 'buyer' ? 'buyer' : 'artisan';
  const [role, setRole] = useState(initialRole);
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    preferredLanguage: language || 'en',
  });

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const errs = {};
    if (!formData.fullName.trim()) {
      errs.fullName = t('valFullNameRequired');
    }

    if (!formData.email.trim()) {
      errs.email = t('valEmailRequired');
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      errs.email = t('valEmailInvalid');
    }

    if (!formData.password) {
      errs.password = t('valPasswordRequired');
    } else if (formData.password.length < 8) {
      errs.password = t('valPasswordLength');
    } else if (!/[a-zA-Z]/.test(formData.password) || !/[0-9]/.test(formData.password)) {
      errs.password = t('valPasswordComplexity');
    }

    if (formData.phone && !/^[+]?[0-9]{10,15}$/.test(formData.phone.trim())) {
      errs.phone = t('valPhoneInvalid');
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    setServerError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setServerError('');

    try {
      const payload = {
        full_name: formData.fullName.trim(),
        email: formData.email.trim(),
        password: formData.password,
        role: role,
        phone_number: formData.phone.trim() || null,
        preferred_language: formData.preferredLanguage || language || 'en',
      };

      const res = await register(payload);
      const user = res.user;

      if (user.role === 'artisan') {
        navigate('/artisan/onboarding', { replace: true });
      } else {
        navigate('/buyer/dashboard', { replace: true });
      }
    } catch (err) {
      setServerError(err.message || t('valNetworkError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title={t('createAccount')} subtitle={t('registerSubtitle')}>
      {serverError && (
        <div
          style={{
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            borderRadius: '8px',
            padding: '0.75rem 1rem',
            marginBottom: '1.25rem',
            fontSize: '0.85rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <AlertCircle size={16} />
          <span>{serverError}</span>
        </div>
      )}

      {/* Role Selection Tabs */}
      <div style={{ marginBottom: '1.5rem' }}>
        <label
          style={{
            display: 'block',
            fontSize: '0.9rem',
            fontWeight: 600,
            color: '#334155',
            marginBottom: '0.5rem',
          }}
        >
          {t('chooseRole')}
        </label>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '0.75rem',
          }}
        >
          {/* Artisan Card */}
          <div
            onClick={() => setRole('artisan')}
            style={{
              padding: '1rem 0.85rem',
              borderRadius: '10px',
              border: `2px solid ${role === 'artisan' ? '#B85C38' : '#e2e8f0'}`,
              backgroundColor: role === 'artisan' ? '#FDF5F0' : '#ffffff',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              transition: 'all 0.2s',
            }}
          >
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '8px',
                backgroundColor: role === 'artisan' ? '#B85C38' : '#f1f5f9',
                color: role === 'artisan' ? '#ffffff' : '#64748b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '0.5rem',
              }}
            >
              <Sparkles size={20} />
            </div>
            <strong style={{ fontSize: '0.92rem', color: '#1e293b' }}>{t('roleArtisan')}</strong>
            <span style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.2rem', lineHeight: 1.3 }}>
              {t('roleArtisanDesc')}
            </span>
          </div>

          {/* Buyer Card */}
          <div
            onClick={() => setRole('buyer')}
            style={{
              padding: '1rem 0.85rem',
              borderRadius: '10px',
              border: `2px solid ${role === 'buyer' ? '#B85C38' : '#e2e8f0'}`,
              backgroundColor: role === 'buyer' ? '#FDF5F0' : '#ffffff',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              transition: 'all 0.2s',
            }}
          >
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '8px',
                backgroundColor: role === 'buyer' ? '#B85C38' : '#f1f5f9',
                color: role === 'buyer' ? '#ffffff' : '#64748b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '0.5rem',
              }}
            >
              <ShoppingBag size={20} />
            </div>
            <strong style={{ fontSize: '0.92rem', color: '#1e293b' }}>{t('roleBuyer')}</strong>
            <span style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.2rem', lineHeight: 1.3 }}>
              {t('roleBuyerDesc')}
            </span>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <FormInput
          label={t('fullName')}
          name="fullName"
          value={formData.fullName}
          onChange={handleChange}
          placeholder={t('fullNamePlaceholder')}
          icon={<User size={18} />}
          error={errors.fullName}
          required
        />

        <FormInput
          label={t('email')}
          name="email"
          type="email"
          value={formData.email}
          onChange={handleChange}
          placeholder={t('emailPlaceholder')}
          icon={<Mail size={18} />}
          error={errors.email}
          required
          autoComplete="email"
        />

        <PasswordInput
          label={t('password')}
          name="password"
          value={formData.password}
          onChange={handleChange}
          placeholder={t('passwordPlaceholder')}
          hint={t('valPasswordLength')}
          error={errors.password}
          required
          autoComplete="new-password"
        />

        <FormInput
          label={t('phone')}
          name="phone"
          type="tel"
          value={formData.phone}
          onChange={handleChange}
          placeholder={t('phonePlaceholder')}
          icon={<Phone size={18} />}
          error={errors.phone}
        />

        <button
          type="submit"
          disabled={submitting}
          style={{
            width: '100%',
            padding: '0.85rem',
            backgroundColor: '#B85C38',
            color: '#ffffff',
            border: 'none',
            borderRadius: '10px',
            fontSize: '0.98rem',
            fontWeight: 700,
            cursor: submitting ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            marginTop: '1.5rem',
            boxShadow: '0 4px 12px rgba(184, 92, 56, 0.28)',
          }}
        >
          {submitting ? (
            <>
              <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />
              <span>{t('registering')}</span>
            </>
          ) : (
            <>
              <span>{t('submitRegister')}</span>
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </form>

      <div
        style={{
          marginTop: '1.75rem',
          textAlign: 'center',
          fontSize: '0.88rem',
          color: '#64748b',
          borderTop: '1px solid #f1f5f9',
          paddingTop: '1.25rem',
        }}
      >
        <span>{t('haveAccount')} </span>
        <Link
          to="/login"
          style={{
            color: '#B85C38',
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          {t('login')}
        </Link>
      </div>
    </AuthLayout>
  );
}
