import React from 'react';
import { Minus, Plus } from 'lucide-react';

export default function QuantitySelector({
  value = 1,
  onChange,
  max = 99,
  min = 1,
  disabled = false,
  style = {},
}) {
  const handleDecrement = () => {
    if (value > min) {
      onChange(value - 1);
    }
  };

  const handleIncrement = () => {
    if (value < max) {
      onChange(value + 1);
    }
  };

  const handleInputChange = (e) => {
    const parsed = parseInt(e.target.value, 10);
    if (isNaN(parsed)) {
      onChange(min);
    } else {
      const clamped = Math.max(min, Math.min(max, parsed));
      onChange(clamped);
    }
  };

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        borderRadius: '8px',
        border: '1px solid #CBD5E1',
        backgroundColor: '#FFFFFF',
        overflow: 'hidden',
        ...style,
      }}
    >
      <button
        type="button"
        onClick={handleDecrement}
        disabled={disabled || value <= min}
        aria-label="Decrease quantity"
        style={{
          border: 'none',
          backgroundColor: '#F8FAFC',
          color: value <= min ? '#CBD5E1' : '#475569',
          padding: '0.45rem 0.65rem',
          cursor: value <= min ? 'not-allowed' : 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Minus size={14} />
      </button>

      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={handleInputChange}
        disabled={disabled}
        aria-label="Order quantity"
        style={{
          width: '42px',
          textAlign: 'center',
          fontSize: '0.9rem',
          fontWeight: 700,
          color: '#1E293B',
          border: 'none',
          borderLeft: '1px solid #E2E8F0',
          borderRight: '1px solid #E2E8F0',
          padding: '0.35rem 0',
          outline: 'none',
          MozAppearance: 'textfield',
        }}
      />

      <button
        type="button"
        onClick={handleIncrement}
        disabled={disabled || value >= max}
        aria-label="Increase quantity"
        style={{
          border: 'none',
          backgroundColor: '#F8FAFC',
          color: value >= max ? '#CBD5E1' : '#475569',
          padding: '0.45rem 0.65rem',
          cursor: value >= max ? 'not-allowed' : 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Plus size={14} />
      </button>
    </div>
  );
}
