# AGENTS.md — Ledger Book (`cosmetic-ledger`)

## 1. Project Overview

- **Product:** Multi-tenant Retail POS, Inventory & Accounting SaaS (`Ledger Book`, repo: `cosmetic-ledger`) designed for local retail shops in Myanmar (general retail & cosmetics).
- **Tech Stack:** Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, Prisma ORM (custom output at `src/generated/prisma`), PostgreSQL, `lucide-react`, `bcryptjs`.
- **Roles:**
  - `ADMIN`: SaaS platform owner (manages shop tenants, subscriptions, product categories, announcements, demo accounts, and audit logs).
  - `USER`: Individual shop tenant (strictly isolated by `userId`).

## 2. Critical Domain & Accounting Rules (DO NOT VIOLATE)

1. **Strict Tenant Isolation:** Every database query or mutation in the `USER` workspace MUST filter by `userId: user.id` and exclude soft-deleted rows (`deletedAt: null`) where applicable. Never leak records across shops.
2. **Timezone & Date Format:**
   - Business dates (`orderDate`, `date`, `paidDate`, `subscriptionEndsAt`) are stored as `YYYY-MM-DD` strings in **Asia/Yangon (`+06:30`)** time via `getTodayYangonISO()` in `src/lib/date.ts`.
   - Always use `Asia/Yangon` when formatting timestamps (`createdAt`, `updatedAt`).
3. **Currency & Payment Channels:**
   - Currency is Myanmar Kyat (`MMK`), stored as integers and formatted via `formatMMK()`.
   - Supported payment methods (`PAYMENT_METHODS` in `src/lib/constants.ts`): `CASH`, `KPAY`, `WAVEPAY`, `AYAPAY`.
4. **Inventory, Profit & Period Lock Integrity:**
   - Current stock is computed dynamically from `StockIn` + `StockAdjustment` - `OrderItem` (accounting for `returnedQty`).
   - Costing uses Weighted Average Cost (WAC); net revenue and gross/net profit must always deduct `returnedQty`, `discount`, `Expense`, and `DAMAGED`/`EXPIRED` stock write-offs.
   - **Month-End Period Lock (`src/lib/period-lock.ts`):** Always enforce period lock validation before creating, editing, or deleting backdated financial/inventory transactions.

## 3. Database & Prisma Conventions

- **Generated Client:** Prisma client is generated to `src/generated/prisma` (`client.ts`, `models/*`). Always import Prisma types/client via `@/lib/prisma` or `@/generated/prisma/client`.
- **Models:** `User`, `ProductCategory`, `Product`, `StockIn`, `StockAdjustment`, `Customer`, `Order`, `OrderItem`, `SalesReturn`, `SalesReturnItem`, `CustomerPayment`, `Supplier`, `SupplierPayment`, `Expense`, `CashbookEntry`, `SubscriptionPayment`, `SystemAnnouncement`, `AdminAuditLog`.
- **Safe User Deletion:** `OrderItem.productId` uses `onDelete: Restrict` to protect historical sales from accidental product deletion. Never call raw `prisma.user.delete()` directly—always use `deleteShopUsersSafely(userIds)` from `src/lib/demo-shop-seed.ts`, which deletes child records in dependency order inside a `$transaction`:
  `SalesReturnItem` → `SalesReturn` → `CustomerPayment` / `SupplierPayment` → `OrderItem` → `Order` → `StockIn` / `StockAdjustment` / `Expense` → `Product` / `Customer` / `Supplier` → `SubscriptionPayment` / `SystemAnnouncement` → `User`.
- **Commands:**
  - Sync schema: `npx prisma db push`
  - Regenerate client: `npx prisma generate` (runs automatically via `postinstall` and `build` scripts).

## 4. Directory Structure & Architecture

- `src/proxy.ts` — Route protection, session verification, and role-based access routing.
- `src/actions/` — Server Actions (`admin.actions.ts`, `announcement.actions.ts`, `auth.actions.ts`, `cashbook.actions.ts`, `customer.actions.ts`, `expense.actions.ts`, `export.actions.ts`, `order.actions.ts`, `settings.actions.ts`, `stock.actions.ts`, `supplier.actions.ts`).
- `src/app/`
  - `(dashboard)/` — Authenticated workspace (`/`, `/sales`, `/products`, `/customers`, `/customers/[id]`, `/suppliers`, `/suppliers/[id]`, `/cashbook`, `/expenses`, `/reports`, `/settings`, `/admin/users`, `/admin/categories`).
  - `api/announcements/route.ts` — Live announcement polling/fetch endpoint.
  - `login/page.tsx` — Authentication entry point.
  - `manifest.ts` & `favicon.ico` — PWA manifest and app icon metadata.
- `src/components/`
  - `admin/` — `AdminAnnouncementBox`, `AdminAuditLogCard`, `CategoryManagementClient`, `UserManagementClient`.
  - `cashbook/` — `CashbookClient`.
  - `customers/` — `CustomerDetailClient`, `CustomersClient`.
  - `dashboard/` — `AnnouncementBanner`.
  - `expenses/` — `ExpensesClient`.
  - `layout/` — `AppShell`.
  - `products/` — `ProductsClient`.
  - `reports/` — `ReportsClient`.
  - `sales/` — `ReceiptVoucherModal`, `SalesClient`, `SalesReturnModal`.
  - `settings/` — `SettingsClient`.
  - `shared/` — Reusable domain & mobile UI (`BottomDrawer`, `DatePicker`, `EntityCombobox`, `ExcelExportButton`, `PaymentMethodPicker`, `VoucherCard`).
  - `suppliers/` — `SupplierDetailClient`, `SuppliersClient`.
  - `ui/` — shadcn/ui primitives.
- `src/lib/` — Core utilities (`auth.ts`, `constants.ts`, `date.ts`, `demo-shop-seed.ts`, `period-lock.ts`, `prisma.ts`, `utils.ts`).

## 5. UI / UX & Performance Guidelines

- **Theme:** Dark navy surface (`#0F121D` base, `#171B2B` cards, `#2C334D` borders) with Rose/Pink (`rose-500` / `pink-600`) primary accents and monospace (`font-mono`) for all currency figures, dates, and `@username` handles.
- **Mobile-First UX:** Use `BottomDrawer` and `PaymentMethodPicker` / `EntityCombobox` patterns consistently across POS and ledger modals; support bilingual English & Myanmar (Burmese) labels naturally.
- **Query Performance:** Limit large list queries (e.g., `take: 300` server fetch with `slice(0, 10)` default UI view + date filters as in `AdminAuditLogCard`) and prefer Prisma `_sum` / `groupBy` aggregations over loading full tables into memory.

## 6. Git & Deployment Workflow

- Develop on `test-dev` branch; verify `npm run build` passes cleanly before merging into `main` for Vercel production deployment.
- Never commit `.env` secrets or expose `JWT_SECRET` / `DATABASE_URL`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
