# Pump.fun Monitor

A real-time monitoring system for detecting new coin creations on [pump.fun](https://pump.fun).

## Features

- 🔗 On-chain Solana monitoring via RPC (default mode)
- 🔄 WebSocket connection to pump.fun (optional)
- 🪙 Detects new coin creation events
- 📈 Monitors coin updates
- 💱 Tracks buy/sell trades (WebSocket mode only)
- 🔁 Automatic reconnection on connection loss
- ✅ Prevents duplicate notifications

## Installation

1. Install dependencies:
```bash
npm install
```

2. Configure monitoring mode (optional):
```bash
# Copy the example environment file
cp .env.example .env

# Edit .env to set your preferred monitoring mode
# MONITORING_MODE=onchain (default) or websocket
```

## Usage

Start the monitor:
```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

## Monitoring Modes

### On-Chain Mode (Default)
Monitors Solana blockchain transactions directly via RPC. This mode:
- Listens to Pump.fun program logs on-chain
- Detects new coin creations directly from blockchain
- More reliable and decentralized
- Requires Solana RPC connection

**Advantages:**
- Direct on-chain monitoring
- Not dependent on pump.fun WebSocket availability
- More reliable detection

**To use a custom RPC:**
```bash
# Set SOLANA_RPC_URL in your .env file
SOLANA_RPC_URL=https://rpc.helius.xyz/?api-key=YOUR_API_KEY
```

### WebSocket Mode (Optional)
Connects directly to pump.fun's WebSocket API. This mode provides:
- Real-time event notifications
- Trade tracking (buy/sell events)
- Coin update notifications
- Lower latency for new coin detection

**Advantages:**
- Lower latency
- More detailed event information
- Trade tracking

**To use WebSocket mode:**
```bash
# Set MONITORING_MODE=websocket in your .env file
MONITORING_MODE=websocket
```

**RPC Providers:**
- Public endpoint (free): `https://api.mainnet-beta.solana.com`
- Helius: Get free API key at [helius.dev](https://www.helius.dev)
- QuickNode: Various pricing tiers
- Alchemy: Free tier available

## Output

When a new coin is created, you'll see detailed information:

```
================================================================================
🪙 NEW COIN CREATED!
================================================================================
Name: Example Coin
Symbol: EXMPL
Mint Address: 7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU
Creator: Gs7Kt...
Description: This is an example coin description...
Image: https://...
Twitter: https://twitter.com/...
Telegram: https://t.me/...
Website: https://...
Pump.fun URL: https://pump.fun/coin/7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU
================================================================================
```

You'll also see trade updates (WebSocket mode only):
```
💱 BUY: 0.5000 SOL on EXMPL
💱 SELL: 0.2500 SOL on EXMPL
```

**On-chain mode output:**
When a new coin is detected on-chain, you'll see:
```
🪙 NEW COIN CREATED (ON-CHAIN)!
Mint Address: 7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU
Signature: 5zKx...
Slot: 123456789
Name: Example Coin
Symbol: EXMPL
Creator: Gs7Kt...
Description: This is an example coin description...
Twitter: https://twitter.com/...
Telegram: https://t.me/...
Website: https://...
Pump.fun URL: https://pump.fun/coin/7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU
Solscan: https://solscan.io/tx/5zKx...
```

## API Endpoints Used

- WebSocket: `wss://api.pump.fun/ws`
- REST API: `https://api.pump.fun/coins`

## Events Monitored

1. **new_coin**: Triggered when a new coin is created
2. **coin_updated**: Triggered when coin metadata is updated
3. **trade_created**: Triggered when a buy/sell trade occurs

## Stopping the Monitor

Press `Ctrl+C` to gracefully stop the monitor.

## Requirements

- Node.js 16+ with ES modules support
- Internet connection to access pump.fun API

## License

MIT
