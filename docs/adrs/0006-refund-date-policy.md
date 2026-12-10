# 0006: Original-period refunds by default

**Status:** Accepted.

Budget and category reports default to assigning refunds to the original transaction period, with a
refund-date alternative available in report parameters. Purchase refunds are expense reductions,
not income. Liability/card effects always occur on the actual refund date.

Consequences: historical reports can change when a later refund is posted, so exports carry a report
generation timestamp and explicit policy.
