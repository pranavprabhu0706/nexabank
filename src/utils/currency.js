// src/utils/currency.js
// ALL monetary values stored as integers in paise (1 INR = 100 paise)
// Convert to Rupees ONLY at render time

/**
 * Convert Rupees (user input) to Paise (storage)
 * @param {number|string} rupees
 * @returns {number} integer paise
 */
export function rupeesToPaise(rupees) {
  const amount = parseFloat(rupees);
  if (isNaN(amount) || amount < 0) throw new Error('Invalid amount');
  return Math.round(amount * 100);
}

/**
 * Convert Paise (storage) to Rupees (display)
 * @param {number} paise
 * @returns {number}
 */
export function paiseToRupees(paise) {
  return paise / 100;
}

/**
 * Format paise as INR currency string
 * @param {number} paise
 * @returns {string} e.g. "₹1,23,456.78"
 */
export function formatCurrency(paise) {
  if (paise === undefined || paise === null) return '₹0.00';
  const rupees = paiseToRupees(paise);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(rupees);
}

/**
 * Format paise as compact INR string (e.g. ₹1.2L)
 * @param {number} paise
 * @returns {string}
 */
export function formatCurrencyCompact(paise) {
  const rupees = paiseToRupees(paise);
  if (rupees >= 10000000) return `₹${(rupees / 10000000).toFixed(2)}Cr`;
  if (rupees >= 100000) return `₹${(rupees / 100000).toFixed(2)}L`;
  if (rupees >= 1000) return `₹${(rupees / 1000).toFixed(1)}K`;
  return formatCurrency(paise);
}

/**
 * Validate paise amount is positive integer
 */
export function isValidPaise(paise) {
  return Number.isInteger(paise) && paise > 0;
}
