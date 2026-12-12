# LongTail Observatory — The Anatomy of Solana's Long Tail

> Built from scratch for the **CoinGecko × Superteam "Long Tail" Hackathon on Solana** — Track: **`Long Tail: Analytics, Data & Media with Coingecko Data`**.

**Live Interactive Research Desk:** https://chadmcclure368-max.github.io/solana-longtail-observatory/  
**Data Powered By:** [CoinGecko API](https://www.coingecko.com/en/api) & CoinGecko Onchain DEX Data (GeckoTerminal) + live Solana Mainnet JSON-RPC.

---

## Empirical Thesis & Editorial Design

Most crypto analytics sites dump raw token tables without answering a single structural question. **LongTail Observatory** brings **Financial Times × Edward Tufte interactive data journalism** to Solana's long tail — running live econometric models directly in the browser over 50 Solana ecosystem tokens and ~50+ live on-chain DEX pools to answer four concrete market-structure questions:

1. **Chapter I — Zipf Power-Law Atlas:** Fits an exact Log-Log OLS Zipf regression ($\ln \text{Cap}_r = a - \alpha \ln r$) across Solana's top 50 tokens, reporting live slope $\alpha$, $R^2$, Gini coefficient, Pareto 80% token count, and flagging the sharpest valuation outliers relative to Solana's empirical power law.
2. **Chapter II — Liquidity-Velocity Frontier:** Maps capitalization against 24h capital velocity (`Volume / Market Cap`) and 7-day realized volatility into four structural quadrants (*High-Velocity Long Tail*, *Liquid Core*, *Overheated Core*, *Dormant Tail*), with 1-click **Full 50-Token CSV Research Export**.
3. **Chapter III — Cross-DEX Microstructure & Pool-Age Census:** Aggregates live Solana DEX volume share, capital efficiency (`Volume / TVL`), buy/sell orderflow skew, and pool-age lifecycle cohorts (`<24h Fresh` vs `1–30d` vs `>30d Established`) across Raydium, Meteora, Orca, PumpSwap & LaunchLab.
4. **Chapter IV — 10×10 7-Day Correlation Matrix & SOL-Beta Decomposition:** Computes exact pairwise Pearson correlations over CoinGecko's live 7-day hourly sparklines alongside OLS $\beta_{\text{SOL}}$ and idiosyncratic variance share ($1 - R^2$) to distinguish **True Diversifiers** from **High-Beta SOL Proxies**.

### New Feature Built 12 Dec 2026 — Conditional SOL-Downside Exposure

Added as a distinct feature for this submission, this panel isolates hourly observations where SOL's 7-day CoinGecko price series has a negative return, then reports downside beta, downside correlation, mean token return during SOL-down hours, and the number of aligned downside observations for the highest-volume eligible Solana assets. Download CSV exports the displayed estimates for independent review. This complements the full-period beta by showing conditional co-movement during SOL drawdowns. It uses the same CoinGecko market and hourly sparkline data; it does not claim predictive performance or use fabricated observations.

---

## Verified Live Screenshots (1440×900 Desktop & 390×844 Mobile)

| Chapter I. Zipf Power-Law Atlas | Chapter II. Liquidity-Velocity Frontier |
|---|---|
| ![Zipf Atlas](docs/screenshots/01-zipf-atlas.png) | ![Liquidity Frontier](docs/screenshots/02-liquidity-frontier.png) |

| Chapter III. Cross-DEX Microstructure | Chapter IV. 10×10 Correlation & SOL Beta |
|---|---|
| ![DEX Microstructure](docs/screenshots/03-dex-microstructure.png) | ![Correlation Beta](docs/screenshots/04-correlation-beta.png) |

---

## How CoinGecko API Is Used
- **`GET /api/v3/coins/markets?category=solana-ecosystem&per_page=50&sparkline=true&price_change_percentage=1h,24h,7d`** — supplies the 50-token Solana universe, market caps, volumes, and 7-day hourly price series for Zipf OLS regression, liquidity velocity, and the 10×10 correlation & SOL-beta decomposition.
- The hourly sparkline series also powers the **Conditional SOL-Downside Exposure** feature, which calculates downside-only beta, correlation, and average returns from observed hours when SOL's return is negative.
- **CoinGecko Onchain DEX API (`pools?sort=h24_volume_usd_desc`, `trending_pools`, `new_pools` on `networks/solana`)** — builds the live multi-feed Solana DEX venue share, capital efficiency, orderflow skew, and pool-age cohort census.
- Includes smart TTL caching, 429 retry-backoff, visible **Data powered by CoinGecko API** attribution, live API telemetry, and an optional in-app Demo/Pro API Key modal.

## How Solana Is Used
- Direct **Solana Mainnet JSON-RPC (`solana-rpc.publicnode.com`)** telemetry via `getEpochInfo` and `getRecentPerformanceSamples` displays live Mainnet Slot, Epoch, and realized network TPS in the editorial masthead, paired with live on-chain Solana DEX pool microstructure across Raydium, Meteora, Orca, and PumpSwap.

---

## Setup & Running Locally

```bash
git clone https://github.com/chadmcclure368-max/solana-longtail-observatory.git
cd solana-longtail-observatory
cp .env.example .env   # Optional: works out of the box with CoinGecko Public API!
npm install
npm test               # Runs statistical-engine tests, including downside exposure
npm run dev            # Launches local Vite dev server
```

## License
MIT © 2026 LongTail Observatory Contributors
