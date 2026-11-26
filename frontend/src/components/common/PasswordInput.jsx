import { useState } from 'react';
import { Lock, Eye, EyeOff, AlertCircle } from 'lucide-react';

export default function PasswordInput({
  label = 'Password',
  name = 'password',
  value,
  onChange,
  placeholder = '••••••••',
  error = '',
  hint = '',
  required = true,
  disabled = false,
  className = '',
  ...props
}) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div style={{ marginBottom: '1.25rem' }} className={className}>
      {label && (
        <label
          htmlFor={name}
          style={{
            display: 'block',
            fontSize: '0.9rem',
            fontWeight: 600,
            color: '#334155',
            marginBottom: '0.4rem',
          }}
        >
          {label} {required && <span style={{ color: '#dc2626' }}>*</span>}
        </label>
      )}

      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <div
          style={{
            position: 'absolute',
            left: '0.85rem',
            color: '#94a3b8',
            display: 'flex',
            alignItems: 'center',
            pointerEvents: 'none',
          }}
        >
          <Lock size={18} />
        </div>

        <input
          id={name}
          name={name}
          type={showPassword ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          style={{
            width: '100%',
            padding: '0.75rem 2.5rem 0.75rem 2.5rem',
            fontSize: '0.95rem',
            borderRadius: '8px',
            border: `1.5px solid ${error ? '#ef4444' : '#cbd5e1'}`,
            backgroundColor: disabled ? '#f8fafc' : '#ffffff',
            color: '#1e293b',
            outline: 'none',
            boxSizing: 'border-box',
            transition: 'border-color 0.2s',
          }}
          onFocus={(e) => {
            if (!error) e.target.style.borderColor = '#b45309';
          }}
          onBlur={(e) => {
            if (!error) e.target.style.borderColor = '#cbd5e1';
          }}
          {...props}
        />

        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          style={{
            position: 'absolute',
            right: '0.75rem',
            background: 'none',
            border: 'none',
            color: '#64748b',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            padding: '0.25rem',
          }}
          title={showPassword ? 'Hide password' : 'Show password'}
        >
          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>

      {error ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.3rem',
            color: '#dc2626',
            fontSize: '0.8rem',
            marginTop: '0.35rem',
            fontWeight: 500,
          }}
        >
          <AlertCircle size={14} />
          <span>{error}</span>
        </div>
      ) : hint ? (
        <div style={{ color: '#64748b', fontSize: '0.78rem', marginTop: '0.3rem' }}>
          {hint}
        </div>
      ) : null}
    </div>
  );
}
