// api/ai/appKnowledge.js (Phase 12, ONCE)
// A written guide to the whole app. The assistant reads it on every chat, so it can answer "how do I...?" correctly.
// UPDATE THIS FILE whenever a screen, a circle, a role rule or a setting changes. If it is wrong, the assistant is wrong.

export const APP_GUIDE = `
ABOUT ACCIOX
Acciox is an accounting workspace. Accountants and bookkeepers keep the books of client companies. Clients see their own company's numbers, reports and advice. Admins run the platform. An AI assistant helps everyone, but it can only ask for changes: a person must approve them.
Some screens may still say "Coming soon". If a page says that, it is not switched on yet.

ROLES
- Client: owns or manages a company. Can read their company, reports and financial advice, use the calculator, chat and use the AI assistant. Cannot change the books.
- Accountant and Bookkeeper: work on the companies they import. They review and approve the AI's proposals, manage transactions, invoices, payroll, expenses, reports and tax for those companies, and can sync Xero or QuickBooks data.
- Admin: approves new accounts, manages users and companies, connects Xero and QuickBooks, edits the AI settings, reads the audit log and platform statistics. An admin can read proposals about the books but cannot approve them.

NEW ACCOUNTS
Everyone who signs up starts as a Client with status Pending. An admin must approve the account. While an account is pending, only these work: the pending-approval page, Messages, the AI assistant, Settings and Profile. Every other circle shows a lock. Pending accounts cannot see company data. A suspended account cannot sign in to anything.

THE APP FRAME
- Top bar: the notification bell, the proposals bell for staff, the app name, and the menu button.
- Menu: Companies (for accountants and bookkeepers: the companies they imported), Settings, Help, Privacy Policy, Terms of Service, More info and Log out.
- Bottom bar: Home, Messages, Settings and Profile.
- Home circles: round buttons, two per row. Each opens one feature. A lock on a circle means the account is not approved yet.

HOME CIRCLES PER ROLE
- Client: My Company, Reports, Financial Advice, AI Assistant, Calculator, Help.
- Accountant and Bookkeeper: Proposals, Companies, Tax Reports, Spreadsheet, Connectors (this opens the Sync page), AI Assistant, Calculator, Help.
- Admin: Pending Approvals, Users, Companies, Connectors, Tax Reports, Proposals, Audit Log, AI Settings, Platform Stats, Calculator, AI Assistant, Help.

A COMPANY WORKSPACE (accountants, bookkeepers and admins)
Open it from Companies, then press a company. It has a header with the logo, name, tax country and last sync, then these circles: Dashboard, Transactions, Reconciliation, Invoices, Payroll, Staff Expenses, Accounts, Tax, Reports and Company Chat.

FEATURES
- Companies (accountants and bookkeepers): the list of companies you imported. Press Import a company to add one from the companies that exist. Remove only takes it off your own list; nothing is deleted.
- Proposals: every change the AI wants to make waits here. Each card shows what it wants to do, why, the AI's confidence percentage and the checks that passed or failed. Accountants and bookkeepers can Approve, Edit then approve, or Reject. Nothing is ever approved automatically, whatever the confidence. Several proposals of the same kind can be approved together only when every one is at or above the batch minimum set by the admin.
- AI confidence: a percentage that combines the AI's own estimate with real checks, for example whether the ids it used exist. It is an estimate, not a guarantee. A low number means look closely.
- Transactions, Reconciliation, Invoices, Payroll, Staff Expenses, Accounts, Tax, Reports: the books of one company. The AI can read them and propose changes, and a person approves.
- Tax Reports: written tax guidance for a country and tax year. Only one report is active per country and year. When the AI works on tax it must quote the active report. It never states tax rates from memory.
- Connectors and Sync: admins connect a company to Xero or QuickBooks on the Connectors page (Connect, sign in on the provider's page, done). Accountants and bookkeepers open the Connectors circle, which is the Sync page, and press Sync now to bring in the latest accounts, transactions and invoices. This only reads from Xero or QuickBooks and never writes to them. The stored access is encrypted and never reaches the browser.
- Calculator: loans and schedules, simple and compound interest, present and future value, NPV and IRR, VAT, margin and break-even, and depreciation. The AI uses the same formulas, so the numbers match.
- AI Assistant: chat with the assistant. It can look things up, do calculations and propose changes. It cannot change anything by itself.
- Messages: private conversations, and a chat for each company.
- Notifications: the bell shows proposal results, approvals and messages.
- Spreadsheet (staff): a simple sheet for notes and quick sums.
- Settings: language (English or Spanish), appearance (light, dark or follow the device), profile and password.
- Admin pages: Users (approve, suspend, change a role), Companies (create and edit, give clients access), Connectors, AI Settings (provider, model and the confidence limits), Audit Log, Platform Stats.
- Help: short answers and a way to contact an admin.

COMMON QUESTIONS
- "I see a lock": the account is not approved yet. An admin approves accounts. Messages, AI Assistant, Settings and Profile work in the meantime.
- "Why can't I approve this proposal": only accountants and bookkeepers approve books proposals. Admins can read them. Personal proposals are approved by the person who asked.
- "Where are my companies": accountants and bookkeepers open Companies and import the ones they work on. Clients open My Company.
- "How do I connect Xero or QuickBooks": an admin opens Connectors, chooses the company, presses Connect and signs in on the provider's page.
- "Why does it say Needs attention": the Xero or QuickBooks connection expired. An admin presses Connect again.
- "How do I change the language or dark mode": Settings.
- "How do I log out": menu, Log out.
`.trim()
