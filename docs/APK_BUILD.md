# APK Build Instructions

The mobile app is an Expo React Native project in `apps/mobile`.

## Development Run

```bash
npm install
EXPO_PUBLIC_API_URL=http://YOUR_LAN_IP:4000/api npm run start --workspace @toolbox/mobile
```

Use your computer LAN IP instead of `localhost` when testing on a physical Android phone.

## Build APK With EAS

1. Install and log in to EAS:

   ```bash
   npm install -g eas-cli
   eas login
   ```

2. Initialize the project once:

   ```bash
   cd apps/mobile
   eas init
   ```

3. Set the API URL for builds:

   ```bash
   eas secret:create --scope project --name EXPO_PUBLIC_API_URL --value https://api.example.com/api
   ```

4. Build a preview APK:

   ```bash
   eas build --platform android --profile preview
   ```

5. Download the APK from the EAS build link and install it on Android devices.

## Production Android Build

For Play Store distribution:

```bash
eas build --platform android --profile production
```

The production profile creates an Android App Bundle.

## Camera QR Notes

- The app uses `expo-camera`.
- Toolbox QR codes are regular web URLs, so Android and iOS camera apps can open the web scan route directly.
- The in-app scanner is useful for signed-in workers who want to stay inside the app.

