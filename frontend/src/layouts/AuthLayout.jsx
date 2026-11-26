import { useLanguage } from '../context/LanguageContext';
import KalaSetuLogo from '../components/common/KalaSetuLogo';

export default function AuthLayout({ title, subtitle, children }) {
  const { t } = useLanguage();

  return (
    <div
      style={{
        minHeight: 'calc(100vh - 75px)',
        backgroundColor: '#FDFBF7',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Main Centered Card Content */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2.5rem 1rem',
        }}
      >
        <div
          style={{
            maxWidth: '520px',
            width: '100%',
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #EADDCF',
            boxShadow: '0 10px 30px -5px rgba(184, 92, 56, 0.08), 0 8px 10px -6px rgba(0, 0, 0, 0.02)',
            padding: '2.25rem 2rem',
            boxSizing: 'border-box',
          }}
        >
          {/* KalaSetu Brand Header with Logo and Tagline */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '1.5rem' }}>
            <KalaSetuLogo size="lg" showTagline />
          </div>

          {title && (
            <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
              <h1 style={{ fontSize: '1.55rem', color: '#1B2A4A', margin: '0 0 0.4rem 0', fontWeight: 800, fontFamily: 'serif' }}>
                {title}
              </h1>
              {subtitle && (
                <p style={{ color: '#64748b', fontSize: '0.9rem', margin: 0, lineHeight: 1.45 }}>
                  {subtitle}
                </p>
              )}
            </div>
          )}

          {children}
        </div>
      </div>

      {/* Bottom Footer Note */}
      <footer style={{ textAlign: 'center', padding: '1rem', color: '#8C7A6B', fontSize: '0.78rem' }}>
        {t('footerText') || 'KalaSetu — AI-Driven Market Linkage & Smart Cataloging for Marginalized Artisans'}
      </footer>
    </div>
  );
}
