# Polymarket Opportunity Scanner

A read-only dashboard for exploring public Polymarket market data and ranking markets with a transparent discovery heuristic.

## Features

- Live public-market refresh
- YES / NO prices and spread
- Liquidity and 24-hour volume
- Search, category views, and watchlist
- High-edge and high-liquidity filters
- Demo fallback if the public API is unavailable
- No wallet connection, order placement, or automated trading

## Run locally

```sh
python3 -m http.server 4173
```

Then open `http://localhost:4173`.

## Edge score

The displayed edge score is a local discovery heuristic based on outcome imbalance and liquidity. It is not a probability forecast, expected-value calculation, or financial recommendation.
