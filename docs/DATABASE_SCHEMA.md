# Database Schema

The schema lives in `apps/api/db/migrations/001_init.sql` and is designed for PostgreSQL 16.

## Tables

### users

Stores authenticated users and role authorization.

| Column | Purpose |
| --- | --- |
| `id` | UUID primary key |
| `name` | Display name used in logs |
| `email` | Unique login email |
| `password_hash` | Bcrypt password hash |
| `role` | `ADMIN`, `SUPERVISOR`, or `WORKER` |
| `is_active` | Allows disabling login without deleting audit history |

### toolboxes

Stores each physical toolbox.

| Column | Purpose |
| --- | --- |
| `id` | UUID primary key |
| `name` | Toolbox name |
| `location` | Plant, line, room, truck, or job site |
| `description` | Optional notes |
| `take_qr_token` | Unique QR token for take flow |
| `return_qr_token` | Unique QR token for return flow |
| `deleted_at` | Soft delete marker |

### tools

Stores tools inside each toolbox and the live quantity state.

| Column | Purpose |
| --- | --- |
| `toolbox_id` | Parent toolbox |
| `name` | Tool name |
| `sku` | Optional SKU, serial family, or internal item code |
| `category` | Search/filter grouping |
| `expected_quantity` | Fully stocked quantity |
| `current_quantity` | Current available quantity |
| `min_quantity` | Low stock threshold |
| `deleted_at` | Soft delete marker |

### movements

Immutable transaction log for all take and return events.

| Column | Purpose |
| --- | --- |
| `toolbox_id` | Toolbox involved |
| `tool_id` | Tool involved |
| `user_id` | Authenticated user, if available |
| `actor_name` | Name copied at time of event |
| `action` | `TAKE`, `RETURN`, or future `ADJUSTMENT` |
| `quantity` | Positive integer moved |
| `occurred_at` | Original event time, including offline transactions |
| `client_id` | Idempotency key for offline sync |

### scans

QR scan audit history.

### audit_events

Administrative change log for users, toolboxes, QR regeneration, and tool CRUD.

## Inventory Rules

- `TAKE` decrements `tools.current_quantity`.
- `RETURN` increments `tools.current_quantity`.
- Quantity cannot go below zero.
- Movements are applied inside a database transaction with row locking.
- Offline sync uses `movements.client_id` as a unique idempotency key.

