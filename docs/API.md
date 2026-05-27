# REST API

Base URL: `/api`

All endpoints require `Authorization: Bearer <token>` except login and QR context lookup.

## Auth

`POST /auth/login`

```json
{
  "email": "admin@toolbox.local",
  "password": "ChangeMe123!"
}
```

Returns a JWT and user profile.

`GET /auth/me`

Returns the authenticated user.

## Users

Admin only.

- `GET /users`
- `POST /users`
- `PATCH /users/:id`

Roles: `ADMIN`, `SUPERVISOR`, `WORKER`.

## Toolboxes

- `GET /toolboxes?search=Line`
- `POST /toolboxes` admin only
- `GET /toolboxes/:id`
- `PATCH /toolboxes/:id` admin only
- `DELETE /toolboxes/:id` admin only
- `POST /toolboxes/:id/regenerate-qr` admin only
- `GET /toolboxes/:id/qr` admin/supervisor

`GET /toolboxes/:id/qr` returns TAKE and RETURN QR PNG data URLs and the camera-openable URLs.

## Tools

- `GET /toolboxes/:toolboxId/tools?search=wrench&status=low`
- `POST /toolboxes/:toolboxId/tools` admin only
- `PATCH /toolboxes/:toolboxId/tools/:toolId` admin only
- `DELETE /toolboxes/:toolboxId/tools/:toolId` admin only

Tool payload:

```json
{
  "name": "Torque Wrench 20-100 Nm",
  "sku": "TW-100",
  "category": "Wrench",
  "expectedQuantity": 3,
  "currentQuantity": 3,
  "minQuantity": 1,
  "notes": "Calibrated quarterly"
}
```

## Movements

- `GET /movements?toolboxId=&toolId=&action=&from=&to=&limit=`
- `POST /movements/toolboxes/:toolboxId/tools/:toolId/take`
- `POST /movements/toolboxes/:toolboxId/tools/:toolId/return`

Payload:

```json
{
  "quantity": 1,
  "notes": "Issued for pump alignment",
  "clientId": "optional-idempotency-key"
}
```

## QR

`GET /qr/:token`

Public lookup for camera-opened QR pages. Returns toolbox, tools, and action.

`POST /qr/:token/scan`

Logs the authenticated scan event.

`POST /qr/:token/move`

Uses the QR token action. TAKE tokens decrement quantity. RETURN tokens increment quantity.

```json
{
  "toolId": "uuid",
  "quantity": 1,
  "notes": "Optional",
  "clientId": "mobile-idempotency-key"
}
```

## Dashboard

Admin/supervisor.

- `GET /dashboard`
- `GET /dashboard/notifications`

Returns missing tools, low stock alerts, most-used tools, movement by day, and recent usage.

## Reports

Admin/supervisor.

- `GET /reports/usage.xlsx`
- `GET /reports/usage.pdf`

## Offline Sync

`POST /sync/transactions`

```json
{
  "transactions": [
    {
      "clientId": "mobile_123",
      "toolboxId": "uuid",
      "toolId": "uuid",
      "action": "TAKE",
      "quantity": 1,
      "occurredAt": "2026-05-27T10:15:00.000Z",
      "notes": "Offline capture"
    }
  ]
}
```

The API returns per-transaction success or failure and keeps failed items on the mobile queue.

