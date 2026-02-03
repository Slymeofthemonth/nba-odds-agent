# NBA Odds Agent 🏀

AI-optimized NBA betting odds and arbitrage finder. Paid API via x402.

## Endpoints

| Endpoint | Price | Description |
|----------|-------|-------------|
| `/entrypoints/health/invoke` | Free | Health check + cache status |
| `/entrypoints/odds-nba/invoke` | $0.005 | Compressed odds from DK, FanDuel, BetMGM, Caesars |
| `/entrypoints/arb-nba/invoke` | $0.03 | Find arbitrage opportunities across books |

## Why Compressed?

Raw odds APIs return massive payloads. This agent compresses them into an AI-friendly format:

```
Books: dk=DraftKings, fd=FanDuel, mgm=BetMGM, csr=Caesars
Markets: ml=moneyline, sp=spread, tot=total
Odds: American format (+150, -110)
```

## Usage

### Get odds

```bash
curl -X POST https://nba-odds-agent-production.up.railway.app/entrypoints/odds-nba/invoke \
  -H "Content-Type: application/json" \
  -d '{"input": {}}'
```

### Find arbitrage

```bash
curl -X POST https://nba-odds-agent-production.up.railway.app/entrypoints/arb-nba/invoke \
  -H "Content-Type: application/json" \
  -d '{"input": {"min_edge": 1}}'
```

Response includes:
- `stake` — % of $100 to bet on each leg
- `edge` — guaranteed profit %

### Health check

```bash
curl -X POST https://nba-odds-agent-production.up.railway.app/entrypoints/health/invoke \
  -H "Content-Type: application/json" \
  -d '{"input": {}}'
```

## x402 Payment

Paid endpoints return a `402 Payment Required` response with payment details. Use an x402-compatible client or the [x402 SDK](https://github.com/coinbase/x402) to complete payment.

## Self-Hosting

### 1. Install dependencies

```bash
bun install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Required variables:
- `ODDS_API_KEY` — from [The Odds API](https://the-odds-api.com)
- `AGENT_WALLET_PRIVATE_KEY` — your agent's wallet
- `PAYMENTS_RECEIVABLE_ADDRESS` — where payments go

### 3. Run locally

```bash
bun run dev
```

### 4. Deploy to Railway

```bash
railway init --name nba-odds-agent
railway up --detach
railway variables set ODDS_API_KEY=... AGENT_WALLET_PRIVATE_KEY=... PAYMENTS_RECEIVABLE_ADDRESS=...
railway domain
```

## Data Source

Odds data from [The Odds API](https://the-odds-api.com) — covers 70+ sports, 40+ bookmakers.

## Built With

- [Lucid Agents SDK](https://github.com/lucid-labs/lucid-agents)
- [Bun](https://bun.sh)
- [x402](https://github.com/coinbase/x402)

## License

MIT
