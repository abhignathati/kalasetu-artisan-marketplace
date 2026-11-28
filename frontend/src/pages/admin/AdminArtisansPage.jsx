import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  Search,
  Filter,
  RefreshCw,
  Eye,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  X,
  Award,
  MapPin,
} from 'lucide-react';
import { getAdminArtisans, getAdminArtisanDetails, updateAdminArtisanVerification } from '../../services/api';
import { AdminStatusBadge } from '../../components/admin/AdminStatusBadge';
import { useLanguage } from '../../context/LanguageContext';

export const AdminArtisansPage = () => {
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialVerification = searchParams.get('verification_status') || 'all';

  const [artisans, setArtisans] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [perPage] = useState(15);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [verificationFilter, setVerificationFilter] = useState(initialVerification);
  const [stateFilter, setStateFilter] = useState('');

  // Modals
  const [selectedArtisan, setSelectedArtisan] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [verifyModalArtisan, setVerifyModalArtisan] = useState(null);
  const [newVerificationStatus, setNewVerificationStatus] = useState('verified');
  const [moderationNotes, setModerationNotes] = useState('');
  const [actionInProgress, setActionInProgress] = useState(false);

  useEffect(() => {
    const paramVal = searchParams.get('verification_status') || 'all';
    if (paramVal !== verificationFilter) {
      setVerificationFilter(paramVal);
      setPage(1);
    }
  }, [searchParams]);

  const fetchArtisans = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = {
        page,
        per_page: perPage,
        search: search.trim() || undefined,
        verification_status: verificationFilter !== 'all' ? verificationFilter : undefined,
        state: stateFilter.trim() || undefined,
      };
      const res = await getAdminArtisans(params);
      setArtisans(res.artisans || []);
      setTotal(res.total || 0);
      setPages(res.pages || 1);
    } catch (err) {
      setError(err?.message || err?.data?.message || 'Failed to load artisans.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchArtisans();
  }, [page, verificationFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchArtisans();
  };

  const handleViewDetails = async (artisanId) => {
    try {
      setDetailsLoading(true);
      const res = await getAdminArtisanDetails(artisanId);
      setSelectedArtisan(res.artisan);
    } catch (err) {
      setError(err?.message || err?.data?.message || 'Failed to load artisan profile details.');
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleVerificationSubmit = async () => {
    if (!verifyModalArtisan) return;
    try {
      setActionInProgress(true);
      await updateAdminArtisanVerification(
        verifyModalArtisan.id,
        newVerificationStatus,
        moderationNotes
      );
      setVerifyModalArtisan(null);
      setModerationNotes('');
      fetchArtisans();
    } catch (err) {
      setError(err?.message || err?.data?.message || 'Failed to update verification status.');
      setVerifyModalArtisan(null);
    } finally {
      setActionInProgress(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-xl border border-amber-100 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-6 h-6 text-[#C85A32]" />
            <h1 className="text-xl font-bold text-[#1B365D]">{t('adminNavArtisans')}</h1>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Review craft mastery, verify regional lineage, and issue platform trust credentials ({total} artisans).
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
              placeholder="Search artisan, craft, state..."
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
            onClick={fetchArtisans}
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
          <span>{t('adminFilterVerification')}:</span>
        </span>

        <div className="flex items-center space-x-1 bg-gray-50 p-1 rounded-lg border border-gray-200">
          {[
            { val: 'all', label: 'All Status' },
            { val: 'verified', label: 'Verified' },
            { val: 'pending', label: 'Pending Review' },
            { val: 'unverified', label: 'Unverified' },
            { val: 'rejected', label: 'Rejected' },
          ].map((st) => (
            <button
              key={st.val}
              onClick={() => {
                setVerificationFilter(st.val);
                setPage(1);
                if (st.val === 'all') {
                  setSearchParams({});
                } else {
                  setSearchParams({ verification_status: st.val });
                }
              }}
              className={`px-2.5 py-1 rounded font-medium ${
                verificationFilter === st.val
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

      {/* Artisans Table */}
      <div className="bg-white rounded-xl border border-amber-100 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center space-y-2">
            <RefreshCw className="w-6 h-6 text-[#C85A32] animate-spin mx-auto" />
            <p className="text-xs text-gray-500">{t('loading')}</p>
          </div>
        ) : artisans.length === 0 ? (
          <div className="p-12 text-center text-gray-500 text-xs">
            No artisans found matching the specified filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-amber-50/50 text-[#1B365D] uppercase text-[11px] font-semibold border-b border-amber-100">
                <tr>
                  <th className="px-4 py-3">Master Artisan</th>
                  <th className="px-4 py-3">Craft Specialization</th>
                  <th className="px-4 py-3">Geographical Lineage</th>
                  <th className="px-4 py-3">Catalog Size</th>
                  <th className="px-4 py-3">Orders Fulfilled</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3 text-right">Moderation Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {artisans.map((a) => {
                  const prof = a.artisan_profile;
                  return (
                    <tr key={a.id} className="hover:bg-amber-50/20 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-gray-900">{a.full_name}</p>
                        <p className="text-gray-500 text-[11px]">{a.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-800">{prof?.craft_type || 'Traditional Craft'}</p>
                        <p className="text-gray-400 text-[11px]">{prof?.craft_category || 'Handmade'}</p>
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        <div className="flex items-center space-x-1">
                          <MapPin className="w-3 h-3 text-gray-400 flex-shrink-0" />
                          <span>
                            {prof?.district ? `${prof.district}, ` : ''}
                            {prof?.state || 'India'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-gray-800">{a.product_count ?? 0} crafts</td>
                      <td className="px-4 py-3 text-gray-600">{a.order_count ?? 0} orders</td>
                      <td className="px-4 py-3">
                        <AdminStatusBadge status={a.verification_status || prof?.verification_status || 'unverified'} />
                      </td>
                      <td className="px-4 py-3 text-right space-x-1.5">
                        <button
                          onClick={() => handleViewDetails(a.id)}
                          className="p-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded transition-colors"
                          title="View Profile & Catalogue"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setVerifyModalArtisan(a);
                            setNewVerificationStatus(a.verification_status || 'verified');
                            setModerationNotes(a.moderation_notes || '');
                          }}
                          className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-[#1B365D] border border-amber-200 rounded text-[11px] font-semibold transition-colors"
                        >
                          Moderate
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pages > 1 && (
          <div className="p-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-600">
            <span>
              Page {page} of {pages} ({total} artisans)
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

      {/* Artisan Details Modal */}
      {selectedArtisan && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-2xl w-full p-6 space-y-4 shadow-xl border border-amber-100 my-8">
            <div className="flex items-center justify-between border-b pb-3 border-gray-100">
              <div className="flex items-center space-x-2">
                <Award className="w-5 h-5 text-[#C85A32]" />
                <h3 className="font-bold text-base text-[#1B365D]">Artisan Master Profile</h3>
              </div>
              <button onClick={() => setSelectedArtisan(null)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 bg-amber-50/40 rounded-lg border border-amber-100">
                <div>
                  <span className="text-gray-500">Name</span>
                  <p className="font-bold text-gray-900">{selectedArtisan.user.full_name}</p>
                </div>
                <div>
                  <span className="text-gray-500">Craft Specialization</span>
                  <p className="font-bold text-[#1B365D]">{selectedArtisan.profile?.craft_type || 'N/A'}</p>
                </div>
                <div>
                  <span className="text-gray-500">Verification</span>
                  <div>
                    <AdminStatusBadge status={selectedArtisan.profile?.verification_status} />
                  </div>
                </div>
                <div>
                  <span className="text-gray-500">State / Region</span>
                  <p className="font-medium text-gray-900">{selectedArtisan.profile?.state || 'N/A'}</p>
                </div>
                <div>
                  <span className="text-gray-500">District / Village</span>
                  <p className="font-medium text-gray-900">
                    {selectedArtisan.profile?.district || selectedArtisan.profile?.village_or_town || 'N/A'}
                  </p>
                </div>
                <div>
                  <span className="text-gray-500">Experience</span>
                  <p className="font-medium text-gray-900">{selectedArtisan.profile?.years_of_experience || 0} Years</p>
                </div>
              </div>

              {selectedArtisan.profile?.moderation_notes && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-900">
                  <span className="font-bold block mb-1">Administrative Verification Notes:</span>
                  <p>{selectedArtisan.profile.moderation_notes}</p>
                </div>
              )}

              {/* Stats */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-3 bg-gray-50 rounded-lg">
                  <span className="text-gray-500 text-[11px]">Crafts Cataloged</span>
                  <p className="text-lg font-bold text-gray-900">{selectedArtisan.stats.total_products}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <span className="text-gray-500 text-[11px]">Total Orders</span>
                  <p className="text-lg font-bold text-gray-900">{selectedArtisan.stats.total_orders}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <span className="text-gray-500 text-[11px]">Cumulative Sales</span>
                  <p className="text-lg font-bold text-emerald-700">₹{selectedArtisan.stats.total_sales.toLocaleString('en-IN')}</p>
                </div>
              </div>

              {/* Products preview */}
              <div>
                <h4 className="font-bold text-gray-800 mb-2">Catalog Crafts (Sample)</h4>
                {selectedArtisan.products?.length > 0 ? (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {selectedArtisan.products.map((p) => (
                      <div key={p.id} className="p-2 bg-gray-50 rounded flex items-center justify-between">
                        <span className="font-medium text-gray-800 truncate pr-2">{p.title}</span>
                        <div className="flex items-center space-x-2 flex-shrink-0">
                          <span className="font-semibold text-gray-900">₹{p.base_price}</span>
                          <AdminStatusBadge status={p.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-400 italic">No products cataloged yet.</p>
                )}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedArtisan(null)}
                className="px-4 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold"
              >
                {t('close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Verification Modal */}
      {verifyModalArtisan && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl border border-amber-100">
            <div className="flex items-center space-x-2 text-[#1B365D]">
              <ShieldCheck className="w-5 h-5 text-[#C85A32]" />
              <h3 className="font-bold text-base">Artisan Verification Review</h3>
            </div>

            <p className="text-xs text-gray-600">
              Review and set platform verification status for <strong>{verifyModalArtisan.full_name}</strong>.
            </p>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Verification Decision
              </label>
              <select
                value={newVerificationStatus}
                onChange={(e) => setNewVerificationStatus(e.target.value)}
                className="w-full text-xs p-2.5 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#C85A32]"
              >
                <option value="verified">Verified (Approved Master Artisan)</option>
                <option value="pending">Pending Review (Awaiting Documents)</option>
                <option value="unverified">Unverified (Standard Listing)</option>
                <option value="rejected">Rejected (Does Not Meet Platform Standard)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                {t('adminModerationNotesLabel')}
              </label>
              <textarea
                value={moderationNotes}
                onChange={(e) => setModerationNotes(e.target.value)}
                placeholder="Enter justification, verified craft award, state registry number, or audit reason..."
                rows={3}
                className="w-full text-xs p-2.5 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#C85A32]"
              />
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                onClick={() => setVerifyModalArtisan(null)}
                disabled={actionInProgress}
                className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold"
              >
                {t('cancel')}
              </button>
              <button
                onClick={handleVerificationSubmit}
                disabled={actionInProgress}
                className="px-4 py-1.5 bg-[#1B365D] hover:bg-[#1B365D]/90 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5"
              >
                {actionInProgress && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Decision</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminArtisansPage;
