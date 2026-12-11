# AGENTS.md — Ledger Book (`cosmetic-ledger`)

## 1. Project Overview

- **Product:** Multi-tenant Retail POS, Inventory & Accounting SaaS (`Ledger Book`, repo: `cosmetic-ledger`) designed for local retail shops in Myanmar (general retail & cosmetics).
- **Tech Stack:** Next.js (App Router), TypeScript, Tailwind CSS, Prisma ORM, PostgreSQL, `lucide-react`, `bcryptjs`.
- **Roles:**
  - `ADMIN`: SaaS platform owner (manages shop tenants, subscriptions, categories, announcements, demo accounts, and audit logs).
  - `USER`: Individual shop tenant (isolated strictly by `userId`).

## 2. Critical Domain & Accounting Rules (DO NOT VIOLATE)

1. **Strict Tenant Isolation:** Every database query or mutation in the `USER` workspace MUST filter by `userId: user.id` and exclude soft-deleted rows (`deletedAt: null`) where applicable. Never leak records across shops.
2. **Timezone & Date Format:**
   - Business dates (`orderDate`, `date`, `paidDate`, `subscriptionEndsAt`) are stored as `YYYY-MM-DD` strings in **Asia/Yangon (`+06:30`)** time via `getTodayYangonISO()` in `src/lib/date.ts`.
   - Always use `Asia/Yangon` when formatting timestamps (`createdAt`, `updatedAt`).
3. **Currency & Payment Channels:**
   - Currency is Myanmar Kyat (`MMK`), stored as integers and formatted via `formatMMK()`.
   - Supported payment methods (`PAYMENT_METHODS` in `src/lib/constants.ts`): `CASH`, `KPAY`, `WAVEPAY`, `AYAPAY`.
4. **Inventory & Profit Integrity:**
   - Current stock is computed dynamically from `StockIn` + `StockAdjustment` - `OrderItem` (accounting for `returnedQty`).
   - Costing uses Weighted Average Cost (WAC); net revenue and gross/net profit must always deduct `returnedQty`, `discount`, `Expense`, and `DAMAGED`/`EXPIRED` stock write-offs.
   - Respect Month-End Period Lock rules before mutating closed-period transactions.

## 3. Database & Prisma Conventions

- **Schema:** `prisma/schema.prisma`
- **Safe User Deletion:** `OrderItem.productId` uses `onDelete: Restrict` to protect historical sales from accidental product deletion. Never call raw `prisma.user.delete()` directly—always use `deleteShopUsersSafely(userIds)` from `src/lib/demo-shop-seed.ts`, which deletes child records in dependency order inside a `$transaction`:
  `SalesReturnItem` → `SalesReturn` → `CustomerPayment` / `SupplierPayment` → `OrderItem` → `Order` → `StockIn` / `StockAdjustment` / `Expense` → `Product` / `Customer` / `Supplier` → `SubscriptionPayment` / `SystemAnnouncement` → `User`.
- **Commands:**
  - Sync schema: `npx prisma db push`
  - Regenerate client: `npx prisma generate` (also runs automatically on `postinstall` and `build`).

## 4. Folder & Architecture Conventions

- `src/app/(dashboard)/` — Main authenticated workspace (`/`, `/sales`, `/products`, `/customers`, `/suppliers`, `/cashbook`, `/expenses`, `/reports`, and `/admin/*`).
- `src/actions/` — Server Actions (`admin.actions.ts`, etc.). Keep business logic and validation in Server Actions; keep seeding/cleanup utilities in `src/lib/`.
- `src/components/` — Modular UI components (`admin/AdminAuditLogCard.tsx`, `admin/AdminAnnouncementBox.tsx`, etc.).
- `src/lib/` — Shared utilities (`prisma.ts`, `auth.ts`, `date.ts`, `constants.ts`, `demo-shop-seed.ts`).

## 5. UI / UX & Bilingual Guidelines

- **Theme:** Dark navy surface (`#0F121D` base, `#171B2B` cards, `#2C334D` borders) with Rose/Pink (`rose-500` / `pink-600`) primary accents and monospace (`font-mono`) for all currency figures, dates, and `@username` handles.
- **Language:** Support bilingual English & Myanmar (Burmese) labels naturally where user-facing shop workflows require clarity.
- **Performance:** Paginate or limit large lists (e.g., `take: 300` server fetch with `slice(0, 10)` default UI view + date filters) and prefer Prisma `_sum` / `groupBy` aggregations over loading full tables into memory.

## 6. Git & Deployment Workflow

- Develop on `test-dev` branch; verify `npm run build` passes cleanly before merging into `main` for Vercel production deployment.
- Never commit `.env` secrets or expose `JWT_SECRET` / `DATABASE_URL`.
