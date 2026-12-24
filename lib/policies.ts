// Single source of truth for warranty/return/COD numbers shown across the
// site (homepage, marquee, product cards/pages, cart, FAQ, warranty/returns
// pages, structured data, metadata). Before this file existed these numbers
// were hardcoded independently in ~15 files — consistent by luck, not by
// construction. Change a number here, not at each call site.
//
// Values below are taken from the actual policy pages that already exist
// (app/warranty/WarrantyContent.tsx, app/returns/page.tsx) — these are the
// real, currently-published Lapshark policies, not invented numbers.
export const STORE_POLICIES = {
  warrantyMonths: 6,
  warrantyLabel: "6-Month Warranty",

  returnDays: 14,
  returnLabel: "14-Day Returns",
  returnPickupFree: true,
  // Real conditions from app/returns/page.tsx — kept here so return-policy
  // copy anywhere else on the site can't drift from what that page (the
  // actual policy of record) says. This is deliberately NOT "no questions
  // asked" — a return still has to meet these to be accepted.
  returnConditions: [
    "The return request is initiated within 14 days of delivery.",
    "The product is in the same condition as received (no new scratches/dents).",
    "All original accessories (charger, cable) are included.",
    "The device has not been tampered with or opened.",
    "The warranty seal is intact.",
  ],
  refundWindowLabel: "5-7 business days",
  restockingFeeMaxPercent: 20,

  // From WarrantyContent.tsx: battery is covered under the *same* 6-month
  // warranty, only if fully dead — not a separate/shorter battery-specific
  // term. app/contact/ContactClient.tsx previously claimed "batteries
  // covered for 3 months", which contradicted this; fixed to match.
  batteryPolicyLabel: "Battery covered under the standard 6-month warranty if it stops working entirely — wear-related capacity loss isn't covered.",
  // Guaranteed battery backup from the offline customer warranty policy (per
  // business owner). Shown on the Quality Report card in place of a battery
  // health percentage.
  batteryBackupLabel: "2 Hours",
  batteryBackupStatusLabel: "Backup Warranty Included",

  qualityCheckPoints: 40,
  qualityCheckLabel: "40+ Point Quality Check",

  // COD is pan-India wherever the courier (Delhivery) collects cash on
  // delivery (owner decision, 2026-11-10; Bangalore-only from 2026-11-03
  // until then). Checkout asks the backend's pincode check whether COD is
  // offered for the address, and the backend's createOrder re-checks it.
  // Copy must not promise every pincode: some are prepaid-only.
  codAvailable: true,
  // Per unit ordered, not per order: 5 laptops = ₹2,500 (owner decision,
  // 2026-12-24). For a cart's actual advance use getCodAdvance in
  // lib/pricing.ts; the backend's utils/codAdvance.ts is what's charged.
  codAdvancePerUnit: 500,
  codCoverageLabel: "across India, on pincodes where our courier collects cash",

  // Bangalore-only delivery speed, confirmed by the business owner on
  // 2026-11-02 (same-day was proposed in an SEO plan and rejected as not
  // reliably true). Pan-India timing is separate: ContactClient's FAQ says
  // dispatch within 24h, 2-5 business days.
  bangaloreDeliveryLabel: "Next-day delivery across Bangalore",

  // Paid warranty extensions offered at checkout (admin/products config) —
  // real add-on pricing, not part of the free standard warranty above.
  extendedWarrantyOptions: [
    { label: "6 Months Warranty", months: 6, price: 0 },
    { label: "1 Year Warranty", months: 12, price: 1500 },
    { label: "2 Year Warranty", months: 24, price: 2999 },
  ],

  // The only concretely-stated support hours anywhere in the codebase were
  // the phone card's "Mon-Sat, 10am - 7pm" — everything else that touched
  // support timing (a "24/7 Response Time" label next to email, a "typically
  // responds within 2 hours" line in the page hero) was a separate,
  // contradictory, unsourced claim. Standardized on the one real number;
  // flagged to the business owner as needing confirmation, not guessed.
  // Updated to 7-day (open Sundays too) per business owner confirmation.
  supportHoursLabel: "Mon-Sun, 10am - 8:30pm",
  supportResponseLabel: "We typically respond within 2 hours during business hours.",
} as const;

// Below this real stock count, product cards/pages show "Only N left" —
// always the actual `stock` field, never a fabricated countdown. Kept
// separate from STORE_POLICIES since it's a display threshold, not a
// business policy, but centralized here for the same reason: one number,
// not a copy in every component that shows it.
export const LOW_STOCK_THRESHOLD = 3;

// Bangalore pincodes are 560xxx. Only a fallback now: checkout uses it for
// COD when the courier's pincode check gives no COD answer (courier API down,
// or Ekart active). Mirrors isBangalorePincode in the backend's
// services/courier.ts, which applies the same fallback.
export const isCodPincode = (zip?: string | null) => /^560\d{3}$/.test((zip ?? "").trim());
