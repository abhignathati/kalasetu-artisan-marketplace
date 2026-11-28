import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  Search,
  Filter,
  RefreshCw,
  Eye,
  AlertTriangle,
  X,
  Clock,
  Shield,
} from 'lucide-react';
import { getAdminEnquiries, getAdminEnquiryDetails } from '../../services/api';
import { AdminStatusBadge } from '../../components/admin/AdminStatusBadge';
import { useLanguage } from '../../context/LanguageContext';

export const AdminEnquiriesPage = () => {
  const { t } = useLanguage();

  const [enquiries, setEnquiries] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [perPage] = useState(15);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const fetchEnquiries = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = {
        page,
        per_page: perPage,
        search: search.trim() || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
      };
      const res = await getAdminEnquiries(params);
      setEnquiries(res.enquiries || []);
      setTotal(res.total || 0);
      setPages(res.pages || 1);
    } catch (err) {
      setError(err?.message || err?.data?.message || 'Failed to load inquiries.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEnquiries();
  }, [page, statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchEnquiries();
  };

  const handleViewDetails = async (enquiryId) => {
    try {
      setDetailsLoading(true);
      const res = await getAdminEnquiryDetails(enquiryId);
      setSelectedEnquiry(res.enquiry);
    } catch (err) {
      setError(err?.message || err?.data?.message || 'Failed to load inquiry details.');
    } finally {
      setDetailsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-xl border border-amber-100 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <MessageSquare className="w-6 h-6 text-[#C85A32]" />
            <h1 className="text-xl font-bold text-[#1B365D]">{t('adminNavEnquiries')}</h1>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Oversee buyer-artisan communications, track response rates, and protect patron safety ({total} inquiries).
          </p>
        </div>

        {/* Search */}
        <form onSubmit={handleSearchSubmit} className="flex items-center space-x-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subject, buyer name..."
              className="pl-9 pr-3 py-1.5 text-xs rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#C85A32] w-56 sm:w-64"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 bg-[#1B365D] text-white text-xs font-semibold rounded-lg hover:bg-[#1B365D]/90"
          >
            {t('search')}
          </button>
          <button
            type="button"
            onClick={fetchEnquiries}
            className="p-1.5 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200"
            title={t('refresh')}
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-3 bg-white p-4 rounded-xl border border-amber-100/60 shadow-xs text-xs">
        <span className="font-semibold text-gray-600 flex items-center space-x-1">
          <Filter className="w-3.5 h-3.5" />
          <span>Status Filter:</span>
        </span>

        <div className="flex items-center space-x-1 bg-gray-50 p-1 rounded-lg border border-gray-200 flex-wrap">
          {[
            { val: 'all', label: 'All Inquiries' },
            { val: 'pending', label: 'Pending / Open' },
            { val: 'responded', label: 'Responded' },
            { val: 'in_discussion', label: 'In Discussion' },
            { val: 'accepted', label: 'Accepted' },
            { val: 'rejected', label: 'Rejected' },
            { val: 'closed', label: 'Closed' },
          ].map((st) => (
            <button
              key={st.val}
              onClick={() => {
                setStatusFilter(st.val);
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded font-medium ${
                statusFilter === st.val
                  ? 'bg-[#1B365D] text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {st.label}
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

      {/* Enquiries Table */}
      <div className="bg-white rounded-xl border border-amber-100 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center space-y-2">
            <RefreshCw className="w-6 h-6 text-[#C85A32] animate-spin mx-auto" />
            <p className="text-xs text-gray-500">{t('loading')}</p>
          </div>
        ) : enquiries.length === 0 ? (
          <div className="p-12 text-center text-gray-500 text-xs">
            No buyer inquiries found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-amber-50/50 text-[#1B365D] uppercase text-[11px] font-semibold border-b border-amber-100">
                <tr>
                  <th className="px-4 py-3">Inquiry Topic / Subject</th>
                  <th className="px-4 py-3">Inquiring Patron</th>
                  <th className="px-4 py-3">Artisan Contacted</th>
                  <th className="px-4 py-3">Thread Count</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Initiated On</th>
                  <th className="px-4 py-3 text-right">Oversight</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {enquiries.map((e) => (
                  <tr key={e.id} className="hover:bg-amber-50/20 transition-colors">
                    <td className="px-4 py-3 font-semibold text-gray-900 truncate max-w-xs">
                      {e.subject || 'Craft Inquiry'}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-gray-900">{e.buyer_name || e.buyer?.full_name || 'Buyer'}</p>
                      <p className="text-gray-400 text-[11px]">{e.buyer_email || e.buyer?.email}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-800">
                      {e.artisan?.full_name || 'Artisan Workshop'}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {e.message_count ?? 1} message(s)
                    </td>
                    <td className="px-4 py-3">
                      <AdminStatusBadge status={e.status} />
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {e.created_at ? new Date(e.created_at).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleViewDetails(e.id)}
                        className="p-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded transition-colors"
                        title="View Oversight Details"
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
              Page {page} of {pages} ({total} inquiries)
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

      {/* Inquiry Oversight Modal */}
      {selectedEnquiry && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-amber-100">
            <div className="flex items-center justify-between border-b pb-3 border-gray-100">
              <div className="flex items-center space-x-2">
                <Shield className="w-5 h-5 text-[#C85A32]" />
                <h3 className="font-bold text-base text-[#1B365D]">Inquiry Oversight Summary</h3>
              </div>
              <button onClick={() => setSelectedEnquiry(null)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3.5 bg-amber-50/40 rounded-lg border border-amber-100">
                <div>
                  <span className="text-gray-500">Inquiry Subject</span>
                  <p className="font-bold text-gray-900">{selectedEnquiry.subject || 'Craft Ingestion'}</p>
                </div>
                <div>
                  <span className="text-gray-500">Status</span>
                  <div>
                    <AdminStatusBadge status={selectedEnquiry.status} />
                  </div>
                </div>
                <div>
                  <span className="text-gray-500">Inquiring Buyer</span>
                  <p className="font-semibold text-gray-900">{selectedEnquiry.buyer_name || 'Buyer'}</p>
                </div>
                <div>
                  <span className="text-gray-500">Recipient Artisan</span>
                  <p className="font-semibold text-gray-900">{selectedEnquiry.artisan?.full_name || 'Artisan'}</p>
                </div>
              </div>

              <div className="p-3 bg-gray-50 rounded-lg text-gray-600 space-y-1">
                <span className="font-semibold text-gray-800 block">Initial Message Preview:</span>
                <p className="italic bg-white p-2.5 rounded border border-gray-200 text-gray-700">
                  "{selectedEnquiry.message || 'Customization inquiry'}"
                </p>
                <p className="text-[11px] text-gray-400">Total messages exchanged: {selectedEnquiry.message_count ?? 1}</p>
              </div>

              <p className="text-[11px] text-gray-400 italic">
                * Note: Platform policies protect user confidentiality. Direct messaging oversight is restricted to safety audits and harassment prevention.
              </p>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedEnquiry(null)}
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

export default AdminEnquiriesPage;
