import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import {
  Clock,
  CheckCircle2,
  Hammer,
  Package,
  Truck,
  CheckCheck,
  XCircle,
  AlertCircle,
} from 'lucide-react';

const STATUS_CONFIGS = {
  placed: {
    bg: '#FEF3C7',
    text: '#92400E',
    border: '#FDE68A',
    icon: Clock,
  },
  confirmed: {
    bg: '#DBEAFE',
    text: '#1E40AF',
    border: '#BFDBFE',
    icon: CheckCircle2,
  },
  processing: {
    bg: '#E0E7FF',
    text: '#3730A3',
    border: '#C7D2FE',
    icon: Hammer,
  },
  ready_to_ship: {
    bg: '#F3E8FF',
    text: '#6B21A8',
    border: '#E9D5FF',
    icon: Package,
  },
  shipped: {
    bg: '#CFFAFE',
    text: '#155E75',
    border: '#A5F3FC',
    icon: Truck,
  },
  delivered: {
    bg: '#DCFCE7',
    text: '#15803D',
    border: '#BBF7D0',
    icon: CheckCheck,
  },
  cancelled: {
    bg: '#FEE2E2',
    text: '#991B1B',
    border: '#FECACA',
    icon: XCircle,
  },
  rejected: {
    bg: '#F1F5F9',
    text: '#475569',
    border: '#CBD5E1',
    icon: AlertCircle,
  },
};

export default function OrderStatusBadge({ status, style = {} }) {
  const { getLocalizedStatus } = useLanguage();
  const normalized = (status || 'placed').toLowerCase().replace(' ', '_');
  const config = STATUS_CONFIGS[normalized] || STATUS_CONFIGS.placed;
  const Icon = config.icon;

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.35rem',
        padding: '0.25rem 0.65rem',
        borderRadius: '9999px',
        fontSize: '0.75rem',
        fontWeight: 700,
        backgroundColor: config.bg,
        color: config.text,
        border: `1px solid ${config.border}`,
        boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)',
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      <Icon size={12} strokeWidth={2.5} />
      <span>{getLocalizedStatus(normalized)}</span>
    </span>
  );
}
