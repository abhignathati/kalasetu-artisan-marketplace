import React, { useState, useEffect } from 'react';
import {
  Package,
  Search,
  Filter,
  RefreshCw,
  Eye,
  AlertTriangle,
  X,
  Clock,
  TrendingUp,
} from 'lucide-react';
import { getAdminOrders, getAdminOrderDetails, updateAdminOrderStatus } from '../../services/api';
import { AdminStatusBadge } from '../../components/admin/AdminStatusBadge';
import { useLanguage } from '../../context/LanguageContext';

export const AdminOrdersPage = () => {
  const { t } = useLanguage();

  const [orders, setOrders] = useState([]);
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
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [editStatusOrder, setEditStatusOrder] = useState(null);
  const [newStatus, setNewStatus] = useState('confirmed');
  const [adminNotes, setAdminNotes] = useState('');
  const [actionInProgress, setActionInProgress] = useState(false);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = {
        page,
        per_page: perPage,
        search: search.trim() || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
      };
      const res = await getAdminOrders(params);
      setOrders(res.orders || []);
      setTotal(res.total || 0);
      setPages(res.pages || 1);
    } catch (err) {
      setError(err?.message || err?.data?.message || 'Failed to load platform orders.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [page, statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchOrders();
  };

  const handleViewDetails = async (orderId) => {
    try {
      setDetailsLoading(true);
      const res = await getAdminOrderDetails(orderId);
      setSelectedOrder(res.order);
    } catch (err) {
      setError(err?.message || err?.data?.message || 'Failed to load order details.');
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleStatusUpdate = async () => {
    if (!editStatusOrder) return;
    try {
      setActionInProgress(true);
      await updateAdminOrderStatus(editStatusOrder.id, newStatus, adminNotes);
      setEditStatusOrder(null);
      setAdminNotes('');
      fetchOrders();
    } catch (err) {
      setError(err?.message || err?.data?.message || 'Failed to update order status.');
      setEditStatusOrder(null);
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
            <Package className="w-6 h-6 text-[#C85A32]" />
            <h1 className="text-xl font-bold text-[#1B365D]">{t('adminNavOrders')}</h1>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Track fulfillment, monitor delayed/cancelled transactions, and resolve order disputes ({total} orders).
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
              placeholder="Search buyer name, email..."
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
            onClick={fetchOrders}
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
            { val: 'all', label: 'All Orders' },
            { val: 'placed', label: 'Placed' },
            { val: 'confirmed', label: 'Confirmed' },
            { val: 'processing', label: 'Processing' },
            { val: 'shipped', label: 'Shipped' },
            { val: 'delivered', label: 'Delivered' },
            { val: 'cancelled', label: 'Cancelled' },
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

      {/* Orders Table */}
      <div className="bg-white rounded-xl border border-amber-100 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center space-y-2">
            <RefreshCw className="w-6 h-6 text-[#C85A32] animate-spin mx-auto" />
            <p className="text-xs text-gray-500">{t('loading')}</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="p-12 text-center text-gray-500 text-xs">
            No orders found matching the filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-amber-50/50 text-[#1B365D] uppercase text-[11px] font-semibold border-b border-amber-100">
                <tr>
                  <th className="px-4 py-3">Order Ref / ID</th>
                  <th className="px-4 py-3">Buyer (Patron)</th>
                  <th className="px-4 py-3">Master Artisan</th>
                  <th className="px-4 py-3">Craft Item</th>
                  <th className="px-4 py-3">Amount (₹)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Ordered Date</th>
                  <th className="px-4 py-3 text-right">Intervention</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-amber-50/20 transition-colors">
                    <td className="px-4 py-3 font-mono font-semibold text-gray-900">
                      ORD-{o.id.slice(0, 8).toUpperCase()}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-gray-900">{o.buyer?.full_name || 'Buyer'}</p>
                      <p className="text-gray-400 text-[11px]">{o.buyer?.email}</p>
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-800">
                      {o.artisan?.full_name || 'Master Artisan'}
                    </td>
                    <td className="px-4 py-3">
                      <p className="truncate max-w-xs text-gray-800">{o.product?.title || 'Craft Product'}</p>
                      <p className="text-gray-400 text-[11px]">Qty: {o.quantity}</p>
                    </td>
                    <td className="px-4 py-3 font-bold text-[#1B365D]">
                      ₹{o.total_amount.toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3">
                      <AdminStatusBadge status={o.status} />
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {o.created_at ? new Date(o.created_at).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5">
                      <button
                        onClick={() => handleViewDetails(o.id)}
                        className="p-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded transition-colors"
                        title="View Order Details"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          setEditStatusOrder(o);
                          setNewStatus(o.status);
                          setAdminNotes('');
                        }}
                        className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-[#1B365D] border border-amber-200 rounded text-[11px] font-semibold transition-colors"
                      >
                        Update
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
              Page {page} of {pages} ({total} orders)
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

      {/* Order Details Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-2xl w-full p-6 space-y-4 shadow-xl border border-amber-100 my-8">
            <div className="flex items-center justify-between border-b pb-3 border-gray-100">
              <h3 className="font-bold text-base text-[#1B365D]">
                Order Details: ORD-{selectedOrder.id.slice(0, 8).toUpperCase()}
              </h3>
              <button onClick={() => setSelectedOrder(null)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 bg-amber-50/40 rounded-lg border border-amber-100">
                <div>
                  <span className="text-gray-500">Buyer</span>
                  <p className="font-bold text-gray-900">{selectedOrder.buyer?.full_name}</p>
                  <p className="text-gray-500 text-[11px]">{selectedOrder.buyer?.email}</p>
                </div>
                <div>
                  <span className="text-gray-500">Artisan</span>
                  <p className="font-bold text-[#1B365D]">{selectedOrder.artisan?.full_name}</p>
                </div>
                <div>
                  <span className="text-gray-500">Total Price</span>
                  <p className="font-bold text-emerald-700 text-sm">₹{selectedOrder.total_amount.toLocaleString('en-IN')}</p>
                </div>
                <div>
                  <span className="text-gray-500">Current Status</span>
                  <div>
                    <AdminStatusBadge status={selectedOrder.status} />
                  </div>
                </div>
                <div>
                  <span className="text-gray-500">Ordered On</span>
                  <p className="font-medium text-gray-900">
                    {selectedOrder.created_at ? new Date(selectedOrder.created_at).toLocaleString() : '—'}
                  </p>
                </div>
              </div>

              {/* Shipping Address */}
              <div className="p-3 bg-gray-50 rounded-lg space-y-0.5">
                <span className="font-bold text-gray-800 block mb-1">Shipping Destination</span>
                {(selectedOrder.shipping_address?.full_name || selectedOrder.shipping_address?.phone) && (
                  <p className="text-gray-700 font-medium">
                    {selectedOrder.shipping_address?.full_name || ''}{' '}
                    {selectedOrder.shipping_address?.phone ? `(${selectedOrder.shipping_address.phone})` : ''}
                  </p>
                )}
                <p className="text-gray-600">
                  {[
                    selectedOrder.shipping_address?.street,
                    selectedOrder.shipping_address?.city,
                    selectedOrder.shipping_address?.state,
                    selectedOrder.shipping_address?.postal_code || selectedOrder.shipping_address?.pincode,
                  ]
                    .filter(Boolean)
                    .join(', ') || 'No shipping address recorded'}
                </p>
              </div>

              {/* Status Transition History */}
              <div>
                <span className="font-bold text-gray-800 block mb-2">Order Workflow History</span>
                {selectedOrder.status_history?.length > 0 ? (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {selectedOrder.status_history.map((h) => (
                      <div key={h.id} className="p-2 bg-gray-50 rounded flex items-center justify-between text-[11px]">
                        <div>
                          <span className="font-semibold text-gray-900 capitalize">{h.new_status}</span>
                          {h.notes && <p className="text-gray-500 italic">{h.notes}</p>}
                        </div>
                        <span className="text-gray-400">
                          {h.created_at ? new Date(h.created_at).toLocaleString() : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-400 italic">No transition history logged.</p>
                )}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold"
              >
                {t('close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Status Modal */}
      {editStatusOrder && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl border border-amber-100">
            <div className="flex items-center space-x-2 text-[#1B365D]">
              <Package className="w-5 h-5 text-[#C85A32]" />
              <h3 className="font-bold text-base">Administrative Order Intervention</h3>
            </div>

            <p className="text-xs text-gray-600">
              Update workflow status for order <strong>ORD-{editStatusOrder.id.slice(0, 8).toUpperCase()}</strong>.
            </p>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                New Order Status
              </label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="w-full text-xs p-2.5 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#C85A32]"
              >
                <option value="placed">Placed (Order received)</option>
                <option value="confirmed">Confirmed (Accepted by artisan)</option>
                <option value="processing">Processing (Being handcrafted)</option>
                <option value="ready_to_ship">Ready to Ship</option>
                <option value="shipped">Shipped (In transit)</option>
                <option value="delivered">Delivered (Completed)</option>
                <option value="cancelled">Cancelled (Refund/Voided)</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Administrative Notes (Reason for intervention)
              </label>
              <textarea
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Reason for manual status change, customer service note, or courier delay info..."
                rows={3}
                className="w-full text-xs p-2.5 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#C85A32]"
              />
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                onClick={() => setEditStatusOrder(null)}
                disabled={actionInProgress}
                className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold"
              >
                {t('cancel')}
              </button>
              <button
                onClick={handleStatusUpdate}
                disabled={actionInProgress}
                className="px-4 py-1.5 bg-[#1B365D] hover:bg-[#1B365D]/90 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5"
              >
                {actionInProgress && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Order Status</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminOrdersPage;
