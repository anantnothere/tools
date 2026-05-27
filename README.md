# Industrial Toolbox Inventory

Full-stack inventory management for industrial toolboxes with web administration, mobile QR workflows, role-based access, offline mobile sync, transaction logging, analytics, report exports, and Docker-ready deployment.

## Apps

- `apps/api`: Node.js, Express, PostgreSQL, JWT auth, QR generation, Excel/PDF exports.
- `apps/web`: React dashboard for admins and supervisors.
- `apps/mobile`: Expo React Native app for workers using QR take/return flows with offline queueing.
- `packages/shared`: Shared roles, action types, and API contracts.

## Quick Start

1. Copy `.env.example` to `.env` and change `JWT_SECRET`.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Start PostgreSQL:

   ```bash
   docker compose up postgres
   ```

4. Run migrations automatically by restarting Postgres with a clean volume, or apply `apps/api/db/migrations/001_init.sql` manually.
5. Seed the default admin:

   ```bash
   npm run seed --workspace @toolbox/api
   ```

6. Start the API and web app:

   ```bash
   npm run dev:api
   npm run dev:web
   ```

Default admin credentials are configured through `.env`:

- Email: `admin@toolbox.local`
- Password: `ChangeMe123!`

## Docker

```bash
docker compose up --build
```

Web dashboard: `http://localhost:8080`

API health check: `http://localhost:4000/health`

## Windows Shortcuts

- Double-click `START_LOCAL_APP.bat` to start PostgreSQL, API, and web dashboard with Docker.
- Double-click `BUILD_APK_SHORTCUT.bat` to build an Android APK through Expo EAS.

The APK contains the mobile app. The API and PostgreSQL database still need to run separately on your laptop or on a cloud server.

## QR Flow

Every toolbox has two QR tokens:

- TAKE QR: opens the toolbox in take mode and decreases selected tool quantity.
- RETURN QR: opens the toolbox in return mode and increases selected tool quantity.

The generated QR codes contain normal web URLs, so they work from iOS and Android camera apps. Mobile deep linking can be added by pointing the QR URL to a hosted universal link that forwards into the Expo app.

## Documentation

- [Database schema](docs/DATABASE_SCHEMA.md)
- [REST API](docs/API.md)
- [Deployment guide](docs/DEPLOYMENT.md)
- [Render deployment](docs/RENDER_DEPLOY.md)
- [APK build instructions](docs/APK_BUILD.md)
- [RFID extension plan](docs/RFID_ROADMAP.md)
