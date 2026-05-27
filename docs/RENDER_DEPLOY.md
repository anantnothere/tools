# Render Deployment

This project includes `render.yaml`, which creates:

- One Render web service named `toolboxops`
- One PostgreSQL database named `toolboxops-postgres`
- A single public web URL that serves both the dashboard and API

## Before Deploying

Render must read this project from GitHub, GitLab, or Bitbucket.

1. Create a GitHub repository.
2. Upload or push this whole project folder.
3. Confirm `render.yaml` is visible in the repository root.

## Deploy From Render

1. Open Render Dashboard.
2. Click **New**.
3. Click **Blueprint**.
4. Connect your GitHub account if asked.
5. Pick this repository.
6. Render will detect `render.yaml`.
7. Fill `DEFAULT_ADMIN_PASSWORD` with a strong password.
8. Click **Apply**.

Render will build and deploy the app.

## After Deploying

Open your Render service URL, for example:

```text
https://toolboxops.onrender.com
```

Login with:

```text
Email: admin@toolbox.local
Password: the DEFAULT_ADMIN_PASSWORD you entered
```

The API runs migrations and creates the first admin automatically during startup.

## Mobile APK

After Render gives you the live URL, build the APK with:

```text
EXPO_PUBLIC_API_URL=https://YOUR_RENDER_URL/api
```
