# 🎲 NJ Play — Ultimate 16-in-1 Multiplayer Arcade & Strategy Suite

<p align="center">
  <strong>A modern multiplayer gaming hub featuring 16 classic arcade and strategy games, custom economy, cosmetics shop, 1.5s-polling room sync, instant matchmaking, and mobile-ready PWA support — running entirely on Cloudflare Workers + D1.</strong>
</p>

---

## 🎮 Included Games (16 Total)

### 🎲 Classic Board
1. **Ludo Kings**: Full 2-4 player classic Ludo with token capturing, safe stars, double blockades, and customizable rules (*Require 6 to Open*, *Require Kill to Enter Home*, *One Coin Outside*).
2. **Snakes & Ladders**: 2-4 player board race with slippery snakes, climbing ladders, and bonus turn on rolling a 6.
3. **Bingo**: 2-4 player party bingo grid race. Claim lines and trigger instant BINGO victory.

### 🧠 Strategy & Duo
4. **Chess**: Full standard 2-player chess engine with legal move validation, checks, checkmates, and draw offers.
5. **Checkers (Draughts)**: Classic 2-player diagonal captures, jump streaks, and king promotions.
6. **Quoridor**: 2-player tactical maze race. Place wooden walls to block rivals while racing your pawn to the opposite side.
7. **Go (Weiqi)**: Ancient 2-player territory capture board game with stone placements and liberies.
8. **Othello (Reversi)**: Trap opponent discs between yours to flip them to your color.
9. **Gomoku (Five in a Row)**: 2-player alignment game on a grid. Connect 5 continuous stones horizontally, vertically, or diagonally.
10. **Connect 4**: 2-player vertical gravity chip dropping game to align 4 of your colored chips.
11. **Tic-Tac-Toe (XOX)**: Quick, classic 3x3 grid alignment duel.

### ⚡ Speed & Brain Games
12. **Find Number**: 2-4 player reflex battle! Race against rivals to spot target numbers on an animated grid.
13. **Word Finder**: 2-4 player vocabulary hunt. Search for hidden words in random letter boards.
14. **Memory Match**: 2-4 player memory card flip challenge. Memorize card pairs to score the most points.
15. **Dots & Boxes**: Connect dots on a grid to enclose square boxes and claim extra turns.
16. **SOS Game**: 2-4 player grid battle placing 'S' or 'O' tiles to form continuous S-O-S patterns.

---

## ✨ Key Platform Features

- **⚡ Polling Sync Engine**: 1.5s room polling, turns, rolls, live reactions, quick chat, and in-game moves across all 16 games.
- **🌐 Online & Offline Modes**:
  - **Online Multiplayer**: Host public or private 4-letter room codes (`ABCD`), invite friends, and spectate live.
  - **Pass & Play / Solo vs Bots**: Play offline on a single device or duel smart AI bots.
- **💰 Stakes & Economy**:
  - 3D Casino Chips stake selector with preset tiers (`500`, `1K`, `5K`, `10K`, `100K`, `1M`, `10M`, `100M`) and custom stakes.
  - Winner prize pool distributed by rank (see `BUILD_NOTES.md`) and coin rewards.
- **🔥 Daily Victory Streak**: 7-day milestone track with progressive coin payouts, EXP multipliers, and daily spin wheels.
- **🎨 3D Cosmetics & Skins Store**: Unlock custom dice skins, coin skins, themes, board designs, badges, and titles.
- **👥 Social & Notifications**:
  - Real-time game invitations and friend requests with instant toast alerts.
  - Send coin gifts to friends with custom notes.
  - Profile customization (avatars, bio, country flags, stats, win streaks).
- **🛡️ Admin Management Console**: Restricted administrative tooling (admin account bootstrapped via the `ADMIN_USERNAME` var + `ADMIN_PASSWORD` secret) for state oversight, live room management, and player moderation.
- **📱 Responsive & PWA Ready**: Installable on Android, iOS, Windows, and macOS with mobile cyber-dock navigation.

---

## 🛠️ Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React, Motion (Framer Motion), Canvas-Confetti, Howler.js.
- **Backend / Real-Time**: Cloudflare Worker (static assets + `/api/*`), 1.5s polling. No WebSockets, no Web Push.
- **Storage / Database**: Cloudflare D1 (SQLite). Rooms store the whole generic GameState as JSON; users, moves and sessions in D1 tables.

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (version **18.x** or higher recommended)
- `npm` or `yarn`

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/your-username/njplay.git
cd njplay
npm install
```

### 2. Environment Setup (Optional)
Copy the sample environment file:
```bash
cp .env.example .env
```
*(Optional) Configure Google Gemini API key or custom port settings in `.env`.*

### 3. Run Development Server
```bash
npm run dev
```
Open your browser and visit: **`http://localhost:3000`**

---

## 📦 Build & Production

### Build for Production
To compile the client bundle and bundle the server:
```bash
npm run build
```

### Start Production Server
```bash
npm start
```

---

## ☁️ Backend: Cloudflare Workers + D1 (only)

This fork runs **entirely on Cloudflare** — one Worker serves the static
Vite build and the `/api/*` endpoints, backed by a single D1 database.
No Express server, no WebSockets, no Firebase, no Gemini, no Web Push.

- **Sync**: 1.5s polling (`GET /api/rooms/:id?since=<version>`, 304 when unchanged).
- **Auth**: registration-only. ID (username, 2–15 chars `a-z0-9_`) + password
  (8+ chars, confirmation client-side only). No email, no guest mode, no
  Google/Apple login. Sessions are HttpOnly cookies (30 days). A forgotten
  password can only be reset by an admin (`POST /api/admin/reset-password`).
- **Passwords**: PBKDF2-SHA256 (100k iterations, per-user salt) + pepper.
  Never stored in plaintext.
- **Moves**: the Worker validates moves server-side for Reversi, Tic-Tac-Toe,
  Connect 4, Gomoku, Chess, Checkers, Go and SOS. The other 8 games use a
  generic `/sync` endpoint (common checks only — cheat prevention incomplete,
  see `BUILD_NOTES.md`). Dice are rolled server-side (`POST /api/rooms/:id/dice`).
- **Rewards**: entry-fee pool distributed by rank when a game finishes,
  idempotent via `rewards_processed` + version optimistic locking.

### Local development

```bash
npm install
npm run build          # tsc + vite build -> dist/
npx wrangler d1 execute nj-play-d1 --local --file=migrations/0001_schema.sql
npx wrangler dev --local
```

### Deploy (Kotaro runs these — they need his accounts)

```bash
wrangler d1 create nj-play-d1          # put the id in wrangler.toml
wrangler secret put SESSION_SECRET
wrangler secret put PASSWORD_PEPPER
wrangler secret put ADMIN_PASSWORD
wrangler deploy
```

See `BUILD_NOTES.md` for the full status, per-game validation table, and
remaining manual steps.

---

## 📄 License
This project is open-source and available under the [MIT License](LICENSE).
Feel free to use, modify, and distribute it for personal and commercial projects!

