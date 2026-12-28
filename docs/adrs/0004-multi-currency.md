# 0004: Explicit multi-currency execution

**Status:** Accepted for the dormant multi-currency FX rules. Superseded for MVP reporting by
[0007](./0007-workspace-currency.md), which sets one reporting currency per workspace.

The workspace has a reporting currency. Transfers and reports preserve original amounts; a
cross-currency command must supply an exact rate. Rates are never fetched or invented in the MVP.
Conversion uses named half-even rounding and journals any remainder to the FX account.

Consequences: operations are deterministic and auditable but require explicit user input until a
future rate provider is implemented.
