// Shared display maps for report priority, status and category.
export const PRIORITY_COLORS = {
  critical: 'bg-red-100 text-red-700 border border-red-300',
  high: 'bg-orange-100 text-orange-700 border border-orange-200',
  medium: 'bg-yellow-100 text-yellow-700 border border-yellow-200',
  low: 'bg-green-100 text-green-700 border border-green-200',
};

export const STATUS_COLORS = {
  pending: 'bg-gray-100 text-gray-600',
  in_progress: 'bg-blue-100 text-blue-700',
  resolved: 'bg-green-100 text-green-700',
};

export const CAT_ICONS = { electrical: '⚡', roads: '🛣️', water: '💧', sanitation: '🧹', public_property: '🏛️', other: '📋' };
