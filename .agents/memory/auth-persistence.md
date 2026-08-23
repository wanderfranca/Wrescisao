---
name: Authenticated persistence
description: W Rescisão uses managed Clerk sessions with PostgreSQL records keyed by Clerk user ID.
---

The free calculator remains usable without an account, while authenticated profiles persist personal data, multiple employment records, and simulation history server-side.

**Why:** CPF, phone, employment, and termination history are sensitive and should not rely only on browser storage when the user explicitly asks for an account.

**How to apply:** Keep Clerk cookie auth same-origin in web requests; use the API authorization boundary for profile, employment, simulation, and master operations.