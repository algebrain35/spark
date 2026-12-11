# Spark

A location-based dating app (COSC-3506 final project). Swipe on people nearby, match when
you both like each other, then chat in real time.

**Features**
- Sign up / sign in (argon2 password hashing, JWT tokens)
- Profile setup: name, birthday, gender, bio, up to 6 photos (GPS data stripped on upload), preferences, location
- Discover: people within your distance and age range who fit your preferences, both ways;
  Super Likers first, people who liked you mixed in; 100 likes and 1 Super Like a day
- Matches, and live chat over WebSockets (reconnects and catches up on missed messages)
- Safety: unmatch, block, report, delete account

## How it's built

| Part | Tech |
| --- | --- |
| App | Expo / React Native (iPhone, Android, web preview), Expo Router |
| API | FastAPI (Python), one app split into modules |
| Database | PostgreSQL 18 + PostGIS (distance search) |
| Live chat | WebSockets + Redis pub/sub (so it works with several server workers) |

```
app/                     backend, one folder per module
├── auth/                sign up, sign in, tokens
├── profiles/            profiles, preferences, location, photos
├── discovery/           the swipe deck
├── swipes/              likes, passes, matches
├── chat/                WebSocket chat and message history
├── safety/              block, report, unmatch, delete account
└── main.py              wires the modules together
migrations/              numbered .sql files, run by scripts/migrate.py
scripts/seed.py          50 demo users, a match with a short chat
tests/                   pytest (runs in GitHub Actions on every PR)
frontend/                the Expo app
```

Each module has `routes.py` (HTTP) and `service.py` (the only code that touches its tables).
Modules call each other's service functions, never each other's tables.

## Run it

You need Docker, Python 3.13 (what CI uses), and Node 20+. Phones need the **Expo Go** app.

**1. Database and Redis**
```bash
cp .env.example .env          # then edit it (see step 2)
docker compose up -d
```

**2. Backend**

In `.env`, set `JWT_SECRET` (the comment shows how to generate one) and
`PUBLIC_BASE_URL=http://<your-computer-ip>:8000`. Find the IP with `ipconfig` (Windows) or `ip addr` / `ifconfig`.
```bash
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python scripts/migrate.py
python scripts/seed.py --lat <latitude> --lng <longitude>    # where you'll demo, see below
fastapi run app/main.py --host 0.0.0.0     # 0.0.0.0 so phones on the network can reach it
```

**3. App**
```bash
cd frontend
echo "EXPO_PUBLIC_API_URL=http://<your-computer-ip>:8000" > .env     # http:// is required
npm install
npx expo start -c
```
Scan the QR code with Expo Go (Android) or the Camera app (iPhone), or press `w` for the web preview.
Set `EXPO_PUBLIC_DEMO=1` in `frontend/.env` to click through the screens without a backend.

**Tests:** `pytest` (needs the database from step 1; it uses a separate `spark_test` database).

## Demo checklist

1. **One network.** Laptop and phones on the same Wi-Fi or phone hotspot. Campus Wi-Fi often blocks
   device-to-device traffic, so a hotspot is safer.
2. **Laptop IP** goes in both `.env` (`PUBLIC_BASE_URL`) and `frontend/.env` (`EXPO_PUBLIC_API_URL`).
   Restart both after changing it (`npx expo start -c`).
3. **Seed around the demo room**, so new accounts made there see people nearby:
   `python scripts/seed.py --lat 46.52 --lng -84.35` (Sault Ste. Marie; use your own location if you're elsewhere).
   The seed users are within 10 km of that point.
4. **Check from a phone's browser:** `http://<laptop-ip>:8000/health` should show `{"status":"ok"}`.
   If it doesn't, the firewall is blocking port 8000.
5. **Accounts** (password `password123`): `alice@seed.example.com` and `bob@seed.example.com`
   are already matched with a short chat. Several seed users already like Alice, so liking
   the first cards in her deck makes a match.

**Suggested flow** (two phones):
1. **Phone 1:** sign up a new account to show setup (profile, photos, location), then swipe a few cards.
2. **Phone 2:** sign in as Alice and like the first card (a Super Liker). "It's a Match!" appears.
   Tap **Send a message** and say hi.
3. **Phone 1:** sign out, sign in as Bob, open **Matches → Alice**. On phone 2, Alice opens
   **Matches → Bob**. Messages now appear live on both phones.
4. On either phone, tap **•••** to show report, block and unmatch. After an unmatch, the other
   phone's chat says it has ended and closes.

**Re-running the demo:** `python scripts/seed.py` again resets every seed account.
