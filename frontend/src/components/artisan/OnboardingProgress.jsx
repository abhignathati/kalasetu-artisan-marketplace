import { Check, User, MapPin, Sparkles } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export default function OnboardingProgress({ currentStep = 1, onStepClick }) {
  const { t } = useLanguage();

  const steps = [
    { number: 1, title: t('step1'), icon: <User size={16} /> },
    { number: 2, title: t('step2'), icon: <MapPin size={16} /> },
    { number: 3, title: t('step3'), icon: <Sparkles size={16} /> },
  ];

  return (
    <div style={{ maxWidth: '650px', margin: '0 auto 2rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          position: 'relative',
        }}
      >
        {/* Background track line */}
        <div
          style={{
            position: 'absolute',
            top: '20px',
            left: '30px',
            right: '30px',
            height: '3px',
            backgroundColor: '#e2e8f0',
            zIndex: 0,
          }}
        />

        {/* Active progress fill */}
        <div
          style={{
            position: 'absolute',
            top: '20px',
            left: '30px',
            width: `${((currentStep - 1) / (steps.length - 1)) * 100}%`,
            height: '3px',
            backgroundColor: '#b45309',
            zIndex: 1,
            transition: 'width 0.3s ease',
          }}
        />

        {steps.map((step) => {
          const isDone = currentStep > step.number;
          const isCurrent = currentStep === step.number;

          return (
            <div
              key={step.number}
              onClick={() => onStepClick && onStepClick(step.number)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                zIndex: 2,
                cursor: onStepClick ? 'pointer' : 'default',
              }}
            >
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  backgroundColor: isDone ? '#15803d' : isCurrent ? '#b45309' : '#ffffff',
                  color: isDone || isCurrent ? '#ffffff' : '#64748b',
                  border: `2px solid ${isDone ? '#15803d' : isCurrent ? '#b45309' : '#cbd5e1'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  boxShadow: isCurrent ? '0 0 0 4px #fef3c7' : 'none',
                  transition: 'all 0.2s ease',
                }}
              >
                {isDone ? <Check size={20} /> : step.icon}
              </div>

              <span
                style={{
                  fontSize: '0.8rem',
                  marginTop: '0.5rem',
                  fontWeight: isCurrent ? 700 : 500,
                  color: isCurrent ? '#78350f' : isDone ? '#15803d' : '#64748b',
                  textAlign: 'center',
                }}
              >
                {step.title}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
