import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../context/LanguageContext';
import { User, Mail, Phone, Calendar, Shield, Edit3, LogOut, ArrowRight, Loader2 } from 'lucide-react';

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const dateLocale = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '2rem 1rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '2rem',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#b45309', textTransform: 'uppercase' }}>
            {t('accountManagement')}
          </span>
          <h1 style={{ fontSize: '1.85rem', color: '#1e293b', margin: '0.2rem 0' }}>
            {t('profile')}
          </h1>
        </div>
      </div>

      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '2rem',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.04)',
          marginBottom: '2rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '1rem' }}>
          <div
            style={{
              width: '54px',
              height: '54px',
              borderRadius: '50%',
              backgroundColor: '#b45309',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.4rem',
              fontWeight: 700,
            }}
          >
            {user?.full_name?.charAt(0) || 'U'}
          </div>

          <div>
            <h2 style={{ fontSize: '1.3rem', color: '#1e293b', margin: '0 0 0.2rem 0' }}>
              {user?.full_name}
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  padding: '0.2rem 0.6rem',
                  borderRadius: '9999px',
                  backgroundColor: '#fef3c7',
                  color: '#b45309',
                  textTransform: 'uppercase',
                }}
              >
                {user?.role === 'artisan' ? t('roleArtisan').split(' ')[0] : user?.role === 'buyer' ? t('roleBuyer').split(' ')[0] : user?.role}
              </span>
              <span style={{ fontSize: '0.82rem', color: '#64748b' }}>{user?.email}</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '1.5rem' }}>
          <div style={fieldBoxStyle}>
            <div style={fieldLabelStyle}>
              <Phone size={14} /> {t('phone')}
            </div>
            <strong style={fieldValStyle}>{user?.phone_number || t('notProvided')}</strong>
          </div>

          <div style={fieldBoxStyle}>
            <div style={fieldLabelStyle}>
              <Shield size={14} /> {t('accountRole')}
            </div>
            <strong style={{ ...fieldValStyle, textTransform: 'capitalize' }}>
              {user?.role === 'artisan' ? t('roleArtisan') : user?.role === 'buyer' ? t('roleBuyer') : user?.role}
            </strong>
          </div>

          <div style={fieldBoxStyle}>
            <div style={fieldLabelStyle}>
              <Calendar size={14} /> {t('memberSince')}
            </div>
            <strong style={fieldValStyle}>
              {user?.created_at ? new Date(user.created_at).toLocaleDateString(dateLocale) : t('recent')}
            </strong>
          </div>
        </div>

        {/* If Artisan, show onboarding craft summary */}
        {user?.role === 'artisan' && (
          <div
            style={{
              backgroundColor: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: '10px',
              padding: '1.25rem',
              marginTop: '1.5rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <div>
              <strong style={{ color: '#78350f', fontSize: '0.95rem' }}>
                {t('artisanCraftProfile')}
              </strong>
              <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.82rem', color: '#92400e' }}>
                {t('artisanProfileDesc')}
              </p>
            </div>

            <Link
              to="/artisan/onboarding"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                backgroundColor: '#b45309',
                color: '#ffffff',
                padding: '0.55rem 1rem',
                borderRadius: '6px',
                textDecoration: 'none',
                fontWeight: 600,
                fontSize: '0.85rem',
              }}
            >
              <Edit3 size={14} /> {t('editArtisanDetails')}
            </Link>
          </div>
        )}

        <div style={{ marginTop: '2rem', borderTop: '1px solid #f1f5f9', paddingTop: '1.25rem', display: 'flex', justifyContent: 'flex-end' }}>
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.65rem 1.25rem',
              borderRadius: '8px',
              border: '1px solid #fee2e2',
              backgroundColor: '#fef2f2',
              color: '#991b1b',
              fontWeight: 600,
              fontSize: '0.9rem',
              cursor: loggingOut ? 'not-allowed' : 'pointer',
            }}
          >
            {loggingOut ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <LogOut size={16} />}
            <span>{t('logout')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

const fieldBoxStyle = {
  backgroundColor: '#f8fafc',
  border: '1px solid #e2e8f0',
  borderRadius: '8px',
  padding: '0.85rem 1rem',
};

const fieldLabelStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.4rem',
  fontSize: '0.78rem',
  color: '#64748b',
  marginBottom: '0.25rem',
};

const fieldValStyle = {
  fontSize: '0.95rem',
  color: '#1e293b',
};
