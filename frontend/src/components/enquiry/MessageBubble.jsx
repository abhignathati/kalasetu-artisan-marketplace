import { Check, CheckCheck } from 'lucide-react';

export default function MessageBubble({ message, isOwnMessage }) {
  const formattedTime = message.created_at
    ? new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';

  const formattedDate = message.created_at
    ? new Date(message.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' })
    : '';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: isOwnMessage ? 'flex-end' : 'flex-start',
        marginBottom: '1rem',
      }}
    >
      {/* Sender Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.4rem',
          fontSize: '0.75rem',
          color: '#64748b',
          marginBottom: '0.25rem',
          padding: '0 0.25rem',
        }}
      >
        <span style={{ fontWeight: 600, color: isOwnMessage ? '#b45309' : '#334155' }}>
          {isOwnMessage ? 'You' : message.sender_name || 'Participant'}
        </span>
        <span
          style={{
            backgroundColor: message.sender_role === 'artisan' ? '#fef3c7' : '#f1f5f9',
            color: message.sender_role === 'artisan' ? '#92400e' : '#475569',
            padding: '0.1rem 0.4rem',
            borderRadius: '4px',
            fontSize: '0.7rem',
            fontWeight: 700,
            textTransform: 'uppercase',
          }}
        >
          {message.sender_role}
        </span>
        <span>•</span>
        <span>{formattedDate} {formattedTime}</span>
      </div>

      {/* Bubble Container */}
      <div
        style={{
          maxWidth: '80%',
          backgroundColor: isOwnMessage ? '#b45309' : '#ffffff',
          color: isOwnMessage ? '#ffffff' : '#1e293b',
          borderRadius: isOwnMessage ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
          padding: '0.85rem 1.15rem',
          boxShadow: isOwnMessage
            ? '0 2px 6px rgba(180, 83, 9, 0.2)'
            : '0 2px 5px rgba(0, 0, 0, 0.04)',
          border: isOwnMessage ? 'none' : '1px solid #e2e8f0',
          fontSize: '0.92rem',
          lineHeight: 1.5,
          wordBreak: 'break-word',
          whiteSpace: 'pre-wrap',
        }}
      >
        {message.message}
      </div>

      {/* Read Status for Outgoing Messages */}
      {isOwnMessage && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', fontSize: '0.7rem', color: '#94a3b8', marginTop: '0.2rem', paddingRight: '0.25rem' }}>
          {message.is_read ? (
            <>
              <CheckCheck size={13} color="#15803d" />
              <span style={{ color: '#15803d' }}>Read</span>
            </>
          ) : (
            <>
              <Check size={13} color="#94a3b8" />
              <span>Delivered</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
