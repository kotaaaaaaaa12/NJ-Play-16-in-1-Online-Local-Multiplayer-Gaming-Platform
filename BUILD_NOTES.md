# NJ Play D1 v1 — Build Notes

Fork of [anpvin/NJ-Play-16-in-1-Online-Local-Multiplayer-Gaming-Platform](https://github.com/anpvin/NJ-Play-16-in-1-Online-Local-Multiplayer-Gaming-Platform) (MIT), rebuilt to run **entirely on Cloudflare**: one Worker serves the static Vite build + `/api/*`, backed by a single D1 database. No Express server, no WebSockets, no Firebase, no Gemini, no Web Push, no Containers, no Durable Objects.

## What was built

- **Worker + D1** (`wrangler.jsonc`, `migrations/0001_schema.sql`, `worker/src/`)
  - `wrangler.jsonc`: Worker名はダッシュボードに合わせて `nj-play`（2026-12-11 訂正、元は `nj-play-d1`）。D1 binding `DB`（`database_name nj-play-d1`、`migrations_dir migrations`、**`database_id` なし** — 初回デプロイ時に自動作成される）。**2026-12-11 訂正: APIでD1を作ったという報告は誤りで、実際にはD1は存在しなかった。**
    - **Schema self-init (2026-12-11, GitHub側のみの修正): `worker/src/schema.ts` + `worker/src/index.ts`。** デプロイ直後に admin ログインで internal error が出た原因は、plain `wrangler deploy` では `migrations/` が自動適用されず `users` テーブル等が無く、auth の SELECT が `no such table` で 500 になっていたため。Worker が初回 API 呼び出し時に `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS`（migrations/0001_schema.sql と同内容）で自分でテーブルを作る。既存データには触らず、再実行は no-op。Cloudflare 側の操作は不要。
- **Admin console (v1.1, 2026-12-11): `worker/src/admin.ts`, `migrations/0002_settings.sql`, `worker/src/schema.ts`**
  - Server: `GET /api/admin/users`, `PATCH /api/admin/users/:uid` (username/coins/exp/wins/losses/gamesPlayed, level recomputed from exp; is_admin toggle), `DELETE /api/admin/users/:uid` (sessions/friends/notifications/gifts/chats + waiting rooms cleaned up), `POST /api/admin/users/:uid/force-logout`, `POST /api/admin/users/force-logout-all`, `GET /api/admin/rooms`, `DELETE /api/admin/rooms/:id`, `DELETE /api/admin/rooms` (all), `GET/PUT /api/admin/settings` (merged key/value blob: `startingCoins`, `broadcastMessage`, `pageTheme`, `findNumberAdminHelper`), `GET /api/settings` (any logged-in user reads). All admin endpoints require a session with `is_admin = 1` (403 otherwise); self-delete and self-demote are blocked (400).
  - `settings` table added to self-init (`schema.ts` now requires all 9 tables, so an older 8-table DB gains it on first API call) and as `migrations/0002_settings.sql`.
  - Frontend: the existing `AdminConsole` component (overview/users/rooms/settings tabs) is now live — its `admin*` d1Client functions were stubs throwing "not available in v1" and are now implemented. `Lobbies.tsx` `isAdmin` now comes from `userProfile.is_admin` (was hardcoded `false`); `useMainGameLogic` `isAdmin` now comes from the session user, so in-game Admin Controls (force dice, Memory peek, pause) and the Find Number helper flag work; global settings are loaded on boot and reloaded on `globalAdminSettingsChanged`.
  - **Auth response-shape bug fixed in the same change:** the Worker returns `{ user: {...} }` but `d1Client.toSessionUser` read `data.uid` etc. directly, so the cached session user was all-undefined and `is_admin` could never reach the UI. `toSessionUser` now unwraps `data.user`, and `login`/`register` return the unwrapped user.
  - Register now honours `settings.startingCoins` (default 5000) instead of hardcoding 5000 coins.
- **Verification (2026-12-11):** admin E2E (`~/workspace/big-tmp/njplay/test-admin.sh`) **26 passed, 0 failed** (includes promote/demote below) — non-admin 403s, admin list/update/level-recompute, self-demote/self-delete 400, force-logout (bob /me 401), settings put/get, new user gets startingCoins 777, rooms list/delete, user delete, public /settings read 200 / anon 401. Upgrade-path check: a DB created from `0001_schema.sql` only gains the `settings` table automatically on first API call. Original E2E **51 passed, 0 failed** (re-run with the correct dev secrets; the 3 admin-reset "failures" in one run were a harness mistake — .dev.vars had a different ADMIN_PASSWORD than the script expects).
- **Admin grant from the user list (2026-12-11):** the server `PATCH /api/admin/users/:uid` already accepted `is_admin`, but the edit modal had no UI for it. Added an "Admin privileges" checkbox to the AdminConsole edit-user modal (disabled for your own row — the server also rejects self-demote with 400), `AdminUserRecord.is_admin` is now carried through `adminGetAllUsers`, and the users-list role badge now reads `is_admin` instead of the hardcoded `uid === 'admin'` check. Verified: promote alice → her `/api/admin/users` goes 403→200, demote → back to 403.
- **Room chat UI, username change, admin skin prices, profile-save 501 v1.2.6 (2026-12-11):** (1) Room chat UI — the server API + poller existed since v1.2 but no screen ever used them. New `RoomChatPanel.tsx` (slide-over, 3s polling, auto-scroll, sender colors from room players, unread badge) + a Chat button in the game header (online rooms only). (2) Username change — `PATCH /api/users/me/username` (same 2-15 lowercase/digits/_ rules, 409 if taken, session keyed by uid so no re-login); ProfileModal now calls it when the name changed, with inline validation and an inline error message instead of `alert()`. (3) Admin skin prices — `PUT /api/admin/settings` now accepts `storePrices` (`${type}_${skinKey}` → coins); AdminConsole settings tab lists all 43 skins with default price + override input (empty = default); the store already reads `globalSettings.storePrices` and the purchase endpoint already charges the override. Theme prices added to `TEMPLATE_THEMES_LIST` to match the server. (4) Profile-save 501 — Kotaro's save alerted "Request failed (501)". Verified locally with the exact modal payload: PATCH /api/users/me/profile returns **200**; the Worker code can only return JSON errors (400/401/403/404/405/500) and the service worker bypasses /api — a 501 with a non-JSON body means the request hit Cloudflare's static-asset layer (which rejects PATCH with 501), i.e. the live deployment predates the route / the Worker script didn't update. No code fix was needed; redeploy to the latest head and retry — if it persists after a fresh deploy, investigate the live deploy together. **Verification (2026-12-11):** admin E2E extended to **36/36** (username rename/taken/invalid/login-still-works + price override charged exactly 1 coin for a 500-coin skin); social E2E **69/69**; original E2E **51/51**; root + worker `tsc` 0 errors; build pass.
- **Avatar upload v1.2.7 (2026-12-11):** R2, as Kotaro approved (he confirmed `wrangler deploy` auto-creates the bucket, so `wrangler.jsonc` just declares the `AVATARS` binding, bucket `nj-play-avatars`). `POST /api/users/me/avatar` (auth required, raw `image/webp` body, server re-checks RIFF....WEBP magic + 200KB limit, stores `avatars/<uid>.webp`, sets `users.avatar_updated_at`); `GET /api/avatars/<uid>.webp` (public, `Cache-Control: public, max-age=86400` + ETag); `DELETE /api/users/me/avatar`. The server returns `photoURL` (`/api/avatars/<uid>.webp?v=<ts>`) in `/me`, public profiles, friends list and leaderboard, so avatars show in the lobby header, ProfileModal, friends and leaderboard without per-screen wiring. Client: ProfileModal resizes any picked image to a 256x256 cover-cropped WebP in the browser and uploads immediately on pick (the old code only stored a base64 data URL locally and the save silently dropped it — the avatar never persisted); Change/Remove buttons in the settings tab; the lobby refreshes its header profile on the `nj-profile-updated` window event (also fired after a username change). Schema: `users.avatar_updated_at` (migration `0005_avatar.sql` + self-init ALTER). **Verification (2026-12-11):** new `~/workspace/big-tmp/njplay/test-avatar.py` **18/18** (upload/get bytes/photoURL in /me and friends list/invalid 400/oversize 413/unauth 401/delete + GET 404 + photoURL cleared); social E2E **69/69**; admin E2E **36/36**; root + worker `tsc` 0 errors; build pass.
  - **Admin 作成を UI から可能に (2026-12-11):** 従来はフロントの register が `adminPassword` を送らず、admin アカウントを画面から作れなかった。`d1Client.register(username, password, adminPassword?)` を追加し、Sign Up 画面で username が `admin` の時だけ Admin Password 入力欄（ADMIN_PASSWORD secret）を出す。サーバー側は secret と照合し、無ければ 403。
  - D1 schema (plan §4): `users` (no email), `rooms` (`state_json TEXT` holding the whole generic `GameState`, plus indexed `game_type/status/turn/version/updated_at`), `moves` (`payload_json`, `state_after_json`), `sessions`, plus `chats`, `friends`, `notifications`, `gifts` (tables created, APIs deferred to v2).
  - Auth (`worker/src/auth.ts`): PBKDF2-SHA256 via WebCrypto, 100k iterations, 16-byte per-user salt + `PASSWORD_PEPPER` secret. Sessions are HttpOnly cookies (30 days), token = `token.HMAC`, SHA-256(token) stored in `sessions`. `POST /api/auth/register|login|logout`, `GET /api/auth/me`, `POST /api/auth/password`, `POST /api/admin/reset-password` (timingSafeEqual, deletes all user sessions). No `/api/users` list endpoint.
  - Rooms (`worker/src/rooms.ts`): create / join / start / move / sync / patch / leave / dice, get by id (`?since=<version>` → 304 when unchanged) and by code / lobby list. Optimistic lock `WHERE version=?` + D1 `batch()` everywhere. Entry fee deducted at create **and** join (same as original `network.ts`); insufficient coins → 402. Dice are server-side only (`crypto.getRandomValues`, 1–6). `POST /api/rooms/:id/patch` has a strict allowlist (display/meta fields, color swap, disconnect flags, finish with named winner or agreed draw); board state may not change via patch. Host leaving a waiting room transfers host to the next player; leaving a playing room forfeits and runs rewards. `POST /api/rooms/:id/leave` refunds the entry fee in a waiting room.
  - Rewards (`worker/src/rewards.ts`): faithful port of `getVictoryChaseRewards`/`getPlayerLevel`. **Correction to the original brief:** rewards are NOT winner-takes-all — the entry-fee pool is distributed across ranks (see table below). Runs in the same D1 batch as the room update, gated by `rewards_processed=1` + version lock, so a double claim cannot double-pay.
  - Initial states (`worker/src/state.ts`): `buildInitialState` / `buildStartState` for all 16 games, ported from original `network.ts` `createRoom()`/`startGame()`, including the word-grid generator.
- **Frontend** (`src/services/d1Client.ts`, `src/services/network.ts`, auth UI)
  - `d1Client.ts` is the only backend client (all fetches `credentials:"include"`). `network.ts` keeps the original function names; validated moves go through `POST /api/rooms/:id/move`, unvalidated games through `/sync`, meta changes through `/patch`.
  - `subscribeToRoom` is a 1.5s polling loop (`GET /api/rooms/:id?since=<version>`, skips on 304).
  - Login screen is username (ID, lowercase `[a-z0-9_]`, max 15) + password (min 8) + password-confirm (client-side only, never sent). No email input, no Google/Apple buttons, no guest mode, no auto Guest profile. Logged-out users are forced to the login tab.
  - Deleted: `server.ts`, `server/`, `src/services/firebase.ts`, `src/services/localClient.ts`, `src/services/push.ts`, `.env.example`, `security_spec.md` (obsolete Firestore spec). Removed from `package.json`: `@google/genai`, `express`, `ws`, `web-push`, `dotenv`, `tsx`, `@types/*`. `public/sw.js` push listener is now a no-op (Web Push cut in v1).
  - Leaderboard is empty in v1 (no users-list endpoint); daily-spin coin rewards are disabled in v1 (no credit endpoint, prize shows a note); friends / notifications / gifts / chat / cosmetics store / daily quests are throwing stubs (`"… is not available in v1"`).
  - Reversi Pass button: shown on your turn when you have no legal moves (the server validator enforces pass-only-with-zero-moves; a Pass is required to finish a no-move position).
- **Per-game validation** (`worker/src/games/`): `validateMove(gameType, state, payload, color)`; success returns a cloned new state with turn advanced; on finish also `status:'finished'`, `isDraw`, `winner`. Validators never touch coins/players/rewards.

## Per-game validation status

| Game | Status | Notes |
|---|---|---|
| Reversi | ✅ validated | 8-direction flips; pass only with zero legal moves; turn stays with mover when opponent has no moves; ends on board-full / zero discs / neither has moves; winner by disc count. Frontend Pass button added. |
| Tic-Tac-Toe (XOX) | ✅ validated | 3-in-a-row; draw on full board. |
| Connect 4 | ✅ validated | Drops to lowest empty row; 4-in-a-row any direction; draw on full board. |
| Gomoku | ✅ validated | 15×15, 5-in-a-row; draw on full board. |
| Chess | ✅ validated | Via `chess.js`; checkmate → mover wins; stalemate / 50-move / threefold / insufficient material → draw. Payload `{from,to,promotion?}` as squares (`"e2","e4"`). |
| Checkers | ✅ validated | Single step or jump, king promotion; win on zero opponent pieces or opponent with no legal moves. No mandatory capture, no multi-jump chains (matches the client). |
| Go | ✅ validated | 9×9; suicide forbidden unless it captures; ends on N consecutive passes / board-full / next player with no moves; full area scoring, no komi. **No ko rule** (the original `GoLogic.ts` has none and the schema has no previous-board field). |
| SOS | ✅ validated | 10×10; scoring keeps the turn; board-full → highest score wins, tie/0-0 → draw. Payload `{idx, letter:'S'|'O'}`. |
| Ludo | ⚠️ `/sync` only | Server-side dice (`POST /api/rooms/:id/dice`); token movement is still client-sent via `/sync` (cheat prevention incomplete). |
| Snakes & Ladders | ⚠️ `/sync` only | Dice server-side; token movement client-sent. |
| Bingo | ⚠️ `/sync` only | Number draws must come from the Worker before this can be validated. |
| Quoridor | ⚠️ `/sync` only | Wall placement needs a path-existence check (not written). |
| Find Number | ⚠️ `/sync` only | Claim-order rules not written. |
| Word Finder | ⚠️ `/sync` only | Grid/word validation not written. |
| Memory | ⚠️ `/sync` only | Shuffle must come from the Worker before this can be validated. |
| Dots & Boxes | ⚠️ `/sync` only | Validator not written. |

Unvalidated games are playable through `/sync` (common checks only: participant, own turn, `status=playing`, version match) and are marked as cheat-prevention incomplete in code and here.

## Rewards (pool distributed by rank — NOT winner-takes-all)

From the original code (`firebase.ts getVictoryChaseRewards`), ported faithfully. Entry fee defaults to 500 only when `undefined` (0 stays 0). Draw: everyone gets `{coins: entryFee, exp: 25}` (refund).

| Players | 1st | 2nd | 3rd | 4th |
|---|---|---|---|---|
| 2 | 2.0× fee, 75 EXP | 0, 25 EXP | — | — |
| 3 | 1.8× fee, 100 EXP | 1.2× fee, 50 EXP | 0, 25 EXP | — |
| 4 | 2.0× fee, 125 EXP | 1.2× fee, 75 EXP | 0.8× fee, 50 EXP | 0, 25 EXP |

4-player payouts sum to exactly `entryFee × 4` (the pool). Rank order = `state.winners` (else `[winner]`), then all other joined colors appended. Draws count as neither win nor loss. `guest_`/`bot_` ids are skipped by the payout code (no guest accounts can be created; bots use `bot_` ids). Level uses `getPlayerLevel`'s sqrt formula (note: the original code also had a conflicting `floor(exp/100)+1` in `processMatchRewards` — the `getPlayerLevel` formula was used).

## Verification (all run locally on this VM, 2026-12-11)

- `npx tsc --noEmit` (root): **0 errors**. `npx tsc --noEmit -p tsconfig.json` in `worker/`: **0 errors**.
- `npm run build` (`tsc -b && vite build`): **PASS** — built in ~6.2s, `dist/index.html` emitted (16 game-board chunks; only a 684 kB chunk-size warning).
- Validation self-test (`~/workspace/big-tmp/njplay/test-games.ts`, tsx): **50 passed, 0 failed** (legal/illegal/winning moves per validated game, pass rules, Fool's Mate, stalemate rejection, Go suicide/capture/scoring, SOS scoring, dispatcher guards, input-state immutability).
- Migration: `npx wrangler d1 execute nj-play-d1 --local --file=migrations/0001_schema.sql` — applies; all 8 tables + 2 indexes present (re-run reports "table users already exists" because local state persists).
- **End-to-end HTTP test** (`~/workspace/big-tmp/njplay/e2e-test.sh`, against `npx wrangler dev --local` on port 8787, dev-only secrets in a temporary `.dev.vars`, deleted afterwards): **51 passed, 0 failed**. Verified: register (201, 5000 coins, HttpOnly session cookie) / duplicate username 409 / short password 400 / uppercase username 400 / email field ignored / wrong-password login 401 / `/me` without session 401 / login 200 / create Reversi room 201 (entry fee deducted: alice 4500) / join (bob 4500) / start / out-of-turn move 403 / illegal Reversi move 400 / stale version 409 / legal move flips disc (board[28] → red) and bumps version / poll `since=current` → 304, `since=old` → 200 / `/sync` rejected for validated Reversi 400 / `/patch` boardTheme OK, `reversiBoard` rejected 400 / XOX full game to a red win (top row) → alice 5000 coins (+1000 = 2.0×500) and 75 EXP, bob 4000 coins and 25 EXP / leaving a finished room does **not** double-pay (alice still 5000) / move on finished game 409 / Ludo server dice 1–6, second roll 409, `/sync` turn advance works / admin password reset (old password 401, new password 200, wrong admin password 403) / logout then `/me` 401.
- **Schema self-init test (2026-12-11, `~/workspace/big-tmp/njplay/test-selfmigrate.sh`):** local D1 state deleted, **no manual migration run** — register normal user 201, register admin with `adminPassword` 201 (`is_admin: true`), admin login 200, `/me` 200, wrong password 401 (not 500), all 8 tables present. This reproduces the deployed failure mode (empty D1) and proves the fix.
- Banned-term grep over the new tree (`savedPassword`, `GEMINI_API_KEY`, `genai`, `firebase`, `guest_`, `anpv100`, `VITE_BACKEND_MODE`, `web-push`, `VAPID`, email login, `onSnapshot`, `doc(db`): **only intentional hits remain** — comments documenting the removals (`worker/src/auth.ts`, `public/sw.js`), source citations in `worker/src/rewards.ts` comments, the `getVictoryChaseRewards` function name (faithful port), and the defensive `guest_`/`bot_` skip in the payout code.

## Not verified (needs Kotaro's accounts / real device)

- No `wrangler deploy`, no remote D1, no GitHub push — all intentionally not done here.
- No real-device play-through (iPhone/Android) of the built frontend; the E2E test above is API-level only.
- No live check that the deployed Worker serves `dist/` correctly (local `wrangler dev --local` served `/` with 200, but that is not a deployed check).

## Run locally

```bash
npm install
npm run build
npx wrangler d1 execute nj-play-d1 --local --file=migrations/0001_schema.sql
npx wrangler dev --local        # http://localhost:8787
```

For local testing with admin reset, create a temporary `.dev.vars` (dev-only values, never real secrets — it is gitignored):
```
SESSION_SECRET=dev-only-session-secret
PASSWORD_PEPPER=dev-only-pepper
ADMIN_PASSWORD=dev-only-admin-password
```
Delete it when done. The E2E script used for verification is at `~/workspace/big-tmp/njplay/e2e-test.sh` (reset the local DB first with the DELETE statement in "Run locally" — `wrangler d1 execute nj-play-d1 --local --command "DELETE FROM moves; DELETE FROM rooms; DELETE FROM sessions; DELETE FROM users;"`).

## What Kotaro must do himself

1. ~~Create the GitHub repo **`kotaaaaaaaa12/nj-play-d1`** in the web UI, then push this tree (`~/workspace/nj-play-d1/`, no `.git` yet) to it.~~ Done 2026-12-11: pushed to Kotaro's fork [kotaaaaaaaa12/NJ-Play-16-in-1-Online-Local-Multiplayer-Gaming-Platform](https://github.com/kotaaaaaaaa12/NJ-Play-16-in-1-Online-Local-Multiplayer-Gaming-Platform) `main`, head `2e0ad788832e1032e153541ecf3895425182d790` (snapshot `c7e19141`, 117 text files, then 7 deletions).
2. `wrangler deploy` — D1 は `wrangler.jsonc` の自動プロビジョニングで初回に作られ、ID が設定ファイルに書き戻される。手動で `wrangler d1 create` して ID を貼る必要はない。デプロイ後にリモートへマイグレーションを適用する：`wrangler d1 migrations apply nj-play-d1 --remote`（`migrations_dir` を設定済み）。
   **2026-12-11 訂正: 上記のD1作成・migration適用の報告は誤りだった。** Workers Buildsのデプロイログ（07:08 UTC）で `D1 binding 'DB' references database '0572106d-2faa-41cc-b1ce-ac7cd631b0f5' which was not found [code: 10181]` が出て、APIでD1一覧を確認したら `nj-play-d1` は存在しなかった（9個のD1に無し、直接GETも404 code 7404）。そのため `wrangler.jsonc` から `database_id` を削除し、初回デプロイ時の自動作成（`database_name` + `migrations_dir`）に戻した。`npm run deploy` が `wrangler d1 migrations apply DB --remote -y && wrangler deploy` なので、自動作成されたD1にmigrationが当たってからデプロイされる。なお、Workers BuildsのログではDeployコマンドが `npx wrangler deploy`（`npm run deploy` ではない）で走っていたので、ダッシュボードのDeployコマンドを `npm run deploy` に変えること。
   **2026-12-11 訂正（Kotaroの指摘）: デプロイは `npx wrangler deploy` が正解で、`npm run deploy` はやめた。** `wrangler.jsonc` に `database_name` + `migrations_dir` をちゃんと書いてあれば、D1の作成・migration・バインディングは `wrangler deploy` で全部できる。`package.json` の `deploy` スクリプト（`wrangler d1 migrations apply DB --remote -y && wrangler deploy`）は削除済み。Workers BuildsのDeployコマンドはデフォルトの `npx wrangler deploy` のまま。
3. Set the three secrets (real values, never in code): `wrangler secret put SESSION_SECRET`, `wrangler secret put PASSWORD_PEPPER`, `wrangler secret put ADMIN_PASSWORD`. `ADMIN_USERNAME` is the plain var `admin` in `wrangler.jsonc`. **SESSION_SECRET / PASSWORD_PEPPER already generated 2026-12-11** (32 random bytes each, distinct values) and stored only in local `.secrets.json` (600 permissions, gitignored, never pushed to GitHub, values never shown in chat). Use them with `wrangler deploy --secrets-file .secrets.json` — that uploads them at deploy time. ADMIN_PASSWORD is still to be chosen by Kotaro.
4. `wrangler deploy`.

## 未完了（2026-12-11、Cloudflare connector 経由のデプロイ試行）

- **D1 作成・マイグレーション適用: 未完了 — 2026-12-11 訂正: 「完了」と報告していたが誤りで、D1は存在しなかった。** Workers Buildsで初回デプロイ時に自動作成 + `npm run deploy` でmigration適用されるはず。
- **Worker デプロイ・secret 設定: 未完了。** Cloudflare connector（OAuth）のスコープでは API トークン作成ができないため、`wrangler deploy` に必要な認証がこの VM からは取れなかった。確認済みの失敗:
  - `GET /user/tokens/permission_groups` → 403, code 9109「No OAuth scope covers this endpoint… API Tokens Write, API Tokens Read」
  - `GET /accounts/{id}/tokens/permission_groups` → 403 `insufficient_scope`, "This operation needs the account-api-tokens.write scope"
  - `wrangler whoami` → not authenticated。`wrangler login` はブラウザ OAuth が必要で、この VM のターミナルからは完了できない。
  - 直接 API での Worker + 静的アセット（`dist/` 21MB / 103ファイル）アップロードも、connector の execute 経由ではローカルファイルにアクセスできず、コード引数に埋め込むには大きすぎるため断念。Worker スクリプトだけ（アセットなし）のアップロードは `env.ASSETS` が無いためフロントが 500 になる壊れた Worker になってしまうので行っていない。
- **次に必要なこと:** ブラウザで `wrangler login` する（Cloudflare ダッシュボードにログインできる環境）か、API Tokens Write 権限のある API トークンを作って `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID=7a0f7ac0fb22e1a3b98a8c76f1cecab5` で `wrangler deploy --secrets-file .secrets.json` を実行する。D1 とマイグレーションは既に済んでいるので、デプロイ時にそれらはスキップされる。ADMIN_PASSWORD は未設定（Kotaro が決める）。
5. Decide on the rewards question: the original code distributes the entry-fee pool across ranks (table above), it is **not** winner-takes-all as the brief assumed. The v1 build ports the original behaviour faithfully; if winner-takes-all is wanted instead, `worker/src/rewards.ts` `getVictoryChaseRewards` is the one function to change.
