# Spark app (Expo / React Native)

The mobile app for Spark. Setup, how to run it against the backend, and the demo checklist
are in the [main README](../README.md).

Quick start, once the backend is running:

```bash
echo "EXPO_PUBLIC_API_URL=http://<your-computer-ip>:8000" > .env     # http:// is required
npm install
npx expo start -c
```

| Folder | What's in it |
| --- | --- |
| `src/app/` | Screens (Expo Router: one file per route) |
| `src/components/` | Swipe deck, profile card, match popup, safety menu, buttons |
| `src/lib/` | `api.ts` (every backend call), `auth.tsx` (sign-in state), `chat.ts` (live chat hook) |
| `src/constants/theme.ts` | Colours, type sizes and spacing used across the app |

`EXPO_PUBLIC_DEMO=1` in `.env` runs the app on built-in sample data, with no backend.
