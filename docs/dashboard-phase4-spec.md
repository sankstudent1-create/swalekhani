# Dashboard Phase 4 — departments, locks, credits, team, audit (2026-12-20, Sanket)

## Plans (letter-credit model)
- Free Trial: 1 database, 50 people, 25 printed letters, 1 sender profile, 0 team users.
  Email + WhatsApp LOCKED. AI limited.
- Pro ₹499/mo: 5 databases, 5,000 people each (25,000), 1,000 letters/mo included,
  extra 50p/letter, 3 sender profiles, 5 team users, email+WhatsApp unlocked.
- Business ₹1,499/mo: 25 databases, 5,000 each (1,25,000), 5,000 letters/mo,
  extra 35p, unlimited profiles, 25 team users.
- Entry pack: ₹199 = 500 letters (top-up, 12-month validity).
- Custom: user picks databases / people each / letters per month / duration;
  billing type prepaid | postpaid (monthly bill) | contract (agreement+invoice).
  Request -> Super Admin review -> custom limits on account.

## Letter credits
- 1 credit = 1 letter generated for print or PDF, per recipient.
- Balance = included monthly + top-up credits - used. Always visible.
- Insufficient balance blocks print/PDF with clear upgrade popup. Data never deleted.
- Usage recorded in cd_usage_events (letters_printed / letters_downloaded).

## Departments + tagging
- Departments: Loan, KYC, Customer Management, Recovery, General + custom name.
- Database tagged to department; sender profile tagged to department.
- Owner can use ALL branches/departments; department user only allotted ones.
- Owner can change role permissions anytime.

## Sender profile lock
- After profile is used for letters (campaign exists with it), core locks:
  organisation, address, header/footer, DESIGNATION locked.
- Always editable: phone, email, signatory NAME.
- Locked change -> "Request change" button -> owner/Super Admin review queue.

## Team logins (Pro/Business/Custom)
- Owner (Creative Director) gets User Management + Setup tabs.
- Owner adds user: name, email, role (Department Head / Staff / Viewer),
  departments, permissions (campaigns, databases, people, analytics, support...).
- Invite email verification; user logs in already linked to owner account.
- Member dashboard shows ONLY allotted tabs/departments. Owner sees/watches all.
- Request-change button available to member users too.

## Super Admin review + AI audit
- Review queue: plan upgrades, custom/postpaid/contract, change requests,
  data/support tickets — manual approve/reject with reason, user notified in thread.
- AI audit flags: credit-usage spikes, repeated profile edits, outward-number
  gaps/duplicates, free-limit abuse, unusual login IPs, bulk deletes.
  Presented as findings with severity; admin reviews manually.
- Revenue/work/loss: MRR by plan, letters printed, postpaid dues, active vs
  dormant users, churn risk — AI summary + manual tables.
- PDF report buttons (Super Admin sections + owner reports) in Swalekhani design.

## Migration
supabase/dashboard-phase4-schema.sql — Sanket runs once in Supabase.
App must stay tolerant before it runs (no crashes, clear messages).
