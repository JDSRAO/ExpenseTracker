# 0005: Reversal before replacement

**Status:** Accepted.

Posted data is corrected by linking an immutable reversal, then a replacement journal. Transactions
may be archived/tombstoned for presentation but are not physically deleted.

Consequences: operation retries need idempotency keys and UI history must distinguish corrections
from original user actions. Physical removal belongs only to validated full-data erasure.
