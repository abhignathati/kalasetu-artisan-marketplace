import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  ShieldCheck,
  ShoppingBag,
  Package,
  MessageSquare,
  TrendingUp,
  AlertTriangle,
  RefreshCw,
  Clock,
  ArrowRight,
  CheckCircle,
} from 'lucide-react';
import { getAdminDashboardStats, getAdminActivity } from '../../services/api';
import { AdminStatCard } from '../../components/admin/AdminStatCard';
import { AdminStatusBadge } from '../../components/admin/AdminStatusBadge';
import { useLanguage } from '../../context/LanguageContext';

export const AdminDashboardPage = () => {
  const { t } = useLanguage();
  const [stats, setStats] = useState(null);
  const [activity, setActivity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = async () => {
    try {
      setError(null);
      const [statsRes, actRes] = await Promise.all([
        getAdminDashboardStats(),
        getAdminActivity(5),
      ]);
      setStats(statsRes.stats);
      setActivity(actRes.activity);
    } catch (err) {
      setError(err?.message || err?.data?.message || 'Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-3">
        <RefreshCw className="w-8 h-8 text-[#C85A32] animate-spin" />
        <p className="text-sm font-medium text-gray-600">{t('loading')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Banner / Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-amber-100/80 shadow-xs">
        <div>
          <h1 className="text-xl font-bold text-[#1B365D]">Platform Overview</h1>
          <p className="text-sm text-gray-600">
            Real-time status across artisan onboarding, product moderation, orders, and inquiries.
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center space-x-2 px-4 py-2 bg-amber-50 text-[#1B365D] font-semibold text-xs rounded-lg border border-amber-200 hover:bg-amber-100 transition-colors w-fit"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>{refreshing ? t('refresh') : 'Refresh Data'}</span>
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center space-x-2">
          <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* High-Level Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStatCard
          title={t('adminTotalUsers')}
          value={stats?.users?.total || 0}
          subtitle={`${stats?.users?.artisans || 0} Artisans • ${stats?.users?.buyers || 0} Buyers`}
          icon={Users}
          color="navy"
        />

        <AdminStatCard
          title={t('adminActiveArtisans')}
          value={stats?.artisans?.total || 0}
          subtitle={`${stats?.artisans?.verified || 0} Verified • ${stats?.artisans?.pending || 0} Pending`}
          icon={ShieldCheck}
          color="emerald"
        />

        <AdminStatCard
          title={t('adminTotalProducts')}
          value={stats?.products?.total || 0}
          subtitle={`${stats?.products?.active || 0} Active Listed • ${stats?.products?.flagged || 0} Flagged`}
          icon={ShoppingBag}
          color="terracotta"
        />

        <AdminStatCard
          title={t('adminPlatformGMV')}
          value={`₹${(stats?.orders?.gmv || 0).toLocaleString('en-IN')}`}
          subtitle={`${stats?.orders?.total || 0} Total Orders • ${stats?.orders?.pending || 0} In Progress`}
          icon={TrendingUp}
          color="amber"
        />
      </div>

      {/* Secondary Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Verification Alert Box */}
        <div className="bg-white p-5 rounded-xl border border-amber-200/70 shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Action Needed</span>
            <p className="text-lg font-bold text-gray-900">{stats?.artisans?.pending || 0} Artisan Verifications</p>
            <p className="text-xs text-gray-500">Profiles awaiting identification and craft credential review</p>
          </div>
          <Link
            to="/admin/artisans?verification_status=pending"
            className="p-2.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 rounded-lg transition-colors"
          >
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>

        {/* Flagged Products Alert Box */}
        <div className="bg-white p-5 rounded-xl border border-purple-200/70 shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-purple-700 uppercase tracking-wide">Catalog Moderation</span>
            <p className="text-lg font-bold text-gray-900">{stats?.products?.flagged || 0} Flagged Items</p>
            <p className="text-xs text-gray-500">Listings requiring image or content policy checks</p>
          </div>
          <Link
            to="/admin/products?status=flagged"
            className="p-2.5 bg-purple-500/10 hover:bg-purple-500/20 text-purple-800 rounded-lg transition-colors"
          >
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>

        {/* Inquiries Oversight Box */}
        <div className="bg-white p-5 rounded-xl border border-blue-200/70 shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-blue-700 uppercase tracking-wide">Buyer Communications</span>
            <p className="text-lg font-bold text-gray-900">{stats?.enquiries?.open || 0} Open Inquiries</p>
            <p className="text-xs text-gray-500">{stats?.enquiries?.resolved || 0} Resolved inquiries to date</p>
          </div>
          <Link
            to="/admin/enquiries"
            className="p-2.5 bg-blue-500/10 hover:bg-blue-500/20 text-blue-800 rounded-lg transition-colors"
          >
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </div>

      {/* Recent Activity Feeds */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Registrations */}
        <div className="bg-white rounded-xl border border-amber-100 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-amber-50/40">
            <div className="flex items-center space-x-2">
              <Users className="w-4 h-4 text-[#C85A32]" />
              <h3 className="text-sm font-bold text-[#1B365D]">{t('adminRecentRegistrations')}</h3>
            </div>
            <Link to="/admin/users" className="text-xs font-semibold text-[#C85A32] hover:underline flex items-center space-x-1">
              <span>View all</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-gray-100">
            {activity?.recent_users?.length > 0 ? (
              activity.recent_users.map((u) => (
                <div key={u.id} className="p-3.5 flex items-center justify-between text-xs hover:bg-gray-50 transition-colors">
                  <div>
                    <p className="font-semibold text-gray-900">{u.full_name}</p>
                    <p className="text-gray-500 text-[11px]">{u.email}</p>
                  </div>
                  <div className="text-right space-y-1">
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-gray-100 text-gray-700">
                      {u.role}
                    </span>
                    <p className="text-[10px] text-gray-400">
                      {u.created_at ? new Date(u.created_at).toLocaleDateString() : ''}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="p-4 text-xs text-gray-500 text-center">No recent registrations.</p>
            )}
          </div>
        </div>

        {/* Recent Products */}
        <div className="bg-white rounded-xl border border-amber-100 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-amber-50/40">
            <div className="flex items-center space-x-2">
              <ShoppingBag className="w-4 h-4 text-[#C85A32]" />
              <h3 className="text-sm font-bold text-[#1B365D]">{t('adminRecentProducts')}</h3>
            </div>
            <Link to="/admin/products" className="text-xs font-semibold text-[#C85A32] hover:underline flex items-center space-x-1">
              <span>View all</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-gray-100">
            {activity?.recent_products?.length > 0 ? (
              activity.recent_products.map((p) => (
                <div key={p.id} className="p-3.5 flex items-center justify-between text-xs hover:bg-gray-50 transition-colors">
                  <div className="truncate pr-2">
                    <p className="font-semibold text-gray-900 truncate">{p.title}</p>
                    <p className="text-gray-500 text-[11px] truncate">{p.artisan_name} • {p.category_name}</p>
                  </div>
                  <div className="text-right flex-shrink-0 space-y-1">
                    <p className="font-bold text-[#1B365D]">₹{p.base_price.toLocaleString('en-IN')}</p>
                    <AdminStatusBadge status={p.status} />
                  </div>
                </div>
              ))
            ) : (
              <p className="p-4 text-xs text-gray-500 text-center">No recent products.</p>
            )}
          </div>
        </div>

        {/* Recent Orders */}
        <div className="bg-white rounded-xl border border-amber-100 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-amber-50/40">
            <div className="flex items-center space-x-2">
              <Package className="w-4 h-4 text-[#C85A32]" />
              <h3 className="text-sm font-bold text-[#1B365D]">{t('adminRecentOrders')}</h3>
            </div>
            <Link to="/admin/orders" className="text-xs font-semibold text-[#C85A32] hover:underline flex items-center space-x-1">
              <span>View all</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-gray-100">
            {activity?.recent_orders?.length > 0 ? (
              activity.recent_orders.map((o) => (
                <div key={o.id} className="p-3.5 flex items-center justify-between text-xs hover:bg-gray-50 transition-colors">
                  <div>
                    <p className="font-semibold text-gray-900">{o.order_number}</p>
                    <p className="text-gray-500 text-[11px]">{o.buyer_name}</p>
                  </div>
                  <div className="text-right space-y-1">
                    <p className="font-bold text-gray-900">₹{o.total_amount.toLocaleString('en-IN')}</p>
                    <AdminStatusBadge status={o.order_status || o.status} />
                  </div>
                </div>
              ))
            ) : (
              <p className="p-4 text-xs text-gray-500 text-center">No recent orders.</p>
            )}
          </div>
        </div>

        {/* Recent Enquiries */}
        <div className="bg-white rounded-xl border border-amber-100 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-amber-50/40">
            <div className="flex items-center space-x-2">
              <MessageSquare className="w-4 h-4 text-[#C85A32]" />
              <h3 className="text-sm font-bold text-[#1B365D]">{t('adminRecentEnquiries')}</h3>
            </div>
            <Link to="/admin/enquiries" className="text-xs font-semibold text-[#C85A32] hover:underline flex items-center space-x-1">
              <span>View all</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-gray-100">
            {activity?.recent_enquiries?.length > 0 ? (
              activity.recent_enquiries.map((e) => (
                <div key={e.id} className="p-3.5 flex items-center justify-between text-xs hover:bg-gray-50 transition-colors">
                  <div className="truncate pr-2">
                    <p className="font-semibold text-gray-900 truncate">{e.subject || 'Craft Inquiry'}</p>
                    <p className="text-gray-500 text-[11px] truncate">
                      From: {e.buyer_name} → To: {e.artisan_name}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0 space-y-1">
                    <AdminStatusBadge status={e.status} />
                    <p className="text-[10px] text-gray-400">
                      {e.created_at ? new Date(e.created_at).toLocaleDateString() : ''}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="p-4 text-xs text-gray-500 text-center">No recent enquiries.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboardPage;
