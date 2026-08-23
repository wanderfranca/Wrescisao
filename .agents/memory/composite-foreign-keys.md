---
name: Composite foreign keys
description: Constraint ordering needed when Drizzle adds a composite foreign key to PostgreSQL.
---

For a composite foreign key, define a named composite unique constraint on the referenced columns and ensure it exists before applying the foreign key.

**Why:** PostgreSQL rejects a foreign key when the referenced table has no matching unique constraint; Drizzle's push ordering can attempt the foreign key before creating an unnamed or newly-added unique constraint.

**How to apply:** Use an explicit unique constraint name in the Drizzle schema. If an existing development database predates the relationship, create that non-destructive unique constraint first, then rerun the normal schema push before validating the foreign key.