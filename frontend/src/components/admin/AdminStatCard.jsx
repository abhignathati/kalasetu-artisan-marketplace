import React from 'react';

/**
 * AdminStatCard - Clean card for dashboard metrics.
 */
export const AdminStatCard = ({ title, value, subtitle, icon: Icon, color = 'terracotta' }) => {
  const colorThemes = {
    terracotta: 'bg-[#C85A32]/10 text-[#C85A32] border-[#C85A32]/20',
    navy: 'bg-[#1B365D]/10 text-[#1B365D] border-[#1B365D]/20',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    purple: 'bg-purple-50 text-purple-700 border-purple-200',
  };

  const themeClass = colorThemes[color] || colorThemes.terracotta;

  return (
    <div className="bg-white rounded-xl p-5 border border-amber-100/60 shadow-sm hover:shadow transition-shadow">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{title}</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{value}</p>
        </div>
        {Icon && (
          <div className={`p-3 rounded-lg border ${themeClass}`}>
            <Icon className="w-6 h-6" />
          </div>
        )}
      </div>
      {subtitle && <p className="mt-2 text-xs text-gray-500">{subtitle}</p>}
    </div>
  );
};

export default AdminStatCard;
