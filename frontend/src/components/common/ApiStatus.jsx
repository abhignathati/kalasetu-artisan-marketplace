import { useState, useEffect, useCallback } from 'react';
import { checkBackendHealth, checkDatabaseHealth } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { Server, Database, CheckCircle2, XCircle, RefreshCw, AlertCircle } from 'lucide-react';

export default function ApiStatus({ className = '' }) {
  const { t } = useLanguage();
  const [backendState, setBackendState] = useState({
    loading: true,
    data: null,
    error: null,
  });

  const [dbState, setDbState] = useState({
    loading: true,
    data: null,
    error: null,
  });

  const [lastChecked, setLastChecked] = useState(null);

  const fetchStatus = useCallback(async () => {
    setBackendState((prev) => ({ ...prev, loading: true, error: null }));
    setDbState((prev) => ({ ...prev, loading: true, error: null }));

    // 1. Check Flask Backend
    try {
      const backendRes = await checkBackendHealth();
      setBackendState({
        loading: false,
        data: backendRes,
        error: null,
      });
    } catch (err) {
      setBackendState({
        loading: false,
        data: null,
        error: err.isNetworkError
          ? 'Backend service is currently unreachable. Please verify the API server is running and reachable.'
          : err.message || 'Backend returned an error.',
      });
    }

    // 2. Check PostgreSQL Database
    try {
      const dbRes = await checkDatabaseHealth();
      setDbState({
        loading: false,
        data: dbRes,
        error: null,
      });
    } catch (err) {
      const details = err.data?.details || err.data?.error || err.message;
      setDbState({
        loading: false,
        data: err.data || null,
        error: details || 'Database unreachable.',
      });
    }

    setLastChecked(new Date().toLocaleTimeString());
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const isAllHealthy =
    backendState.data?.status === 'healthy' && dbState.data?.database === 'connected';

  return (
    <div
      style={{
        border: '1px solid #e2e8f0',
        borderRadius: '12px',
        padding: '1.5rem',
        background: '#ffffff',
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
        maxWidth: '700px',
        margin: '1.5rem auto',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
      className={className}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.25rem',
          borderBottom: '1px solid #f1f5f9',
          paddingBottom: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <h3 style={{ margin: 0, fontSize: '1.15rem', color: '#1e293b' }}>
            {t('systemStatusTitle')}
          </h3>
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              padding: '0.2rem 0.55rem',
              borderRadius: '9999px',
              backgroundColor: isAllHealthy ? '#dcfce7' : '#fee2e2',
              color: isAllHealthy ? '#166534' : '#991b1b',
            }}
          >
            {isAllHealthy ? t('onlineAndLinked') : t('attentionNeeded')}
          </span>
        </div>

        <button
          onClick={fetchStatus}
          disabled={backendState.loading || dbState.loading}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.45rem 0.85rem',
            borderRadius: '6px',
            border: '1px solid #cbd5e1',
            background: '#f8fafc',
            color: '#334155',
            cursor: 'pointer',
            fontSize: '0.85rem',
            fontWeight: 500,
            transition: 'background 0.2s',
          }}
          title={t('refreshStatusBtn')}
        >
          <RefreshCw
            size={14}
            style={{
              animation:
                backendState.loading || dbState.loading
                  ? 'spin 1s linear infinite'
                  : 'none',
            }}
          />
          {backendState.loading || dbState.loading ? t('checkingStatus') : t('refresh')}
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '1rem',
        }}
      >
        {/* Backend Card */}
        <div
          style={{
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            padding: '1rem',
            backgroundColor: '#fafaf9',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '0.5rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Server size={18} color="#b45309" />
              <strong style={{ fontSize: '0.95rem', color: '#334155' }}>
                {t('backendServiceLabel')}
              </strong>
            </div>
            {backendState.loading ? (
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>{t('checkingStatus')}</span>
            ) : backendState.data?.status === 'healthy' ? (
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  color: '#15803d',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                }}
              >
                <CheckCircle2 size={16} /> {t('healthy')}
              </span>
            ) : (
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  color: '#b91c1c',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                }}
              >
                <XCircle size={16} /> {t('offline')}
              </span>
            )}
          </div>

          <div style={{ fontSize: '0.82rem', color: '#475569' }}>
            {backendState.data ? (
              <>
                <div>Endpoint: <code>/api/health</code> (200 OK)</div>
                <div>Service: {backendState.data.service}</div>
                <div>Uptime: {backendState.data.uptime_seconds}s</div>
              </>
            ) : backendState.error ? (
              <div style={{ color: '#b91c1c', marginTop: '0.25rem' }}>
                {backendState.error}
              </div>
            ) : null}
          </div>
        </div>

        {/* Database Card */}
        <div
          style={{
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            padding: '1rem',
            backgroundColor: '#fafaf9',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '0.5rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Database size={18} color="#0284c7" />
              <strong style={{ fontSize: '0.95rem', color: '#334155' }}>
                {t('databaseServiceLabel')}
              </strong>
            </div>
            {dbState.loading ? (
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>{t('checkingStatus')}</span>
            ) : dbState.data?.database === 'connected' ? (
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  color: '#15803d',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                }}
              >
                <CheckCircle2 size={16} /> {t('connected')}
              </span>
            ) : (
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  color: '#b91c1c',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                }}
              >
                <AlertCircle size={16} /> {t('disconnected')}
              </span>
            )}
          </div>

          <div style={{ fontSize: '0.82rem', color: '#475569' }}>
            {dbState.data?.database === 'connected' ? (
              <>
                <div>Database: <code>{dbState.data.database_name}</code></div>
                <div>Query Latency: {dbState.data.query_latency_ms} ms</div>
                <div>Status: Query execution verified</div>
              </>
            ) : dbState.error ? (
              <div style={{ color: '#b91c1c', marginTop: '0.25rem' }}>
                <div>{dbState.error}</div>
                {dbState.data?.hint && (
                  <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
                    Tip: {dbState.data.hint}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {lastChecked && (
        <div
          style={{
            marginTop: '1rem',
            textAlign: 'right',
            fontSize: '0.75rem',
            color: '#94a3b8',
          }}
        >
          {t('lastCheckedLabel')}: {lastChecked}
        </div>
      )}
    </div>
  );
}
