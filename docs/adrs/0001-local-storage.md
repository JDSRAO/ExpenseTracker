# 0001: SQLite as local financial authority

**Status:** Accepted.

SQLite provides atomic multi-row transactions, foreign keys, migrations, and fully offline use on
both mobile platforms. A repository contract prevents UI or domain packages from issuing storage
queries directly.

Consequences: the app must run financial commands in a transaction and preserve migration history.
In-memory/future remote stores can implement the same boundary without changing accounting logic.
