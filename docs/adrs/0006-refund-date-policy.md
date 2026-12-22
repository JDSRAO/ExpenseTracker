# 0006: Original-period refunds by default

**Status:** Accepted.

Budget and category reports default to assigning refunds to the original transaction period, with a
refund-date alternative available in report parameters. Purchase refunds are expense reductions,
not income. Liability/card effects always occur on the actual refund date.

Consequences: historical reports can change when a later refund is posted, so exports carry a report
generation timestamp and explicit policy.

Each purchase refund persists its original transaction and split allocation, exact original-currency
amount, and selected attribution policy. Refund journals use the explicitly selected destination:
the card liability when the issuer credits the card, or the actual asset account when funds are
returned to cash/bank. Liability balances may become negative after repayment; the destination is
never inferred.

The mobile transaction detail must show the original amount, refunded-to-date, and remaining
refundable amount before posting. The user selects an eligible original split, a same-currency
destination, the financial date, and one attribution policy, then confirms the action. Issuer credit
is offered only for the original card liability; an asset destination is labelled as the actual
bank/cash deposit. Full and partial refunds use the same linked posting contract, and an over-limit
attempt leaves the draft available for correction without changing the ledger.

Corrections are append-only reversal-and-replacement batches. They do not edit or delete the original
transaction or journal rows. A transaction with an existing correction or refund is not offered for
correction, and split transactions outside the supported one-category correction flow remain
unchanged rather than being silently flattened.
