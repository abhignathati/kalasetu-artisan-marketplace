import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import AuthLayout from '../../layouts/AuthLayout';
import FormInput from '../../components/common/FormInput';
import PasswordInput from '../../components/common/PasswordInput';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../context/LanguageContext';
import { Mail, AlertCircle, ArrowRight, Loader2 } from 'lucide-react';

export default function LoginPage() {
  const { login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const errs = {};
    if (!formData.email.trim()) {
      errs.email = t('valEmailRequired');
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      errs.email = t('valEmailInvalid');
    }

    if (!formData.password) {
      errs.password = t('valPasswordRequired');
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
      const res = await login(formData.email.trim(), formData.password);
      const user = res.user;

      // Smart navigation based on role and onboarding status
      const intendedDestination = location.state?.from?.pathname;
      if (intendedDestination) {
        navigate(intendedDestination, { replace: true });
      } else if (user.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else if (user.role === 'artisan') {
        const isComplete = user.artisan_profile?.onboarding_completed;
        navigate(isComplete ? '/artisan/dashboard' : '/artisan/onboarding', { replace: true });
      } else if (user.role === 'buyer') {
        navigate('/buyer/dashboard', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setServerError(err.message || t('valLoginFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title={t('welcomeBack')} subtitle={t('loginSubtitle')}>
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

      <form onSubmit={handleSubmit} noValidate>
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
          error={errors.password}
          required
          autoComplete="current-password"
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
            transition: 'background-color 0.2s',
          }}
        >
          {submitting ? (
            <>
              <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />
              <span>{t('loggingIn')}</span>
            </>
          ) : (
            <>
              <span>{t('submitLogin')}</span>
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
        <span>{t('noAccount')} </span>
        <Link
          to="/register"
          style={{
            color: '#B85C38',
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          {t('register')}
        </Link>
      </div>
    </AuthLayout>
  );
}
