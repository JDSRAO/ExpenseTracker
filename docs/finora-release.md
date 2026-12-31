# Finora Release Copy

## Public store metadata

- **App name:** Finora
- **Category:** Personal Finance OS
- **Short description:** Track spending, budgets, accounts, goals, and reports with an offline-first personal-finance ledger.
- **Tagline:** “Your financial life, in focus.”

The store description must describe local-first use. It must not claim cloud backup, cloud sync,
bank connections, remote authentication, or multi-device synchronization.

## Privacy and capabilities

- Financial transactions and journal postings are stored in a local SQLite database on the device.
- Core workflows operate offline.
- CSV, XLSX, PDF, and unencrypted JSON/ZIP backups are created and shared by the device owner.
- Receipt files remain app-private and are included only in the versioned media backup package.
- Backups are sensitive, unencrypted local files; users choose the sharing or storage destination.
- No remote URL or sync control is part of the MVP. The sync package is a disabled provider-neutral
  boundary and is not a cloud capability.
- The app does not require authentication and does not provide bank connections or multi-device
  conflict resolution.

## Screenshot guidance

Use 5–8 consecutive, non-sensitive screenshots with the Finora name and approved orbit mark.

1. Overview or workspace summary: “Know where your money stands.”
2. Fast Entry: “Record income or expenses quickly.”
3. Budgets: “See available-to-spend without guesswork.”
4. Accounts or cards: “Keep accounts and repayments in view.”
5. Reports: “Explore exact ledger-derived results.”
6. Settings and backup: “Your financial data stays local and under your control.”

Use representative numbers, neutral sample names, and the approved light/dark palette. Hide or
remove real account names, balances, descriptions, and receipt images. Show all screenshots at
normal text size and separately verify 130% text scaling. Do not add cloud, bank-sync, or outcome
forecast claims.

## Package and store identity risk checklist

- [ ] Android application ID is intentionally `com.finora.app` and iOS bundle ID is consistently
  `com.finora.app` if native iOS is generated.
- [ ] Store listing, signing identity, and package owner are prepared before release; Android
  package-ID changes create a distinct installed app, not an automatic update.
- [ ] Existing Android private SQLite data is covered by a tested backup/restore migration or an
  explicit reinstall/new-app-identity decision.
- [ ] The release provides a pre-rebrand backup and restore path before users install the renamed
  package.
- [ ] Deep links, notification registration, private storage, Play listing, signing, and update
  channels are verified under the Finora identity.
- [ ] Existing Expo/EAS slug, project identity, and update channels are documented and migrated
  consistently if required.
- [ ] iOS signing team, provisioning, App Store listing, and bundle identifier are coordinated if
  native iOS is released.
- [ ] Existing JSON/ZIP backup format IDs and database schema identifiers remain unchanged.
- [ ] The public app name and export filename metadata are Finora; legacy backup format IDs remain
  accepted for restore compatibility.
- [ ] Release assets use the approved orbit and wordmark variants without the old public name.
