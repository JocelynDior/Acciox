# Acciox database (Supabase / Postgres)

The whole database is built by 12 SQL files in `supabase/migrations/`. Later phases never add, rename or remove a table or column.

## How to run the files

1. Supabase dashboard, then **SQL Editor**, then **New query**.
2. Paste one file, click **Run**. Each must say "Success. No rows returned."
3. Run them in this order: `001_core.sql` to `012_realtime.sql`.
4. Every file is safe to run twice.

Check that everything exists (expected result: 26, 72, 0, 3):

```sql
select
  (select count(*) from pg_tables where schemaname = 'public') as tables,
  (select count(*) from pg_policies where schemaname = 'public') as policies,
  (select count(*) from pg_tables where schemaname = 'public' and not rowsecurity) as no_rls,
  (select count(*) from storage.buckets) as buckets;
```

## Make yourself the first admin

Do this once, AFTER the sign-up page is live (Phase 8) and you have signed up in the app. Every new account starts as a pending client, so someone has to be promoted by hand the first time. Run it in the SQL Editor (the editor is allowed to change roles; the website is not):

```sql
update public.profiles
set role = 'admin', status = 'active', approved_at = now()
where lower(email) = lower('YOUR-SIGN-UP-EMAIL@example.com');
```

It should say "Success. 1 row affected" style output. Sign out and back in, and the app opens the admin home.

## Files

| File | What it creates |
|---|---|
| `001_core.sql` | `profiles`, the sign-up trigger, the role/status lock, helper functions `is_admin`, `is_active`, `is_staff`, `has_company_access` |
| `002_companies.sql` | `companies`, `company_clients`, `company_staff` |
| `003_connectors.sql` | `connector_connections` (tokens stored encrypted), `sync_logs` |
| `004_accounting.sql` | `accounts`, `transactions`, `bank_lines`, `invoices`, `payroll_runs`, `payroll_lines`, `expense_claims`, `reconciliations` |
| `005_ai_proposals.sql` | `ai_runs`, `proposals`, `app_settings`, `audit_logs` |
| `006_tax.sql` | `tax_reports` (one active per country and year), `tax_report_warnings`, `set_updated_at()` |
| `007_chat.sql` | `conversations`, `conversation_members`, `messages`, helpers `is_conversation_member`, `shares_conversation_with` |
| `008_misc.sql` | `notifications`, `spreadsheets`, `employees`, link from `payroll_lines.employee_id` to `employees` |
| `009_rls_policies.sql` | Row Level Security: who may read and write each row |
| `010_indexes.sql` | Indexes for speed |
| `011_storage.sql` | Buckets `company-logos` (public), `avatars` (public), `receipts` (private) and their rules |
| `012_realtime.sql` | Live updates for `messages`, `notifications`, `proposals` |

## Table map

- **People:** `profiles` (role: admin, accountant, bookkeeper, client; status: pending, active, suspended).
- **Companies:** `companies`. A client is linked by `company_clients` (read only). Staff who imported a company are linked by `company_staff`. Admin sees every company.
- **Plug-ins:** `connector_connections` (Xero / QuickBooks) and `sync_logs`.
- **Books:** `accounts`, `transactions`, `bank_lines`, `reconciliations`, `invoices`, `expense_claims`, `employees`, `payroll_runs`, `payroll_lines`. All hang off `company_id`.
- **AI:** `ai_runs` (each AI call), `proposals` (what the AI suggests; a human approves or rejects), `app_settings`, `audit_logs`.
- **Tax:** `tax_reports` and `tax_report_warnings`. A company's report is the ACTIVE `tax_reports` row where `country` = the company's `tax_country` and `tax_year` = the transaction's year. There is no direct link.
- **Chat:** `conversations` (kind: private, company, ai), `conversation_members`, `messages` (`sender_id` null = the AI).
- **Other:** `notifications`, `spreadsheets`.

## Security rules in short

- Everything is denied unless a policy allows it. Signed-out visitors get nothing.
- The server (Render) uses the service-role key, which skips these rules. It does every sensitive write.
- New sign-ups are always a **pending client**. Nobody can pick a role, and a signed-in user can never change their own `role`, `status` or approval fields.
- A pending or suspended user sees nothing, except their own profile, their own notifications, and the conversations they belong to (suspended users lose chat).
- A client reads only the companies in `company_clients`, and cannot write, see proposals, connectors, tax reports or settings.
- Staff work only inside the companies in `company_staff`. They cannot read the encrypted connector tokens (those columns are not granted to the website at all).
- Only an admin can make a tax report `active`. Staff can save `draft` and `pending` reports.
- Admin cannot read other people's private chats through the website.

## Choices that were not in the plan

These were decided while writing the files. Change them before later phases depend on them:

- Upload limits: logos and avatars 2 MB (png, jpeg, webp; logos also svg); receipts 10 MB (png, jpeg, webp, pdf).
- Status values on invoices (`draft, sent, paid, overdue`), payroll runs (`draft, approved, paid`), expense claims (`submitted, approved, rejected`), proposals (`pending, approved, rejected, edited, applied, failed`), AI runs (`running, done, failed`).
- Columns of `sync_logs`: `connection_id, provider, status, message, detail, created_at`.
- Only admins read `app_settings` and `audit_logs`.
- Staff cannot look up other users' profiles directly; user lookups go through the server.
- Usernames are stored lower case and must be unique ignoring case.
