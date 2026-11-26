import { useLanguage } from '../../context/LanguageContext';

const STATUS_CONFIGS = {
  pending: { bg: '#fef3c7', color: '#b45309', border: '#fde68a', dot: '#d97706' },
  new: { bg: '#fef3c7', color: '#b45309', border: '#fde68a', dot: '#d97706' },
  responded: { bg: '#e0e7ff', color: '#3730a3', border: '#c7d2fe', dot: '#4f46e5' },
  in_discussion: { bg: '#ede9fe', color: '#5b21b6', border: '#ddd6fe', dot: '#7c3aed' },
  accepted: { bg: '#dcfce7', color: '#166534', border: '#bbf7d0', dot: '#16a34a' },
  rejected: { bg: '#fee2e2', color: '#991b1b', border: '#fecaca', dot: '#dc2626' },
  closed: { bg: '#f1f5f9', color: '#475569', border: '#e2e8f0', dot: '#64748b' },
};

export default function EnquiryStatusBadge({ status }) {
  const { getLocalizedStatus } = useLanguage();
  const normalized = (status || 'pending').toLowerCase().replace(' ', '_');
  const config = STATUS_CONFIGS[normalized] || STATUS_CONFIGS.pending;
  const label = getLocalizedStatus(normalized);

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.35rem',
        backgroundColor: config.bg,
        color: config.color,
        border: `1px solid ${config.border}`,
        padding: '0.25rem 0.65rem',
        borderRadius: '16px',
        fontSize: '0.78rem',
        fontWeight: 700,
        textTransform: 'capitalize',
        letterSpacing: '0.01em',
      }}
    >
      <span
        style={{
          width: '6px',
          height: '6px',
          borderRadius: '50%',
          backgroundColor: config.dot,
        }}
      />
      <span>{label}</span>
    </span>
  );
}
