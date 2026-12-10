# Backup and restore

MVP backups are clearly labeled **unencrypted JSON snapshots**. They include workspaces, entities,
journal history, postings, relationships, operation log, migration version, creation timestamp,
and a SHA-256 checksum.

Restore never writes to the active database while reading the input. The file is parsed, schema
version compatibility is checked, UUID/timestamp references are validated, every journal is
rebalanced, and the checksum is verified in a staging database. Only a fully valid staged snapshot
can atomically replace the active dataset. Invalid backups return migration warnings or validation
errors without discarding current data.
