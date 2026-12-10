# 0003: Exact integer minor-unit money

**Status:** Accepted.

Money is represented by an ISO currency, scale, and safe integer `amountMinor`. JavaScript
floating-point values are rejected at public boundaries. Exchange rates are numerator/denominator
integers with explicitly selected rounding.

Consequences: common currencies can be calculated exactly and journals expose rounding differences
instead of silently losing value. Amounts outside `Number.MAX_SAFE_INTEGER` are rejected.
