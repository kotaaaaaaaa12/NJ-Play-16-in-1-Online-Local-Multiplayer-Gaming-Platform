# 🎲 NJ Play — Ultimate 16-in-1 Multiplayer Arcade & Strategy Suite

<p align="center">
  <strong>A modern, full-stack, real-time multiplayer gaming hub featuring 16 classic arcade and strategy games, custom economy, cosmetics shop, real-time WebSockets, instant matchmaking, and mobile-ready PWA support.</strong>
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

- **⚡ Real-Time WebSocket Engine**: Instant, low-latency room updates, turns, rolls, live reactions, quick chat, and in-game moves across all 16 games.
- **🌐 Online & Offline Modes**:
  - **Online Multiplayer**: Host public or private 4-letter room codes (`ABCD`), invite friends, and spectate live.
  - **Pass & Play / Solo vs Bots**: Play offline on a single device or duel smart AI bots.
- **💰 Stakes & Economy**:
  - 3D Casino Chips stake selector with preset tiers (`500`, `1K`, `5K`, `10K`, `100K`, `1M`, `10M`, `100M`) and custom stakes.
  - Winner-takes-all prize pool calculations and coin rewards.
- **🔥 Daily Victory Streak**: 7-day milestone track with progressive coin payouts, EXP multipliers, and daily spin wheels.
- **🎨 3D Cosmetics & Skins Store**: Unlock custom dice skins, coin skins, themes, board designs, badges, and titles.
- **👥 Social & Notifications**:
  - Real-time game invitations and friend requests with instant toast alerts.
  - Send coin gifts to friends with custom notes.
  - Profile customization (avatars, bio, country flags, stats, win streaks).
- **🛡️ Admin Management Console**: Restricted administrative tooling (exclusive to designated admin email `anpv100@gmail.com`) for state oversight, live room management, and player moderation.
- **📱 Responsive & PWA Ready**: Installable on Android, iOS, Windows, and macOS with mobile cyber-dock navigation.

---

## 🛠️ Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React, Motion (Framer Motion), Canvas-Confetti, Howler.js.
- **Backend / Real-Time**: Node.js, Express, WebSocket Server (`ws`), Web Push (VAPID).
- **Storage / Database**: High-speed local database engine with automatic state persistence and atomic updates.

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

## 🌐 Public Sharing via Cloudflare Tunnel

To share your local server with friends over the internet without port forwarding:
```bash
cloudflared tunnel --url http://127.0.0.1:3000
```
This generates a secure `https://*.trycloudflare.com` URL that can be accessed globally on any device.

---

## 📤 How to Upload to GitHub

Follow these simple steps in your terminal:

```bash
# 1. Initialize Git repository
git init

# 2. Add all project files
git add .

# 3. Create your first commit
git commit -m "Initial commit: NJ Play 16-in-1 Multiplayer Arcade Suite"

# 4. Set default branch to main
git branch -M main

# 5. Link your GitHub repository (replace with your repo URL)
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY_NAME.git

# 6. Push code to GitHub
git push -u origin main
```

---

## 📄 License
This project is open-source and available under the [MIT License](LICENSE).
Feel free to use, modify, and distribute it for personal and commercial projects!

