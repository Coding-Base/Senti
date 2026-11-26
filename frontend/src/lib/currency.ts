export const CURRENCY_SYMBOLS: Record<string, string> = {
  NGN: '₦',
  USD: '$',
  GBP: '£',
  EUR: '€',
  ZAR: 'R',
};

export function getCurrencySymbol(currency?: string): string {
  if (!currency) return '₦';
  return CURRENCY_SYMBOLS[currency.toUpperCase()] || currency;
}

export function formatCurrency(
  amount: number | string | undefined | null,
  currency?: string,
  fractionDigits: number = 0
): string {
  const sym = getCurrencySymbol(currency);
  const num = Number(amount || 0);
  return `${sym}${num.toLocaleString(undefined, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  })}`;
}
