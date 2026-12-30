import { formatCurrency } from '@/lib/currency';
import { CreditTopUpConfig, CreditTopUpPack, SubscriptionPlan } from '@/lib/types';

export const PAYSTACK_MIN_KOBO = 10000;

export interface TopUpBounds {
  rateKobo: number;
  minFloorCredits: number;
  maxCredits: number;
  currency: string;
  isActive: boolean;
}

export function getTopUpBounds(config?: CreditTopUpConfig | null): TopUpBounds {
  const rateKobo = Math.max(1, config?.rate_per_credit_kobo ?? 1400);
  const currency = (config?.currency || 'NGN').toUpperCase();
  const floorByPaystack = currency === 'NGN' ? Math.ceil(PAYSTACK_MIN_KOBO / rateKobo) : 1;
  const minFloorCredits = Math.max(config?.min_credits ?? 10, floorByPaystack);
  const maxCredits = Math.max(minFloorCredits, config?.max_credits ?? 100000);
  const isActive = config ? Boolean(config.is_active) : true;

  return {
    rateKobo,
    minFloorCredits,
    maxCredits,
    currency,
    isActive,
  };
}

export function isValidTopUpCredits(credits: number, bounds: TopUpBounds): boolean {
  if (!bounds.isActive) return false;
  if (!Number.isInteger(credits) || credits < bounds.minFloorCredits || credits > bounds.maxCredits) {
    return false;
  }
  if (bounds.currency === 'NGN' && credits * bounds.rateKobo < PAYSTACK_MIN_KOBO) {
    return false;
  }
  return true;
}

export function isPackEligible(pack: CreditTopUpPack, bounds: TopUpBounds): boolean {
  if (!pack.is_active || !bounds.isActive) return false;
  if (pack.custom_price_kobo !== null && pack.custom_price_kobo !== undefined) {
    return pack.credits >= 1 && (bounds.currency !== 'NGN' || pack.price_kobo >= PAYSTACK_MIN_KOBO);
  }
  return isValidTopUpCredits(pack.credits, bounds);
}

export function formatSubunits(
  subunits: number,
  currency: string = 'NGN',
  trimExactWhole: boolean = false
): string {
  const major = (Number.isFinite(subunits) ? subunits : 0) / 100;
  const isWhole = Math.round(major * 100) % 100 === 0;
  const digits = trimExactWhole && isWhole ? 0 : 2;
  return formatCurrency(major, currency, digits);
}

export type DisplayCurrency = 'USD' | 'NGN';

export function formatPlanPrice(
  plan: Pick<SubscriptionPlan, 'currency' | 'price_ngn' | 'price_usd'>,
  displayCurrency?: DisplayCurrency
): string {
  const cur = (displayCurrency || plan.currency || 'NGN').toUpperCase();
  const amount = cur === 'USD' ? Number(plan.price_usd || 0) : Number(plan.price_ngn || 0);
  return formatCurrency(amount, cur, amount % 1 === 0 ? 0 : 2);
}

export function formatPlanSecondaryPrice(
  plan: Pick<SubscriptionPlan, 'currency' | 'price_ngn' | 'price_usd'>,
  displayCurrency: DisplayCurrency
): string | null {
  if (displayCurrency === 'USD') {
    const ngn = Number(plan.price_ngn || 0);
    return ngn > 0 ? `${formatCurrency(ngn, 'NGN', ngn % 1 === 0 ? 0 : 2)} equiv.` : null;
  }
  const usd = Number(plan.price_usd || 0);
  return usd > 0 ? `${formatCurrency(usd, 'USD', usd % 1 === 0 ? 0 : 2)} equiv.` : null;
}

/**
 * Validates that checkout redirects strictly target trusted HTTPS Paystack hosts
 * without userinfo or custom ports to prevent open redirects.
 */
export function isTrustedPaystackUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const allowedHosts = new Set(['checkout.paystack.com', 'standard.paystack.co']);
    return (
      parsed.protocol === 'https:' &&
      !parsed.username &&
      !parsed.password &&
      parsed.port === '' &&
      allowedHosts.has(parsed.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}
