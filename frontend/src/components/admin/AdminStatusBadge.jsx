import React from 'react';

/**
 * AdminStatusBadge - Reusable badge component for users, artisans, products, and orders.
 */
export const AdminStatusBadge = ({ status }) => {
  if (!status) return null;

  const normalized = String(status).toLowerCase();

  const getStyle = () => {
    switch (normalized) {
      case 'active':
      case 'verified':
      case 'approved':
      case 'listed':
      case 'delivered':
      case 'resolved':
      case 'closed':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';

      case 'pending':
      case 'pending_approval':
      case 'placed':
      case 'processing':
      case 'ready_to_ship':
      case 'confirmed':
      case 'open':
      case 'new':
        return 'bg-amber-100 text-amber-800 border-amber-300';

      case 'deactivated':
      case 'rejected':
      case 'cancelled':
        return 'bg-red-100 text-red-800 border-red-300';

      case 'flagged':
        return 'bg-purple-100 text-purple-800 border-purple-300';

      case 'unverified':
      case 'draft':
      default:
        return 'bg-gray-100 text-gray-700 border-gray-300';
    }
  };

  const getLabel = () => {
    return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStyle()}`}
    >
      {getLabel()}
    </span>
  );
};

export default AdminStatusBadge;
