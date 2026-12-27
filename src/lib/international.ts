/**
 * International market layer (branch: international, 2026-12-27).
 *
 * India keeps the existing INR/Razorpay workflow. Foreign accounts
 * are priced in USD by region and pay through a Merchant of Record
 * (Dodo Payments first), which is the legal seller to the foreign
 * customer and handles customer-side VAT/GST/sales tax.
 *
 * Billing country decides the price. IP address is only a hint and
 * is never trusted for pricing.
 */

export type BillingCountry = 'IN' | 'AE' | 'KE' | 'PH' | 'OTHER';
export type IntlRegion = 'india' | 'gulf' | 'emerging' | 'developed';
export type IntlPlanId = 'pro' | 'business' | 'multi_branch';
export type BillingInterval = 'monthly' | 'annual';
export type IntlAddonType = 'branch' | 'user';

export interface IntlCountry {
  code: BillingCountry;
  slug: string;
  name: string;
  region: IntlRegion;
  audience: string;
  headline: string;
  subhead: string;
  useCases: string[];
  sampleLetters: string[];
  localNote: string;
}

export const INTL_COUNTRIES: IntlCountry[] = [
  {
    code: 'AE',
    slug: 'uae',
    name: 'United Arab Emirates',
    region: 'gulf',
    audience: 'SMEs, trading companies, clinics, schools and service businesses',
    headline: 'Professional letters and notices for UAE businesses',
    subhead:
      'Write once, personalise for every customer, tenant, patient, student or employee — on your letterhead, with reference numbers, print-ready PDF and email.',
    useCases: [
      'Payment reminders and statement letters for customers',
      'Tenancy, service and maintenance notices',
      'HR letters: offer, confirmation, warning and experience',
      'Clinic, school and institute circulars and reminders',
      'Bulk letters for branches with separate sender profiles',
    ],
    sampleLetters: [
      'Payment reminder to customer',
      'Rent / service charge reminder',
      'Offer of employment',
      'Employee warning letter',
      'Experience certificate',
      'Business quotation covering letter',
      'Clinic appointment reminder',
      'School fee reminder',
      'Office circular / announcement',
      'No-objection certificate (NOC) request',
    ],
    localNote:
      'English templates are ready now. Arabic letter support follows the same letterhead and reference-number workflow; check right-to-left output with our team during pilot onboarding.',
  },
  {
    code: 'KE',
    slug: 'kenya',
    name: 'Kenya',
    region: 'emerging',
    audience: 'SACCOs, cooperatives, microfinance and member organisations',
    headline: 'Member letters and notices for Kenyan SACCOs',
    subhead:
      'Loan reminders, guarantor notices, AGM circulars and member letters — personalised from your member list, on your letterhead, with outward/reference numbers.',
    useCases: [
      'Loan repayment and arrears reminder letters',
      'Guarantor notification letters',
      'AGM notice, dividend and member circulars',
      'KYC / account update request letters',
      'Branch-wise sender profiles with departments and team roles',
    ],
    sampleLetters: [
      'Loan repayment reminder',
      'Arrears / default notice',
      'Guarantor notification',
      'AGM notice to members',
      'Dividend payment notice',
      'KYC update request',
      'Account dormancy notice',
      'Member welcome letter',
      'Staff appointment letter',
      'Public notice / press release',
    ],
    localNote:
      'Built for the same cooperative workflow Swalekhani already runs in India: import members, write once, print/PDF/email personalised letters, and publish public notices.',
  },
  {
    code: 'PH',
    slug: 'philippines',
    name: 'Philippines',
    region: 'emerging',
    audience: 'Credit, multipurpose and community cooperatives',
    headline: 'Member letters and notices for Philippine cooperatives',
    subhead:
      'Loan reminders, general assembly notices and member circulars in clear English — personalised for every member, on your cooperative letterhead.',
    useCases: [
      'Loan collection and reminder letters',
      'General assembly notice and member circulars',
      'Share capital and savings reminders',
      'Delinquency and restructuring notices',
      'Branch/sender profiles for head office and branches',
    ],
    sampleLetters: [
      'Loan payment reminder',
      'Delinquency notice',
      'General assembly notice',
      'Share capital reminder',
      'Savings account notice',
      'Member welcome letter',
      'Board resolution covering letter',
      'Employee appointment letter',
      'Community announcement',
      'Public notice / press release',
    ],
    localNote:
      'English-first workflow with the same bulk-letter engine: member database, merge fields, outward numbers, notices, birthdays and team logins.',
  },
];

export const SIGNUP_COUNTRIES: { code: BillingCountry; label: string }[] = [
  { code: 'IN', label: 'India' },
  { code: 'AE', label: 'United Arab Emirates' },
  { code: 'KE', label: 'Kenya' },
  { code: 'PH', label: 'Philippines' },
  { code: 'OTHER', label: 'Other country' },
];

export function normalizeBillingCountry(value: unknown): BillingCountry {
  const v = String(value ?? '').trim().toUpperCase();
  if (v === 'AE' || v === 'KE' || v === 'PH' || v === 'OTHER') return v;
  return 'IN';
}

export function regionForCountry(country: BillingCountry): IntlRegion {
  if (country === 'IN') return 'india';
  if (country === 'AE') return 'gulf';
  if (country === 'KE' || country === 'PH') return 'emerging';
  return 'developed';
}

export function countryBySlug(slug: string): IntlCountry | undefined {
  return INTL_COUNTRIES.find((c) => c.slug === slug);
}

export function countryByCode(code: BillingCountry): IntlCountry | undefined {
  return INTL_COUNTRIES.find((c) => c.code === code);
}

export interface IntlPlanPrice {
  planId: IntlPlanId;
  name: string;
  monthlyUsd: number;
  annualUsd: number;
  branches: number;
  users: number;
  letters: string;
  emails: string;
}

/** USD list prices. Annual = 10 x monthly (2 months free). */
export const INTL_PRICING: Record<Exclude<IntlRegion, 'india'>, {
  plans: IntlPlanPrice[];
  extraBranchMonthlyUsd: number;
  extraUserMonthlyUsd: number;
}> = {
  gulf: {
    plans: [
      { planId: 'pro', name: 'Pro', monthlyUsd: 19, annualUsd: 190, branches: 1, users: 3, letters: '5,000 letters / month', emails: 'Email up to 2,000 / month' },
      { planId: 'business', name: 'Business', monthlyUsd: 49, annualUsd: 490, branches: 5, users: 15, letters: 'Unlimited print / PDF letters', emails: 'Email fair-use 20,000 / month' },
      { planId: 'multi_branch', name: 'Multi-Branch', monthlyUsd: 99, annualUsd: 990, branches: 10, users: 30, letters: 'Unlimited print / PDF letters', emails: 'Email fair-use 50,000 / month' },
    ],
    extraBranchMonthlyUsd: 9,
    extraUserMonthlyUsd: 3,
  },
  developed: {
    plans: [
      { planId: 'pro', name: 'Pro', monthlyUsd: 19, annualUsd: 190, branches: 1, users: 3, letters: '5,000 letters / month', emails: 'Email up to 2,000 / month' },
      { planId: 'business', name: 'Business', monthlyUsd: 49, annualUsd: 490, branches: 5, users: 15, letters: 'Unlimited print / PDF letters', emails: 'Email fair-use 20,000 / month' },
      { planId: 'multi_branch', name: 'Multi-Branch', monthlyUsd: 99, annualUsd: 990, branches: 10, users: 30, letters: 'Unlimited print / PDF letters', emails: 'Email fair-use 50,000 / month' },
    ],
    extraBranchMonthlyUsd: 9,
    extraUserMonthlyUsd: 3,
  },
  emerging: {
    plans: [
      { planId: 'pro', name: 'Pro', monthlyUsd: 9, annualUsd: 90, branches: 1, users: 3, letters: '5,000 letters / month', emails: 'Email up to 2,000 / month' },
      { planId: 'business', name: 'Business', monthlyUsd: 24, annualUsd: 240, branches: 5, users: 15, letters: 'Unlimited print / PDF letters', emails: 'Email fair-use 20,000 / month' },
      { planId: 'multi_branch', name: 'Multi-Branch', monthlyUsd: 49, annualUsd: 490, branches: 10, users: 30, letters: 'Unlimited print / PDF letters', emails: 'Email fair-use 50,000 / month' },
    ],
    extraBranchMonthlyUsd: 5,
    extraUserMonthlyUsd: 2,
  },
};

export function pricingForCountry(country: BillingCountry) {
  const region = regionForCountry(country);
  if (region === 'india') return null;
  return { region, ...INTL_PRICING[region] };
}

export function formatUsd(amount: number): string {
  return `$${amount.toLocaleString('en-US')}`;
}

/**
 * Dodo product IDs live in env, never in code. One subscription
 * product per region x plan x interval, plus add-on products.
 * Example: DODO_PRODUCT_GULF_PRO_MONTHLY=pdt_...
 */
export function dodoProductEnvKey(args: {
  region: Exclude<IntlRegion, 'india'>;
  planId?: IntlPlanId;
  addonType?: IntlAddonType;
  interval: BillingInterval;
}): string {
  const item = args.addonType
    ? `ADDON_${args.addonType.toUpperCase()}`
    : String(args.planId).toUpperCase();
  return `DODO_PRODUCT_${args.region.toUpperCase()}_${item}_${args.interval.toUpperCase()}`;
}

/** Turnover guard for the no-GST operating model (see docs/international.md). */
export const TURNOVER_ALERT_INR = 1_500_000;
export const TURNOVER_PAUSE_INR = 2_000_000;
