# LongTail Scout

AI agent that tracks long-tail Solana tokens via the CoinGecko API and publishes a
daily leaderboard + brief. Built for the **CoinGecko Long Tail Hackathon**
(AI Agents track), 1–15 Dec 2026.

Data by CoinGecko API.

## How it works

1. **Worker** (`worker/fetch.mjs`, Node 22, no dependencies) polls CoinGecko Pro API
   every day: new Solana pools, trending Solana pools, trending coins, top
   gainers/losers — then scores each token on liquidity, volume, price action
   and pool age, and writes `docs/data/tokens.json`.
2. **Brief** (`worker/brief.mjs`) asks Gemini to write a short English brief over
   the scored leaderboard (falls back to a template brief when no Gemini key
   is configured) and writes `docs/data/brief.json`.
3. **Dashboard** (`docs/`) is a static site served by GitHub Pages: live
   leaderboard, sparklines, the agent brief, Jupiter links per token, and the
   required "Data by CoinGecko API" credit on every data screen.
4. **GitHub Action** (`.github/workflows/daily.yml`) runs the worker + brief
   daily and commits fresh data.

Paper-only: no trading, no real money, no wallet connected.

## Run locally

```bash
export COINGECKO_API_KEY="..."   # Pro key (Analyst plan); never commit it
node worker/fetch.mjs
node worker/brief.mjs            # needs GEMINI_API_KEY, or writes a template brief
```

## Deploy

GitHub Pages serves `docs/` from `main`. The Action refreshes data daily;
secrets needed: `COINGECKO_API_KEY` (required), `GEMINI_API_KEY` (optional).

## Links

- Hackathon: https://superteam.fun/earn/hackathon/long-tail
- Superteam profile: https://superteam.fun/earn/t/Ombray
