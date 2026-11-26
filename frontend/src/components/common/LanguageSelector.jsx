import { useLanguage } from '../../context/LanguageContext';
import { Globe } from 'lucide-react';

export default function LanguageSelector({ variant = 'pill', className = '' }) {
  const { language, setLanguage } = useLanguage();

  const options = [
    { code: 'en', label: 'English', native: 'English' },
    { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
    { code: 'te', label: 'Telugu', native: 'తెలుగు' },
  ];

  if (variant === 'compact') {
    return (
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }} className={className}>
        <Globe size={15} color="#78350f" />
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          style={{
            padding: '0.25rem 0.5rem',
            borderRadius: '6px',
            border: '1px solid #cbd5e1',
            fontSize: '0.82rem',
            background: '#ffffff',
            color: '#1e293b',
            cursor: 'pointer',
            fontWeight: 500,
          }}
        >
          {options.map((opt) => (
            <option key={opt.code} value={opt.code}>
              {opt.native} ({opt.label})
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.25rem',
        backgroundColor: '#fef3c7',
        padding: '0.25rem',
        borderRadius: '9999px',
        border: '1px solid #fde68a',
      }}
      className={className}
    >
      <Globe size={16} color="#b45309" style={{ marginLeft: '0.4rem', marginRight: '0.2rem' }} />
      {options.map((opt) => {
        const isSelected = language === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => setLanguage(opt.code)}
            style={{
              padding: '0.25rem 0.65rem',
              borderRadius: '9999px',
              border: 'none',
              fontSize: '0.82rem',
              fontWeight: isSelected ? 700 : 500,
              backgroundColor: isSelected ? '#b45309' : 'transparent',
              color: isSelected ? '#ffffff' : '#78350f',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
          >
            {opt.native}
          </button>
        );
      })}
    </div>
  );
}
