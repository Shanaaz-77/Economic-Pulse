// Number and Currency Formatting Utilities for Indian and Global Macro Standards

export function formatINR(amount, compact = false) {
  if (amount === undefined || amount === null) return 'N/A';
  if (compact) {
    if (amount >= 1e7) return `₹${(amount / 1e7).toFixed(2)} Cr`;
    if (amount >= 1e5) return `₹${(amount / 1e5).toFixed(2)} L`;
    if (amount >= 1e3) return `₹${(amount / 1e3).toFixed(1)} K`;
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  }).format(amount);
}

export function formatPercent(value, decimals = 1, includeSign = false) {
  if (value === undefined || value === null) return 'N/A';
  const sign = includeSign && value > 0 ? '+' : '';
  return `${sign}${Number(value).toFixed(decimals)}%`;
}

export function formatDate(dateString) {
  if (!dateString) return '';
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return dateString;
  return new Intl.DateTimeFormat('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  }).format(d);
}
