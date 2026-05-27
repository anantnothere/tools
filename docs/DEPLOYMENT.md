# Deployment Guide

## Local Docker

```bash
cp .env.example .env
docker compose up --build
```

Services:

- Web: `http://localhost:8080`
- API: `http://localhost:4000`
- PostgreSQL: `localhost:5432`

The PostgreSQL container applies migrations from `apps/api/db/migrations` when the database volume is first created.

## Production Checklist

1. Use a managed PostgreSQL database.
2. Set a strong `JWT_SECRET`.
3. Set `PUBLIC_APP_URL` to the hosted web URL. QR codes are generated from this value.
4. Set `CORS_ORIGIN` to the hosted web URL.
5. Run the migration SQL against production PostgreSQL.
6. Run `npm run seed --workspace @toolbox/api` once, then change the default admin password.
7. Put the API behind HTTPS.
8. Configure backups for PostgreSQL.
9. Configure SMTP, push notifications, or a queue worker for production notification delivery.

## API Deployment

The API can run anywhere that supports Node.js 20 and PostgreSQL.

```bash
npm install
npm run build --workspace @toolbox/api
node apps/api/dist/index.js
```

Required environment variables:

- `DATABASE_URL`
- `JWT_SECRET`
- `PORT`
- `CORS_ORIGIN`
- `PUBLIC_APP_URL`

## Web Deployment

```bash
npm install
VITE_API_URL=https://api.example.com/api npm run build --workspace @toolbox/web
```

Deploy `apps/web/dist` to any static host. For single-page app routing, all unmatched paths should serve `index.html`, especially `/scan/:token`.

## QR Labels

1. Create a toolbox.
2. Open the toolbox in the web app.
3. Click QR.
4. Print or laminate the TAKE and RETURN codes.

The QR content is a normal HTTPS URL such as:

```text
https://inventory.example.com/scan/take_xxxxxxxxx
```

That is why default mobile camera apps can open it without a custom scanner.

