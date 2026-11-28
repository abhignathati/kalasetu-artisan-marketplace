import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  TrendingUp,
  Users,
  ShoppingBag,
  Package,
  MessageSquare,
  ShieldCheck,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import { getAdminAnalytics } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';

export const AdminAnalyticsPage = () => {
  const { t } = useLanguage();

  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [timeframe, setTimeframe] = useState('all');

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getAdminAnalytics(timeframe);
      setAnalytics(res.analytics);
    } catch (err) {
      setError(err?.message || err?.data?.message || 'Failed to load analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [timeframe]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-3">
        <RefreshCw className="w-8 h-8 text-[#C85A32] animate-spin" />
        <p className="text-sm font-medium text-gray-600">{t('loading')}</p>
      </div>
    );
  }

  const roleDist = analytics?.role_distribution || {};
  const catDist = analytics?.category_distribution || [];
  const prodStatus = analytics?.product_status_distribution || {};
  const orderMetrics = analytics?.order_metrics || [];
  const verificationDist = analytics?.artisan_verification_distribution || {};
  const enqStats = analytics?.enquiry_stats || {};

  const totalUsersCount = Object.values(roleDist).reduce((a, b) => a + b, 0);
  const totalProductsCount = Object.values(prodStatus).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-xl border border-amber-100 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <BarChart3 className="w-6 h-6 text-[#C85A32]" />
            <h1 className="text-xl font-bold text-[#1B365D]">{t('adminNavAnalytics')}</h1>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Aggregated metrics across community growth, craft categories, and order fulfillment.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center space-x-1 bg-gray-50 p-1 rounded-lg border border-gray-200 text-xs">
            {[
              { val: 'all', label: 'All Time' },
              { val: '7d', label: '7 Days' },
              { val: '30d', label: '30 Days' },
              { val: '90d', label: '90 Days' },
            ].map((tf) => (
              <button
                key={tf.val}
                onClick={() => setTimeframe(tf.val)}
                className={`px-2.5 py-1 rounded font-medium ${
                  timeframe === tf.val
                    ? 'bg-[#1B365D] text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          <button
            onClick={fetchAnalytics}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-50 text-[#1B365D] rounded-lg border border-amber-200 text-xs font-semibold hover:bg-amber-100 transition-colors w-fit"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t('refresh')}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center space-x-2">
          <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Top Level Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-amber-100 shadow-xs">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Ecosystem Members</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{totalUsersCount}</p>
          <p className="text-xs text-gray-500 mt-1">
            {roleDist.artisan || 0} Artisans • {roleDist.buyer || 0} Buyers
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-amber-100 shadow-xs">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Catalog Inventory</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{totalProductsCount}</p>
          <p className="text-xs text-gray-500 mt-1">
            {prodStatus.listed || 0} Listed • {prodStatus.flagged || 0} Flagged
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-amber-100 shadow-xs">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Verified Artisans</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{verificationDist.verified || 0}</p>
          <p className="text-xs text-gray-500 mt-1">
            {verificationDist.pending || 0} Pending reviews
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-amber-100 shadow-xs">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Inquiry Resolution</p>
          <p className="text-2xl font-bold text-[#1B365D] mt-1">{enqStats.resolution_rate_percent || 100}%</p>
          <p className="text-xs text-gray-500 mt-1">
            {enqStats.resolved || 0} of {enqStats.total || 0} inquiries resolved
          </p>
        </div>
      </div>

      {/* Two-Column Analytics Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* User Ecosystem Distribution */}
        <div className="bg-white p-6 rounded-xl border border-amber-100 shadow-xs space-y-4">
          <div className="flex items-center space-x-2 border-b pb-3 border-gray-100">
            <Users className="w-5 h-5 text-[#C85A32]" />
            <h3 className="font-bold text-sm text-[#1B365D]">{t('adminRoleDistribution')}</h3>
          </div>

          <div className="space-y-3">
            {[
              { role: 'Artisans', count: roleDist.artisan || 0, color: 'bg-[#C85A32]' },
              { role: 'Buyers (Patrons)', count: roleDist.buyer || 0, color: 'bg-[#1B365D]' },
              { role: 'Platform Admins', count: roleDist.admin || 0, color: 'bg-amber-500' },
            ].map((item) => {
              const pct = totalUsersCount > 0 ? Math.round((item.count / totalUsersCount) * 100) : 0;
              return (
                <div key={item.role} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-gray-700">
                    <span>{item.role}</span>
                    <span>
                      {item.count} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                    <div className={`h-full ${item.color} rounded-full`} style={{ width: `${pct}%` }}></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Craft Category Distribution */}
        <div className="bg-white p-6 rounded-xl border border-amber-100 shadow-xs space-y-4">
          <div className="flex items-center space-x-2 border-b pb-3 border-gray-100">
            <ShoppingBag className="w-5 h-5 text-[#C85A32]" />
            <h3 className="font-bold text-sm text-[#1B365D]">{t('adminCategoryDistribution')}</h3>
          </div>

          <div className="space-y-3">
            {catDist.length > 0 ? (
              catDist.map((cat) => {
                const pct = totalProductsCount > 0 ? Math.round((cat.count / totalProductsCount) * 100) : 0;
                return (
                  <div key={cat.name} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold text-gray-700">
                      <span>{cat.name}</span>
                      <span>
                        {cat.count} crafts ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${pct}%` }}></div>
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-gray-400 italic">No category data recorded.</p>
            )}
          </div>
        </div>

        {/* Order Fulfillment Metrics */}
        <div className="bg-white p-6 rounded-xl border border-amber-100 shadow-xs space-y-4">
          <div className="flex items-center space-x-2 border-b pb-3 border-gray-100">
            <Package className="w-5 h-5 text-[#C85A32]" />
            <h3 className="font-bold text-sm text-[#1B365D]">{t('adminOrderTrends')}</h3>
          </div>

          <div className="divide-y divide-gray-100">
            {orderMetrics.length > 0 ? (
              orderMetrics.map((om) => (
                <div key={om.status} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <span className="font-semibold text-gray-800 capitalize">{om.status}</span>
                    <p className="text-[11px] text-gray-400">{om.count} order(s)</p>
                  </div>
                  <span className="font-bold text-[#1B365D]">₹{om.total_amount.toLocaleString('en-IN')}</span>
                </div>
              ))
            ) : (
              <p className="text-xs text-gray-400 italic">No orders recorded yet.</p>
            )}
          </div>
        </div>

        {/* Artisan Verification Status */}
        <div className="bg-white p-6 rounded-xl border border-amber-100 shadow-xs space-y-4">
          <div className="flex items-center space-x-2 border-b pb-3 border-gray-100">
            <ShieldCheck className="w-5 h-5 text-[#C85A32]" />
            <h3 className="font-bold text-sm text-[#1B365D]">Artisan Verification Breakdown</h3>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200">
              <span className="text-emerald-800 font-semibold">Verified Artisans</span>
              <p className="text-xl font-bold text-emerald-900 mt-1">{verificationDist.verified || 0}</p>
            </div>
            <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
              <span className="text-amber-800 font-semibold">Pending Review</span>
              <p className="text-xl font-bold text-amber-900 mt-1">{verificationDist.pending || 0}</p>
            </div>
            <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
              <span className="text-gray-700 font-semibold">Unverified Profiles</span>
              <p className="text-xl font-bold text-gray-800 mt-1">{verificationDist.unverified || 0}</p>
            </div>
            <div className="p-3 bg-red-50 rounded-lg border border-red-200">
              <span className="text-red-800 font-semibold">Rejected Reviews</span>
              <p className="text-xl font-bold text-red-900 mt-1">{verificationDist.rejected || 0}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminAnalyticsPage;
