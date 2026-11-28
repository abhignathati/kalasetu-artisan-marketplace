import React, { useState, useEffect } from 'react';
import {
  FileText,
  Search,
  Filter,
  RefreshCw,
  Eye,
  AlertTriangle,
  X,
  Shield,
} from 'lucide-react';
import { getAdminAuditLogs } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';

export const AdminAuditLogsPage = () => {
  const { t } = useLanguage();

  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [perPage] = useState(20);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [actionFilter, setActionFilter] = useState('all');
  const [entityFilter, setEntityFilter] = useState('all');

  // Modal
  const [selectedLog, setSelectedLog] = useState(null);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = {
        page,
        per_page: perPage,
        action_type: actionFilter !== 'all' ? actionFilter : undefined,
        target_entity_type: entityFilter !== 'all' ? entityFilter : undefined,
      };
      const res = await getAdminAuditLogs(params);
      setLogs(res.logs || []);
      setTotal(res.total || 0);
      setPages(res.pages || 1);
    } catch (err) {
      setError(err?.message || err?.data?.message || 'Failed to load audit logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [page, actionFilter, entityFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-xl border border-amber-100 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <FileText className="w-6 h-6 text-[#C85A32]" />
            <h1 className="text-xl font-bold text-[#1B365D]">{t('adminNavAuditLogs')}</h1>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Immutable audit record of all administrative actions, account statuses, and catalog interventions ({total} events).
          </p>
        </div>

        <button
          onClick={fetchLogs}
          className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-50 text-[#1B365D] rounded-lg border border-amber-200 text-xs font-semibold hover:bg-amber-100 transition-colors w-fit"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{t('refresh')}</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center gap-3 bg-white p-4 rounded-xl border border-amber-100/60 shadow-xs text-xs">
        <span className="font-semibold text-gray-600 flex items-center space-x-1">
          <Filter className="w-3.5 h-3.5" />
          <span>Action Filter:</span>
        </span>

        <div className="flex items-center space-x-1 bg-gray-50 p-1 rounded-lg border border-gray-200 flex-wrap">
          {[
            { val: 'all', label: 'All Actions' },
            { val: 'user_activated', label: 'User Activated' },
            { val: 'user_deactivated', label: 'User Deactivated' },
            { val: 'artisan_verification_updated', label: 'Artisan Verified' },
            { val: 'product_moderated', label: 'Product Moderated' },
            { val: 'order_status_updated', label: 'Order Status Intervened' },
          ].map((act) => (
            <button
              key={act.val}
              onClick={() => {
                setActionFilter(act.val);
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded font-medium ${
                actionFilter === act.val
                  ? 'bg-[#1B365D] text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {act.label}
            </button>
          ))}
        </div>

        <span className="font-semibold text-gray-600 sm:ml-2">Entity:</span>
        <div className="flex items-center space-x-1 bg-gray-50 p-1 rounded-lg border border-gray-200 flex-wrap">
          {[
            { val: 'all', label: 'All' },
            { val: 'user', label: 'User' },
            { val: 'artisan', label: 'Artisan' },
            { val: 'product', label: 'Product' },
            { val: 'order', label: 'Order' },
          ].map((ent) => (
            <button
              key={ent.val}
              onClick={() => {
                setEntityFilter(ent.val);
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded font-medium ${
                entityFilter === ent.val
                  ? 'bg-[#C85A32] text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {ent.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center space-x-2">
          <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Audit Logs Table */}
      <div className="bg-white rounded-xl border border-amber-100 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center space-y-2">
            <RefreshCw className="w-6 h-6 text-[#C85A32] animate-spin mx-auto" />
            <p className="text-xs text-gray-500">{t('loading')}</p>
          </div>
        ) : logs.length === 0 ? (
          <div className="p-12 text-center text-gray-500 text-xs">
            No audit logs found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-amber-50/50 text-[#1B365D] uppercase text-[11px] font-semibold border-b border-amber-100">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Admin Officer</th>
                  <th className="px-4 py-3">Action Type</th>
                  <th className="px-4 py-3">Target Entity</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-amber-50/20 transition-colors">
                    <td className="px-4 py-3 text-gray-500 font-mono text-[11px]">
                      {log.created_at ? new Date(log.created_at).toLocaleString() : '—'}
                    </td>
                    <td className="px-4 py-3 font-semibold text-gray-900">
                      {log.admin_name || 'System Administrator'}
                    </td>
                    <td className="px-4 py-3 font-mono font-medium text-xs text-[#1B365D]">
                      <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-800 text-[11px]">
                        {log.action_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 capitalize text-gray-700">
                      <span className="font-semibold">{log.target_entity_type}</span>{' '}
                      <span className="text-[11px] text-gray-400 font-mono">
                        ({log.target_entity_id?.slice(0, 8)}...)
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-800 max-w-sm truncate">
                      {log.description}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => setSelectedLog(log)}
                        className="p-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded transition-colors"
                        title="View Full Metadata"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pages > 1 && (
          <div className="p-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-600">
            <span>
              Page {page} of {pages} ({total} audit events)
            </span>
            <div className="flex items-center space-x-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-2.5 py-1 rounded border border-gray-200 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                onClick={() => setPage((p) => Math.min(pages, p + 1))}
                disabled={page === pages}
                className="px-2.5 py-1 rounded border border-gray-200 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Audit Log Detail Modal */}
      {selectedLog && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-amber-100">
            <div className="flex items-center justify-between border-b pb-3 border-gray-100">
              <div className="flex items-center space-x-2">
                <Shield className="w-5 h-5 text-[#C85A32]" />
                <h3 className="font-bold text-base text-[#1B365D]">Audit Record Details</h3>
              </div>
              <button onClick={() => setSelectedLog(null)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 p-3 bg-amber-50/40 rounded-lg border border-amber-100">
                <div>
                  <span className="text-gray-500">Action Type</span>
                  <p className="font-bold text-gray-900">{selectedLog.action_type}</p>
                </div>
                <div>
                  <span className="text-gray-500">Target Entity</span>
                  <p className="font-bold capitalize text-[#1B365D]">{selectedLog.target_entity_type}</p>
                </div>
                <div>
                  <span className="text-gray-500">Admin</span>
                  <p className="font-medium text-gray-900">{selectedLog.admin_name}</p>
                </div>
                <div>
                  <span className="text-gray-500">Timestamp</span>
                  <p className="font-medium text-gray-900">
                    {selectedLog.created_at ? new Date(selectedLog.created_at).toLocaleString() : ''}
                  </p>
                </div>
              </div>

              <div>
                <span className="font-bold text-gray-800 block mb-1">Action Description</span>
                <p className="p-2.5 bg-gray-50 rounded border border-gray-200 text-gray-700">
                  {selectedLog.description}
                </p>
              </div>

              <div>
                <span className="font-bold text-gray-800 block mb-1">Action Metadata (JSON payload)</span>
                <pre className="p-3 bg-gray-900 text-emerald-400 rounded-lg font-mono text-[11px] overflow-x-auto max-h-40">
                  {JSON.stringify(selectedLog.metadata, null, 2)}
                </pre>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-4 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold"
              >
                {t('close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminAuditLogsPage;
