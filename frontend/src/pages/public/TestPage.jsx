import { useState } from 'react';
import { Link } from 'react-router-dom';
import { checkBackendHealth, checkDatabaseHealth } from '../../services/api';
import ApiStatus from '../../components/common/ApiStatus';
import { useLanguage } from '../../context/LanguageContext';
import { ArrowLeft, Play, CheckCircle2, XCircle, Code2 } from 'lucide-react';

export default function TestPage() {
  const { t } = useLanguage();
  const [healthResult, setHealthResult] = useState(null);
  const [dbResult, setDbResult] = useState(null);
  const [loadingHealth, setLoadingHealth] = useState(false);
  const [loadingDb, setLoadingDb] = useState(false);

  const runHealthTest = async () => {
    setLoadingHealth(true);
    try {
      const res = await checkBackendHealth();
      setHealthResult({ success: true, data: res });
    } catch (err) {
      setHealthResult({ success: false, data: err });
    } finally {
      setLoadingHealth(false);
    }
  };

  const runDbTest = async () => {
    setLoadingDb(true);
    try {
      const res = await checkDatabaseHealth();
      setDbResult({ success: true, data: res });
    } catch (err) {
      setDbResult({ success: false, data: err.data || err });
    } finally {
      setLoadingDb(false);
    }
  };

  return (
    <div style={{ maxWidth: '960px', margin: '0 auto', padding: '2rem 1rem' }}>
      <div style={{ marginBottom: '1.5rem' }}>
        <Link
          to="/"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            color: '#b45309',
            textDecoration: 'none',
            fontSize: '0.9rem',
            fontWeight: 600,
          }}
        >
          <ArrowLeft size={16} /> {t('backToHome')}
        </Link>
      </div>

      <header style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.85rem', color: '#1e293b', marginBottom: '0.5rem' }}>
          {t('diagnosticsBenchTitle')}
        </h1>
        <p style={{ color: '#64748b', fontSize: '0.95rem', margin: 0 }}>
          {t('diagnosticsBenchSub')}
        </p>
      </header>

      {/* Embedded Status Widget */}
      <ApiStatus />

      {/* Manual Interactive Test Calls */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '1.5rem',
          marginTop: '2rem',
        }}
      >
        {/* Test 1: Flask /api/health */}
        <div style={testBoxStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#1e293b' }}>
              {t('test1Title')}
            </h3>
            <button
              onClick={runHealthTest}
              disabled={loadingHealth}
              style={actionBtnStyle}
            >
              <Play size={14} /> {loadingHealth ? t('callingTest') : t('executeTestBtn')}
            </button>
          </div>
          <p style={{ fontSize: '0.82rem', color: '#64748b', margin: '0 0 1rem 0' }}>
            {t('test1Desc')}
          </p>
          {healthResult && (
            <div style={jsonResultBox(healthResult.success)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.4rem', fontWeight: 600, fontSize: '0.85rem' }}>
                {healthResult.success ? <CheckCircle2 size={16} color="#15803d" /> : <XCircle size={16} color="#b91c1c" />}
                {healthResult.success ? t('testPassed') : t('testFailed')}
              </div>
              <pre style={preCodeStyle}>{JSON.stringify(healthResult.data, null, 2)}</pre>
            </div>
          )}
        </div>

        {/* Test 2: PostgreSQL /api/db-health */}
        <div style={testBoxStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#1e293b' }}>
              {t('test2Title')}
            </h3>
            <button
              onClick={runDbTest}
              disabled={loadingDb}
              style={actionBtnStyle}
            >
              <Play size={14} /> {loadingDb ? t('callingTest') : t('executeTestBtn')}
            </button>
          </div>
          <p style={{ fontSize: '0.82rem', color: '#64748b', margin: '0 0 1rem 0' }}>
            {t('test2Desc')}
          </p>
          {dbResult && (
            <div style={jsonResultBox(dbResult.success)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.4rem', fontWeight: 600, fontSize: '0.85rem' }}>
                {dbResult.success ? <CheckCircle2 size={16} color="#15803d" /> : <XCircle size={16} color="#b91c1c" />}
                {dbResult.success ? t('testPassed') : t('testFailed')}
              </div>
              <pre style={preCodeStyle}>{JSON.stringify(dbResult.data, null, 2)}</pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const testBoxStyle = {
  backgroundColor: '#ffffff',
  borderRadius: '12px',
  border: '1px solid #e2e8f0',
  padding: '1.25rem',
  boxShadow: '0 2px 4px rgba(0,0,0,0.03)',
};

const actionBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.35rem',
  backgroundColor: '#b45309',
  color: '#ffffff',
  border: 'none',
  padding: '0.45rem 0.9rem',
  borderRadius: '6px',
  fontSize: '0.82rem',
  fontWeight: 600,
  cursor: 'pointer',
};

const jsonResultBox = (success) => ({
  backgroundColor: success ? '#f0fdf4' : '#fef2f2',
  border: `1px solid ${success ? '#bbf7d0' : '#fecaca'}`,
  borderRadius: '8px',
  padding: '0.75rem',
  marginTop: '0.75rem',
});

const preCodeStyle = {
  margin: 0,
  fontFamily: 'monospace',
  fontSize: '0.78rem',
  color: '#334155',
  overflowX: 'auto',
  maxHeight: '220px',
};
