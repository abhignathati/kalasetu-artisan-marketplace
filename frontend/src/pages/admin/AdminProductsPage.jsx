import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ShoppingBag,
  Search,
  Filter,
  RefreshCw,
  Eye,
  Flag,
  CheckCircle,
  XCircle,
  AlertTriangle,
  X,
  Tag,
  DollarSign,
} from 'lucide-react';
import { getAdminProducts, getAdminProductDetails, moderateAdminProduct } from '../../services/api';
import { AdminStatusBadge } from '../../components/admin/AdminStatusBadge';
import { useLanguage } from '../../context/LanguageContext';

export const AdminProductsPage = () => {
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStatus = searchParams.get('status') || 'all';

  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [perPage] = useState(15);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialStatus);

  // Modals
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [modModalProduct, setModModalProduct] = useState(null);
  const [modStatus, setModStatus] = useState('approved');
  const [modNotes, setModNotes] = useState('');
  const [actionInProgress, setActionInProgress] = useState(false);

  useEffect(() => {
    const paramVal = searchParams.get('status') || 'all';
    if (paramVal !== statusFilter) {
      setStatusFilter(paramVal);
      setPage(1);
    }
  }, [searchParams]);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = {
        page,
        per_page: perPage,
        search: search.trim() || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
      };
      const res = await getAdminProducts(params);
      setProducts(res.products || []);
      setTotal(res.total || 0);
      setPages(res.pages || 1);
    } catch (err) {
      setError(err?.message || err?.data?.message || 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [page, statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchProducts();
  };

  const handleViewDetails = async (productId) => {
    try {
      setDetailsLoading(true);
      const res = await getAdminProductDetails(productId);
      setSelectedProduct(res.product);
    } catch (err) {
      setError(err?.message || err?.data?.message || 'Failed to load product details.');
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleModerationSubmit = async () => {
    if (!modModalProduct) return;
    try {
      setActionInProgress(true);
      await moderateAdminProduct(modModalProduct.id, modStatus, modNotes);
      setModModalProduct(null);
      setModNotes('');
      fetchProducts();
    } catch (err) {
      setError(err?.message || err?.data?.message || 'Failed to moderate product.');
      setModModalProduct(null);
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
            <ShoppingBag className="w-6 h-6 text-[#C85A32]" />
            <h1 className="text-xl font-bold text-[#1B365D]">{t('adminNavProducts')}</h1>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Review handcrafted catalogs, moderate product authenticity, and flag inappropriate content ({total} items).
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
              placeholder="Search product title, story..."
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
            onClick={fetchProducts}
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

        <div className="flex items-center space-x-1 bg-gray-50 p-1 rounded-lg border border-gray-200">
          {[
            { val: 'all', label: 'All Listings' },
            { val: 'listed', label: 'Listed' },
            { val: 'flagged', label: 'Flagged' },
            { val: 'draft', label: 'Draft' },
            { val: 'rejected', label: 'Rejected' },
          ].map((st) => (
            <button
              key={st.val}
              onClick={() => {
                setStatusFilter(st.val);
                setPage(1);
                if (st.val === 'all') {
                  setSearchParams({});
                } else {
                  setSearchParams({ status: st.val });
                }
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

      {/* Products Table */}
      <div className="bg-white rounded-xl border border-amber-100 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center space-y-2">
            <RefreshCw className="w-6 h-6 text-[#C85A32] animate-spin mx-auto" />
            <p className="text-xs text-gray-500">{t('loading')}</p>
          </div>
        ) : products.length === 0 ? (
          <div className="p-12 text-center text-gray-500 text-xs">
            No products found matching current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-amber-50/50 text-[#1B365D] uppercase text-[11px] font-semibold border-b border-amber-100">
                <tr>
                  <th className="px-4 py-3">Product Title & Category</th>
                  <th className="px-4 py-3">Master Artisan</th>
                  <th className="px-4 py-3">Price (₹)</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3 text-right">Moderation Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-amber-50/20 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-gray-900 truncate max-w-xs">{p.title}</p>
                      <p className="text-gray-500 text-[11px]">{p.category_name}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-800">{p.artisan_name}</p>
                      <p className="text-gray-400 text-[11px]">{p.artisan_email}</p>
                    </td>
                    <td className="px-4 py-3 font-bold text-[#1B365D]">₹{p.base_price.toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3 text-gray-600">{p.stock_quantity} units</td>
                    <td className="px-4 py-3">
                      <AdminStatusBadge status={p.status} />
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {p.created_at ? new Date(p.created_at).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5">
                      <button
                        onClick={() => handleViewDetails(p.id)}
                        className="p-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded transition-colors"
                        title="View Details"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          setModModalProduct(p);
                          setModStatus(p.status === 'listed' ? 'flagged' : 'listed');
                          setModNotes(p.moderation_notes || '');
                        }}
                        className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-[#1B365D] border border-amber-200 rounded text-[11px] font-semibold transition-colors"
                      >
                        Moderate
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
              Page {page} of {pages} ({total} products)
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

      {/* Product Details Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-2xl w-full p-6 space-y-4 shadow-xl border border-amber-100 my-8">
            <div className="flex items-center justify-between border-b pb-3 border-gray-100">
              <h3 className="font-bold text-base text-[#1B365D]">Product Moderation Details</h3>
              <button onClick={() => setSelectedProduct(null)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="p-3.5 bg-amber-50/40 rounded-lg border border-amber-100 grid grid-cols-2 gap-3">
                <div>
                  <span className="text-gray-500">Product Title</span>
                  <p className="font-bold text-gray-900">{selectedProduct.title}</p>
                </div>
                <div>
                  <span className="text-gray-500">Category</span>
                  <p className="font-bold text-[#1B365D]">{selectedProduct.category_name}</p>
                </div>
                <div>
                  <span className="text-gray-500">Base Price</span>
                  <p className="font-bold text-gray-900">₹{selectedProduct.base_price.toLocaleString('en-IN')}</p>
                </div>
                <div>
                  <span className="text-gray-500">Status</span>
                  <div>
                    <AdminStatusBadge status={selectedProduct.status} />
                  </div>
                </div>
              </div>

              {selectedProduct.description && (
                <div>
                  <span className="font-bold text-gray-700 block mb-1">Description</span>
                  <p className="text-gray-600 p-2.5 bg-gray-50 rounded-lg">{selectedProduct.description}</p>
                </div>
              )}

              {selectedProduct.story && (
                <div>
                  <span className="font-bold text-gray-700 block mb-1">Artisan Heritage Story</span>
                  <p className="text-gray-600 p-2.5 bg-gray-50 rounded-lg">{selectedProduct.story}</p>
                </div>
              )}

              {selectedProduct.moderation_notes && (
                <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg text-purple-900">
                  <span className="font-bold block mb-1">Moderator Notes:</span>
                  <p>{selectedProduct.moderation_notes}</p>
                </div>
              )}

              {selectedProduct.pricing_analysis && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <span className="font-bold text-blue-900 block mb-1">Pricing Analysis Breakdown</span>
                  <div className="grid grid-cols-3 gap-2 text-center text-blue-900">
                    <div>
                      <span className="text-gray-500">Material Cost</span>
                      <p className="font-bold">₹{selectedProduct.pricing_analysis.material_cost}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Calculated Fair</span>
                      <p className="font-bold">₹{selectedProduct.pricing_analysis.calculated_fair_price}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Suggested Price</span>
                      <p className="font-bold">₹{selectedProduct.pricing_analysis.suggested_price}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedProduct(null)}
                className="px-4 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold"
              >
                {t('close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Moderation Action Modal */}
      {modModalProduct && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl border border-amber-100">
            <div className="flex items-center space-x-2 text-[#1B365D]">
              <Flag className="w-5 h-5 text-[#C85A32]" />
              <h3 className="font-bold text-base">Catalog Product Moderation</h3>
            </div>

            <p className="text-xs text-gray-600">
              Update listing status and policy checks for <strong>{modModalProduct.title}</strong>.
            </p>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Moderation Action / Status
              </label>
              <select
                value={modStatus}
                onChange={(e) => setModStatus(e.target.value)}
                className="w-full text-xs p-2.5 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#C85A32]"
              >
                <option value="listed">Listed (Active on Public Marketplace)</option>
                <option value="approved">Approved</option>
                <option value="flagged">Flagged (Requires Content Review)</option>
                <option value="draft">Draft (Hidden from Marketplace)</option>
                <option value="rejected">Rejected (Violates Platform Policies)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                {t('adminModerationNotesLabel')}
              </label>
              <textarea
                value={modNotes}
                onChange={(e) => setModNotes(e.target.value)}
                placeholder="Reason for moderation, photo quality comments, or compliance notes..."
                rows={3}
                className="w-full text-xs p-2.5 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#C85A32]"
              />
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                onClick={() => setModModalProduct(null)}
                disabled={actionInProgress}
                className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold"
              >
                {t('cancel')}
              </button>
              <button
                onClick={handleModerationSubmit}
                disabled={actionInProgress}
                className="px-4 py-1.5 bg-[#1B365D] hover:bg-[#1B365D]/90 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5"
              >
                {actionInProgress && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>Apply Moderation</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminProductsPage;
