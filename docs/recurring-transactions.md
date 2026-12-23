# Recurring transactions

Recurring rules support income and expense transaction templates only. Transfers, refunds, card
repayment, and other ledger types are not recurrence templates.

Schedules use local financial calendar dates in `YYYY-MM-DD` form. UTC timestamps record create,
update, and posting time. Daily, weekly, monthly, and yearly steps use calendar components; DST
does not change a date or add duration arithmetic.

The default missed-date policy is `SKIP`: missed dates are not backfilled. Month-end recurrence
clamps the requested day to the last valid day of the month, including February 29 in leap years.
`occurrenceLimit` is inclusive, counting the first occurrence as 1.

Generation is idempotent by `(ruleId, occurrenceDate)`. Rule edits affect future generation only;
generated transactions and posted journals remain immutable historical entries.
