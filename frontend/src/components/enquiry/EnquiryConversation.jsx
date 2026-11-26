import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import {
  sendEnquiryMessage,
  updateEnquiryStatus,
  getProductImageUrl,
} from '../../services/api';
import EnquiryStatusBadge from './EnquiryStatusBadge';
import MessageBubble from './MessageBubble';
import {
  Send,
  CheckCircle,
  XCircle,
  MessageSquare,
  AlertCircle,
  Archive,
  RefreshCw,
  ExternalLink,
  Tag,
  Clock,
  Loader2,
} from 'lucide-react';

export default function EnquiryConversation({ enquiry, onStatusChange, onNewMessage }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const messagesEndRef = useRef(null);

  const [replyText, setReplyText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState(null);
  const [statusLoadingType, setStatusLoadingType] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null);
  const [statusError, setStatusError] = useState(null);

  const isArtisan = user?.role === 'artisan' || String(enquiry.artisan_id) === String(user?.id);
  const isClosed = (enquiry.status || '').toLowerCase() === 'closed';

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [enquiry.messages]);

  // Handle Send Reply
  const handleSendReply = async (e) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed) return;
    if (trimmed.length > 5000) {
      setSendError(t('messageLengthError'));
      return;
    }

    setIsSending(true);
    setSendError(null);
    try {
      const res = await sendEnquiryMessage(enquiry.id, trimmed);
      if (res.status === 'success') {
        setReplyText('');
        if (onNewMessage) onNewMessage(res.data, res.enquiry_status);
      } else {
        setSendError(res.message || 'Failed to send reply');
      }
    } catch (err) {
      setSendError(err.response?.data?.message || err.message || 'Error delivering message');
    } finally {
      setIsSending(false);
    }
  };

  // Handle Status Update
  const handleUpdateStatus = async (newStatus, notes = '') => {
    if (statusLoadingType) return;
    setStatusLoadingType(newStatus);
    setStatusMessage(null);
    setStatusError(null);
    try {
      const res = await updateEnquiryStatus(enquiry.id, newStatus, notes);
      if (res.status === 'success') {
        const displayLabel = newStatus.charAt(0).toUpperCase() + newStatus.slice(1).replace('_', ' ');
        setStatusMessage(t('statusUpdatedSuccess') || `Inquiry marked as ${displayLabel}`);
        if (onStatusChange) onStatusChange(res.enquiry);
      } else {
        setStatusError(res.message || 'Failed to update status');
      }
    } catch (err) {
      setStatusError(err.response?.data?.message || err.response?.data?.error || err.message || 'Failed to update status');
    } finally {
      setStatusLoadingType(null);
    }
  };

  const productImageUrl = enquiry.product?.image_url
    ? getProductImageUrl(enquiry.product.image_url)
    : null;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        border: '1px solid #e2e8f0',
        overflow: 'hidden',
        boxShadow: '0 4px 12px rgba(0,0,0,0.03)',
      }}
    >
      {/* Conversation Top Header */}
      <div
        style={{
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid #f1f5f9',
          backgroundColor: '#fafaf9',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: '1rem',
            marginBottom: '0.75rem',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#1e293b', margin: 0 }}>
                {isArtisan
                  ? t('conversationWithBuyer', { name: enquiry.buyer?.full_name || enquiry.buyer_name || 'Buyer' })
                  : t('conversationWithArtisan', { name: enquiry.artisan?.full_name || 'Artisan' })}
              </h2>
              <EnquiryStatusBadge status={enquiry.status} />
            </div>
            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
              {enquiry.subject || 'Craft Commission & Order Inquiry'}
            </span>
          </div>

          {/* Action Buttons */}
          {!isClosed && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              {isArtisan ? (
                <>
                  <button
                    type="button"
                    disabled={Boolean(statusLoadingType)}
                    onClick={() => handleUpdateStatus('accepted')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      backgroundColor: '#dcfce7',
                      color: '#166534',
                      border: '1px solid #bbf7d0',
                      padding: '0.45rem 0.85rem',
                      borderRadius: '8px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: statusLoadingType ? 'not-allowed' : 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {statusLoadingType === 'accepted' ? (
                      <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
                    ) : (
                      <CheckCircle size={13} />
                    )}
                    <span>{t('acceptEnquiryBtn') || 'Accept Inquiry'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(statusLoadingType)}
                    onClick={() => handleUpdateStatus('rejected')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      backgroundColor: '#fee2e2',
                      color: '#991b1b',
                      border: '1px solid #fecaca',
                      padding: '0.45rem 0.85rem',
                      borderRadius: '8px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: statusLoadingType ? 'not-allowed' : 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {statusLoadingType === 'rejected' ? (
                      <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
                    ) : (
                      <XCircle size={13} />
                    )}
                    <span>{t('rejectEnquiryBtn') || 'Decline Inquiry'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(statusLoadingType)}
                    onClick={() => handleUpdateStatus('closed')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      backgroundColor: '#f1f5f9',
                      color: '#475569',
                      border: '1px solid #cbd5e1',
                      padding: '0.45rem 0.85rem',
                      borderRadius: '8px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: statusLoadingType ? 'not-allowed' : 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {statusLoadingType === 'closed' ? (
                      <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
                    ) : (
                      <Archive size={13} />
                    )}
                    <span>{t('closeEnquiryBtn') || 'Close Inquiry'}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={Boolean(statusLoadingType)}
                  onClick={() => handleUpdateStatus('closed')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    backgroundColor: '#f1f5f9',
                    color: '#475569',
                    border: '1px solid #cbd5e1',
                    padding: '0.45rem 0.85rem',
                    borderRadius: '8px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: statusLoadingType ? 'not-allowed' : 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {statusLoadingType === 'closed' ? (
                    <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
                  ) : (
                    <Archive size={13} />
                  )}
                  <span>{t('closeEnquiryBtn') || 'Close Inquiry'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Status Message Notification Banner */}
        {statusMessage && (
          <div
            style={{
              marginBottom: '0.75rem',
              padding: '0.55rem 0.85rem',
              backgroundColor: '#f0fdf4',
              border: '1px solid #bbf7d0',
              borderRadius: '8px',
              color: '#15803d',
              fontSize: '0.82rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <CheckCircle size={15} />
              <span>{statusMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              style={{ background: 'none', border: 'none', color: '#15803d', cursor: 'pointer', padding: 0 }}
            >
              ✕
            </button>
          </div>
        )}

        {/* Status Error Banner */}
        {statusError && (
          <div
            style={{
              marginBottom: '0.75rem',
              padding: '0.55rem 0.85rem',
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '8px',
              color: '#991b1b',
              fontSize: '0.82rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <AlertCircle size={15} />
              <span>{statusError}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusError(null)}
              style={{ background: 'none', border: 'none', color: '#991b1b', cursor: 'pointer', padding: 0 }}
            >
              ✕
            </button>
          </div>
        )}

        {/* Product Reference Card */}
        {enquiry.product && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: '#ffffff',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              padding: '0.5rem 0.75rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              {productImageUrl ? (
                <img
                  src={productImageUrl}
                  alt={enquiry.product.title}
                  style={{ width: '38px', height: '38px', borderRadius: '6px', objectFit: 'cover' }}
                />
              ) : (
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '6px',
                    backgroundColor: '#fef3c7',
                    color: '#b45309',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Tag size={18} />
                </div>
              )}
              <div>
                <strong style={{ display: 'block', fontSize: '0.85rem', color: '#1e293b' }}>
                  {enquiry.product.title}
                </strong>
                <span style={{ fontSize: '0.78rem', color: '#b45309', fontWeight: 700 }}>
                  {enquiry.product.price ? `₹${enquiry.product.price.toLocaleString('en-IN')}` : ''}
                </span>
              </div>
            </div>

            <Link
              to={`/products/${enquiry.product.id}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                fontSize: '0.78rem',
                color: '#64748b',
                textDecoration: 'none',
                fontWeight: 600,
              }}
            >
              <span>View Craft</span>
              <ExternalLink size={12} />
            </Link>
          </div>
        )}
      </div>

      {/* Messages Thread Container */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          padding: '1.25rem 1.5rem',
          backgroundColor: '#fafaf9',
        }}
      >
        {/* Original Inquiry Card */}
        <div
          style={{
            backgroundColor: '#fffbeb',
            border: '1px solid #fef3c7',
            borderRadius: '12px',
            padding: '1rem',
            marginBottom: '1.5rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#b45309', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem', textTransform: 'uppercase' }}>
            <MessageSquare size={13} />
            <span>{t('originalInquiryMessage')}</span>
          </div>
          <p style={{ margin: 0, fontSize: '0.88rem', color: '#78350f', lineHeight: 1.5, fontStyle: 'italic' }}>
            "{enquiry.message}"
          </p>
        </div>

        {/* Chronological Messages */}
        {enquiry.messages && enquiry.messages.length > 0 ? (
          enquiry.messages.map((msg) => {
            const isOwn = String(msg.sender_id) === String(user?.id);
            return <MessageBubble key={msg.id} message={msg} isOwnMessage={isOwn} />;
          })
        ) : (
          <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem', padding: '1rem' }}>
            No replies in this thread yet.
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Reply Input Box */}
      <div
        style={{
          padding: '1rem 1.25rem',
          borderTop: '1px solid #e2e8f0',
          backgroundColor: '#ffffff',
          flexShrink: 0,
        }}
      >
        {sendError && (
          <div
            style={{
              backgroundColor: '#fef2f2',
              color: '#991b1b',
              padding: '0.5rem 0.75rem',
              borderRadius: '6px',
              fontSize: '0.82rem',
              marginBottom: '0.75rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <AlertCircle size={14} />
            <span>{sendError}</span>
          </div>
        )}

        {isClosed ? (
          <div
            style={{
              textAlign: 'center',
              padding: '0.75rem',
              backgroundColor: '#f1f5f9',
              borderRadius: '8px',
              color: '#64748b',
              fontSize: '0.85rem',
              fontWeight: 600,
            }}
          >
            This inquiry is closed. You can no longer send replies.
          </div>
        ) : (
          <form onSubmit={handleSendReply}>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-end' }}>
              <textarea
                rows={2}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={t('replyInputPlaceholder')}
                disabled={isSending}
                style={{
                  flex: 1,
                  boxSizing: 'border-box',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.88rem',
                  color: '#1e293b',
                  outline: 'none',
                  resize: 'none',
                  fontFamily: 'inherit',
                }}
              />

              <button
                type="submit"
                disabled={isSending || !replyText.trim()}
                style={{
                  backgroundColor: isSending || !replyText.trim() ? '#cbd5e1' : '#b45309',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '0.65rem 1.25rem',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: isSending || !replyText.trim() ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  height: '42px',
                  transition: 'background-color 0.15s ease',
                }}
              >
                <Send size={15} />
                <span>{isSending ? t('sendingMessage') : t('sendMessageBtn')}</span>
              </button>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
              <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                {replyText.length} / 5000
              </span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
