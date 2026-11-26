import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import {
  Check,
  Clock,
  Hammer,
  Package,
  Truck,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Calendar,
  MessageSquare,
} from 'lucide-react';

const STEPS = [
  { key: 'placed', labelKey: 'orderStatus_placed', icon: Clock },
  { key: 'confirmed', labelKey: 'orderStatus_confirmed', icon: CheckCircle2 },
  { key: 'processing', labelKey: 'orderStatus_processing', icon: Hammer },
  { key: 'ready_to_ship', labelKey: 'orderStatus_ready_to_ship', icon: Package },
  { key: 'shipped', labelKey: 'orderStatus_shipped', icon: Truck },
  { key: 'delivered', labelKey: 'orderStatus_delivered', icon: Check },
];

const STEP_INDEX_MAP = {
  placed: 0,
  confirmed: 1,
  processing: 2,
  ready_to_ship: 3,
  shipped: 4,
  delivered: 5,
};

export default function OrderTimeline({ currentStatus = 'placed', history = [], style = {} }) {
  const { t } = useLanguage();
  const normalized = (currentStatus || 'placed').toLowerCase().replace(' ', '_');
  const isCancelled = normalized === 'cancelled';
  const isRejected = normalized === 'rejected';
  const currentStepIdx = STEP_INDEX_MAP[normalized] !== undefined ? STEP_INDEX_MAP[normalized] : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', ...style }}>
      {/* Visual Stepper (for standard progression) */}
      {!isCancelled && !isRejected ? (
        <div style={{ padding: '0.75rem 0.5rem' }}>
          <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            {/* Background Track Line */}
            <div
              style={{
                position: 'absolute',
                top: '18px',
                left: '20px',
                right: '20px',
                height: '4px',
                backgroundColor: '#E2E8F0',
                zIndex: 0,
                borderRadius: '2px',
              }}
            />
            {/* Active Progress Track Line */}
            <div
              style={{
                position: 'absolute',
                top: '18px',
                left: '20px',
                width: `${Math.min(100, Math.max(0, (currentStepIdx / (STEPS.length - 1)) * 100))}%`,
                height: '4px',
                backgroundColor: '#B45309',
                zIndex: 0,
                borderRadius: '2px',
                transition: 'width 0.4s ease',
              }}
            />

            {STEPS.map((step, idx) => {
              const isCompleted = idx < currentStepIdx;
              const isCurrent = idx === currentStepIdx;
              const Icon = step.icon;

              const circleBg = isCompleted
                ? '#B45309'
                : isCurrent
                ? '#78350F'
                : '#F1F5F9';
              const circleColor = isCompleted || isCurrent ? '#FFFFFF' : '#94A3B8';
              const circleBorder = isCurrent ? '3px solid #FDE68A' : isCompleted ? 'none' : '2px solid #CBD5E1';

              return (
                <div
                  key={step.key}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    position: 'relative',
                    zIndex: 1,
                    minWidth: '54px',
                  }}
                >
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      backgroundColor: circleBg,
                      color: circleColor,
                      border: circleBorder,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: isCurrent ? '0 0 0 4px rgba(254, 240, 138, 0.5)' : 'none',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <Icon size={16} />
                  </div>
                  <span
                    style={{
                      marginTop: '0.5rem',
                      fontSize: '0.72rem',
                      textAlign: 'center',
                      fontWeight: isCurrent ? 800 : isCompleted ? 600 : 500,
                      color: isCurrent ? '#78350F' : isCompleted ? '#1E293B' : '#94A3B8',
                      maxWidth: '75px',
                      lineHeight: 1.25,
                    }}
                  >
                    {t(step.labelKey) || step.key}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div
          style={{
            padding: '1rem',
            borderRadius: '12px',
            border: isCancelled ? '1px solid #FECACA' : '1px solid #CBD5E1',
            backgroundColor: isCancelled ? '#FEF2F2' : '#F8FAFC',
            color: isCancelled ? '#991B1B' : '#334155',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
          }}
        >
          {isCancelled ? (
            <XCircle size={24} color="#DC2626" />
          ) : (
            <AlertCircle size={24} color="#64748B" />
          )}
          <div>
            <h4 style={{ margin: '0 0 0.2rem 0', fontSize: '0.92rem', fontWeight: 700 }}>
              {isCancelled ? 'Order Cancelled' : 'Order Declined / Rejected'}
            </h4>
            <p style={{ margin: 0, fontSize: '0.8rem', opacity: 0.9 }}>
              {isCancelled
                ? 'This order was cancelled. Reserved inventory was restored to available stock.'
                : 'This order was declined by the artisan. Reserved inventory was restored.'}
            </p>
          </div>
        </div>
      )}

      {/* History Log Timeline (if any entries exist) */}
      {history && history.length > 0 && (
        <div style={{ marginTop: '0.5rem' }}>
          <h5 style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em', margin: '0 0 0.75rem 0' }}>
            Status Log History
          </h5>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {history.map((h, i) => (
              <div
                key={h.id || i}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.75rem',
                  fontSize: '0.8rem',
                  color: '#475569',
                  backgroundColor: '#F8FAFC',
                  padding: '0.5rem 0.75rem',
                  borderRadius: '8px',
                  border: '1px solid #E2E8F0',
                }}
              >
                <div style={{ marginTop: '0.15rem' }}>
                  <Calendar size={13} color="#94A3B8" />
                </div>
                <div style={{ flex: 1 }}>
                  <span style={{ fontWeight: 700, color: '#1E293B', textTransform: 'capitalize' }}>
                    {h.new_status}
                  </span>
                  {h.notes && (
                    <span style={{ color: '#64748B', marginLeft: '0.4rem', fontStyle: 'italic' }}>
                      — "{h.notes}"
                    </span>
                  )}
                </div>
                <span style={{ fontSize: '0.72rem', color: '#94A3B8', whiteSpace: 'nowrap' }}>
                  {h.created_at ? new Date(h.created_at).toLocaleString() : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
