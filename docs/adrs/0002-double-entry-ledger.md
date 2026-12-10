# 0002: Immutable double-entry ledger

**Status:** Accepted.

Journal postings are the financial authority. Every durable financial action emits at least two
balanced postings. Posted rows cannot be updated; correction uses a reversal plus replacement.

Consequences: balances are derived, audit history is reliable, and transfer/card/refund behavior is
uniformly testable. There is more schema and test work than a single-balance design.
