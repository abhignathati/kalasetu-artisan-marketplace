import React, { useState, useEffect } from 'react';
import {
  Users,
  Search,
  Filter,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  UserX,
  Eye,
  AlertTriangle,
  X,
} from 'lucide-react';
import { getAdminUsers, getAdminUserDetails, updateAdminUserStatus } from '../../services/api';
import { AdminStatusBadge } from '../../components/admin/AdminStatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export const AdminUsersPage = () => {
  const { user: currentAdmin } = useAuth();
  const { t } = useLanguage();

  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [perPage] = useState(15);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals
  const [selectedUser, setSelectedUser] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [statusModalUser, setStatusModalUser] = useState(null);
  const [statusNotes, setStatusNotes] = useState('');
  const [actionInProgress, setActionInProgress] = useState(false);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = {
        page,
        per_page: perPage,
        search: search.trim() || undefined,
        role: roleFilter !== 'all' ? roleFilter : undefined,
        is_active: statusFilter !== 'all' ? statusFilter : undefined,
      };
      const res = await getAdminUsers(params);
      setUsers(res.users || []);
      setTotal(res.total || 0);
      setPages(res.pages || 1);
    } catch (err) {
      setError(err?.message || err?.data?.message || 'Failed to load users directory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [page, roleFilter, statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchUsers();
  };

  const handleViewDetails = async (userId) => {
    try {
      setDetailsLoading(true);
      const res = await getAdminUserDetails(userId);
      setSelectedUser(res.user);
    } catch (err) {
      setError(err?.message || err?.data?.message || 'Failed to load user details.');
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleStatusUpdate = async () => {
    if (!statusModalUser) return;
    try {
      setActionInProgress(true);
      const newStatus = !statusModalUser.is_active;
      await updateAdminUserStatus(statusModalUser.id, newStatus, statusNotes);
      setStatusModalUser(null);
      setStatusNotes('');
      fetchUsers();
    } catch (err) {
      setError(err?.message || err?.data?.message || 'Failed to update user status.');
      setStatusModalUser(null);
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
            <Users className="w-6 h-6 text-[#C85A32]" />
            <h1 className="text-xl font-bold text-[#1B365D]">{t('adminNavUsers')}</h1>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Total {total} registered actors in the craft ecosystem.
          </p>
        </div>

        {/* Search & Refresh */}
        <form onSubmit={handleSearchSubmit} className="flex items-center space-x-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('adminSearchPlaceholder')}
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
            onClick={fetchUsers}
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
          <span>{t('filter')}:</span>
        </span>

        {/* Role Filters */}
        <div className="flex items-center space-x-1 bg-gray-50 p-1 rounded-lg border border-gray-200">
          {['all', 'artisan', 'buyer', 'admin'].map((role) => (
            <button
              key={role}
              onClick={() => {
                setRoleFilter(role);
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded capitalize font-medium ${
                roleFilter === role ? 'bg-[#1B365D] text-white shadow-xs' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {role}
            </button>
          ))}
        </div>

        {/* Status Filters */}
        <div className="flex items-center space-x-1 bg-gray-50 p-1 rounded-lg border border-gray-200">
          {[
            { val: 'all', label: 'All Status' },
            { val: 'true', label: 'Active' },
            { val: 'false', label: 'Deactivated' },
          ].map((st) => (
            <button
              key={st.val}
              onClick={() => {
                setStatusFilter(st.val);
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded font-medium ${
                statusFilter === st.val ? 'bg-[#C85A32] text-white shadow-xs' : 'text-gray-600 hover:text-gray-900'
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

      {/* Users Table */}
      <div className="bg-white rounded-xl border border-amber-100 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center space-y-2">
            <RefreshCw className="w-6 h-6 text-[#C85A32] animate-spin mx-auto" />
            <p className="text-xs text-gray-500">{t('loading')}</p>
          </div>
        ) : users.length === 0 ? (
          <div className="p-12 text-center text-gray-500 text-xs">
            No users found matching current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-amber-50/50 text-[#1B365D] uppercase text-[11px] font-semibold border-b border-amber-100">
                <tr>
                  <th className="px-4 py-3">Full Name / Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Language</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Registered On</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {users.map((u) => {
                  const isCurrentAdmin = String(u.id) === String(currentAdmin?.id);
                  const isAdminDeactivationBlocked = u.role === 'admin' && u.is_active;
                  const isStatusToggleDisabled = isCurrentAdmin || isAdminDeactivationBlocked;
                  return (
                    <tr key={u.id} className="hover:bg-amber-50/20 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-gray-900">{u.full_name}</p>
                        <p className="text-gray-500 text-[11px]">{u.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="capitalize px-2 py-0.5 rounded font-semibold text-[10px] bg-gray-100 text-gray-800">
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{u.phone_number || '—'}</td>
                      <td className="px-4 py-3 uppercase text-gray-600 font-mono">{u.preferred_language || 'en'}</td>
                      <td className="px-4 py-3">
                        <AdminStatusBadge status={u.is_active ? 'active' : 'deactivated'} />
                      </td>
                      <td className="px-4 py-3 text-gray-500">
                        {u.created_at ? new Date(u.created_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-4 py-3 text-right space-x-1">
                        <button
                          onClick={() => handleViewDetails(u.id)}
                          className="p-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded transition-colors"
                          title="View Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => setStatusModalUser(u)}
                          disabled={isStatusToggleDisabled}
                          className={`p-1.5 rounded transition-colors ${
                            isStatusToggleDisabled
                              ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                              : u.is_active
                              ? 'bg-red-50 text-red-600 hover:bg-red-100'
                              : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                          }`}
                          title={
                            isCurrentAdmin
                              ? t('adminSelfDeactivateWarning')
                              : isAdminDeactivationBlocked
                              ? 'Administrator accounts cannot be deactivated here.'
                              : u.is_active
                              ? 'Deactivate User'
                              : 'Activate User'
                          }
                        >
                          {u.is_active ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {pages > 1 && (
          <div className="p-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-600">
            <span>
              Page {page} of {pages} ({total} users)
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

      {/* User Details Modal */}
      {selectedUser && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-amber-100">
            <div className="flex items-center justify-between border-b pb-3 border-gray-100">
              <h3 className="font-bold text-base text-[#1B365D]">User Account Details</h3>
              <button onClick={() => setSelectedUser(null)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 p-3 bg-amber-50/40 rounded-lg border border-amber-100">
                <div>
                  <span className="text-gray-500">Full Name</span>
                  <p className="font-bold text-gray-900">{selectedUser.full_name}</p>
                </div>
                <div>
                  <span className="text-gray-500">Role</span>
                  <p className="font-bold capitalize text-[#1B365D]">{selectedUser.role}</p>
                </div>
                <div>
                  <span className="text-gray-500">Email Address</span>
                  <p className="font-medium text-gray-900">{selectedUser.email}</p>
                </div>
                <div>
                  <span className="text-gray-500">Phone Number</span>
                  <p className="font-medium text-gray-900">{selectedUser.phone_number || 'None provided'}</p>
                </div>
                <div>
                  <span className="text-gray-500">Account Status</span>
                  <div>
                    <AdminStatusBadge status={selectedUser.is_active ? 'active' : 'deactivated'} />
                  </div>
                </div>
                <div>
                  <span className="text-gray-500">Preferred Language</span>
                  <p className="font-mono uppercase font-semibold text-gray-900">{selectedUser.preferred_language}</p>
                </div>
              </div>

              {selectedUser.role === 'artisan' && selectedUser.artisan_profile && (
                <div className="p-3 bg-gray-50 rounded-lg space-y-1">
                  <h4 className="font-bold text-gray-800">Artisan Craft Profile</h4>
                  <p className="text-gray-600">Craft: {selectedUser.artisan_profile.craft_type || 'N/A'}</p>
                  <p className="text-gray-600">Category: {selectedUser.artisan_profile.craft_category || 'N/A'}</p>
                  <p className="text-gray-600">
                    Location: {selectedUser.artisan_profile.district}, {selectedUser.artisan_profile.state}
                  </p>
                  <p className="text-gray-600">
                    Verification: <AdminStatusBadge status={selectedUser.artisan_profile.verification_status} />
                  </p>
                  <p className="text-gray-600">Catalog Products: {selectedUser.product_count ?? 0}</p>
                </div>
              )}

              {selectedUser.role === 'buyer' && (
                <div className="p-3 bg-gray-50 rounded-lg space-y-1">
                  <h4 className="font-bold text-gray-800">Buyer Activity</h4>
                  <p className="text-gray-600">Total Orders Placed: {selectedUser.order_count ?? 0}</p>
                  <p className="text-gray-600">Inquiries Raised: {selectedUser.enquiry_count ?? 0}</p>
                </div>
              )}

              <p className="text-[11px] text-gray-400 italic">
                * Note: Password credentials and sensitive authentication tokens are strictly protected and never exposed.
              </p>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedUser(null)}
                className="px-4 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold"
              >
                {t('close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toggle Status Modal */}
      {statusModalUser && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl border border-amber-100">
            <div className="flex items-center space-x-2 text-[#1B365D]">
              <ShieldAlert className="w-5 h-5 text-[#C85A32]" />
              <h3 className="font-bold text-base">{t('adminConfirmAction')}</h3>
            </div>

            <p className="text-xs text-gray-600">
              Are you sure you want to{' '}
              <strong className={statusModalUser.is_active ? 'text-red-600' : 'text-emerald-600'}>
                {statusModalUser.is_active ? 'deactivate' : 'activate'}
              </strong>{' '}
              account for <strong>{statusModalUser.full_name}</strong> ({statusModalUser.email})?
            </p>

            {statusModalUser.is_active && (
              <p className="text-xs text-amber-700 bg-amber-50 p-2.5 rounded border border-amber-200">
                Deactivated users are blocked from logging in and accessing marketplace operations.
              </p>
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                {t('adminModerationNotesLabel')}
              </label>
              <textarea
                value={statusNotes}
                onChange={(e) => setStatusNotes(e.target.value)}
                placeholder={t('adminModerationNotesPlaceholder')}
                rows={3}
                className="w-full text-xs p-2.5 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#C85A32]"
              />
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                onClick={() => {
                  setStatusModalUser(null);
                  setStatusNotes('');
                }}
                disabled={actionInProgress}
                className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold"
              >
                {t('cancel')}
              </button>
              <button
                onClick={handleStatusUpdate}
                disabled={actionInProgress}
                className={`px-4 py-1.5 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5 ${
                  statusModalUser.is_active ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {actionInProgress && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {statusModalUser.is_active ? t('adminActionDeactivate') : t('adminActionActivate')}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminUsersPage;
