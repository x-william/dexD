import WebSocket from 'ws';
import axios from 'axios';
import { Connection, PublicKey } from '@solana/web3.js';

class PumpFunMonitor {
  constructor(options = {}) {
    this.ws = null;
    this.knownCoins = new Set();
    this.reconnectDelay = 5000;
    this.isRunning = false;
    this.monitoringMode = options.monitoringMode || process.env.MONITORING_MODE || 'onchain'; // 'websocket' or 'onchain' (default: onchain)
    this.solanaRpcUrl = options.solanaRpcUrl || process.env.SOLANA_RPC_URL || 'https://mainnet.helius-rpc.com/?api-key=5225f11c-1788-4c0a-b261-2def9ce8b822';
    this.pumpFunProgramId = new PublicKey('6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P'); // Pump.fun program ID
    this.connection = null;
    this.subscriptionId = null;
  }

  async start() {
    if (this.isRunning) {
      console.log('Monitor is already running');
      return;
    }

    console.log('🚀 Starting Pump.fun Monitor...');
    console.log(`📡 Monitoring mode: ${this.monitoringMode.toUpperCase()}`);
    this.isRunning = true;
    
    await this.loadExistingCoins();
    
    if (this.monitoringMode === 'onchain') {
      this.connectSolanaOnChain();
    } else {
      this.connectWebSocket();
    }
  }

  async loadExistingCoins() {
    try {
      console.log('📊 Loading existing coins...');
      const response = await axios.get('https://api.pump.fun/coins', {
        timeout: 10000, // 10 second timeout
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });
      const coins = response.data || [];
      
      coins.forEach(coin => {
        if (coin && coin.mint) {
          this.knownCoins.add(coin.mint);
        }
      });
      
      console.log(`✅ Loaded ${this.knownCoins.size} existing coins`);
    } catch (error) {
      if (error.response?.status === 525) {
        console.log('⚠️  Cloudflare SSL error - pump.fun API may be temporarily unavailable');
        console.log('   Monitor will continue without existing coins cache');
      } else if (error.code === 'ECONNABORTED') {
        console.log('⚠️  Request timeout - pump.fun API is slow to respond');
        console.log('   Monitor will continue without existing coins cache');
      } else {
        console.log('⚠️  Could not load existing coins:', error.message);
        console.log('   Monitor will continue without existing coins cache');
      }
      // Continue anyway - the monitor will work without the cache
    }
  }

  connectWebSocket() {
    const wsUrl = 'wss://api.pump.fun/ws';
    console.log(`🔗 Connecting to WebSocket: ${wsUrl}`);
    
    this.ws = new WebSocket(wsUrl, {
      handshakeTimeout: 10000
    });

    this.ws.on('open', () => {
      console.log('✅ Connected to Pump.fun WebSocket');
      this.subscribeToEvents();
    });

    this.ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        await this.handleMessage(message);
      } catch (error) {
        console.error('❌ Error parsing message:', error.message);
      }
    });

    this.ws.on('error', (error) => {
      if (error.code === 'ECONNRESET' || error.code === 'ETIMEDOUT') {
        console.error('❌ WebSocket connection error:', error.message);
        console.log('   Connection failed - this may be due to Cloudflare protection');
      } else {
        console.error('❌ WebSocket error:', error.message);
      }
    });

    this.ws.on('close', (code, reason) => {
      console.log('🔌 WebSocket connection closed');
      if (reason) {
        console.log(`   Reason: ${reason.toString()}`);
      }
      if (this.isRunning) {
        console.log(`🔄 Reconnecting in ${this.reconnectDelay / 1000} seconds...`);
        setTimeout(() => this.connectWebSocket(), this.reconnectDelay);
      }
    });
  }

  async connectSolanaOnChain() {
    try {
      console.log('🔗 Connecting to Solana RPC...');
      console.log(`📍 RPC URL: ${this.solanaRpcUrl}`);
      
      this.connection = new Connection(this.solanaRpcUrl, 'confirmed');
      
      // Test connection
      const version = await this.connection.getVersion();
      console.log(`✅ Solana RPC connection established (version: ${version['solana-core']})`);
      
      // Subscribe to program logs from Pump.fun
      this.subscriptionId = this.connection.onLogs(
        this.pumpFunProgramId,
        (logs, context) => {
          this.handleSolanaLogs(logs, context);
        }
      );

      console.log('✅ Subscribed to Pump.fun program logs');
      console.log('📡 Listening for on-chain transactions...');
    } catch (error) {
      console.error('❌ Failed to connect to Solana RPC:', error.message);
      if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT') {
        console.log('   Connection refused or timeout - check your RPC URL');
      }
      if (this.isRunning) {
        console.log(`🔄 Reconnecting in ${this.reconnectDelay / 1000} seconds...`);
        setTimeout(() => this.connectSolanaOnChain(), this.reconnectDelay);
      }
    }
  }

  async handleSolanaLogs(logs, context) {
    try {
      const logLines = logs.logs || [];
      
      // Look for coin creation patterns in logs
      // Pump.fun logs typically contain information about new coins
      for (const line of logLines) {
        if (line.includes('create') || line.includes('mint') || line.includes('initialize')) {
          // Parse the log to extract mint address
          const mintMatch = line.match(/[1-9A-HJ-NP-Za-km-z]{32,44}/);
          if (mintMatch && !this.knownCoins.has(mintMatch[0])) {
            await this.handleOnChainNewCoin(mintMatch[0], context);
            break; // Only process once per transaction
          }
        }
      }
    } catch (error) {
      console.error('❌ Error handling Solana logs:', error.message);
    }
  }

  async handleOnChainNewCoin(mintAddress, context) {
    if (this.knownCoins.has(mintAddress)) {
      return;
    }

    this.knownCoins.add(mintAddress);

    console.log('\n' + '='.repeat(80));
    console.log('🪙 NEW COIN CREATED (ON-CHAIN)!');
    console.log('='.repeat(80));
    console.log(`Mint Address: ${mintAddress}`);
    console.log(`Signature: ${context.signature}`);
    console.log(`Slot: ${context.slot}`);
    
    // Try to fetch additional details from pump.fun API
    try {
      const response = await axios.get(`https://api.pump.fun/coins/${mintAddress}`);
      const coinData = response.data;
      
      if (coinData) {
        console.log(`Name: ${coinData.name || 'N/A'}`);
        console.log(`Symbol: ${coinData.symbol || 'N/A'}`);
        console.log(`Creator: ${coinData.creator || 'N/A'}`);
        console.log(`Description: ${coinData.description?.substring(0, 100) || 'N/A'}...`);
        console.log(`Twitter: ${coinData.twitter || 'N/A'}`);
        console.log(`Telegram: ${coinData.telegram || 'N/A'}`);
        console.log(`Website: ${coinData.website || 'N/A'}`);
      }
    } catch (error) {
      console.log('⚠️  Could not fetch additional details yet (coin may be syncing...)');
    }
    
    console.log(`Pump.fun URL: https://pump.fun/coin/${mintAddress}`);
    console.log(`Solscan: https://solscan.io/tx/${context.signature}`);
    console.log('='.repeat(80) + '\n');
  }

  subscribeToEvents() {
    const subscribeMessage = {
      method: 'subscribe',
      params: ['new_coin', 'coin_updated', 'trade_created']
    };
    this.ws.send(JSON.stringify(subscribeMessage));
    console.log('📡 Subscribed to new coin events');
  }

  async handleMessage(message) {
    if (message.method === 'event') {
      const eventType = message.params?.type;
      const data = message.params?.data;

      if (eventType === 'new_coin' && data) {
        await this.handleNewCoin(data);
      } else if (eventType === 'coin_updated' && data) {
        await this.handleCoinUpdated(data);
      } else if (eventType === 'trade_created' && data) {
        await this.handleTradeCreated(data);
      }
    }
  }

  async handleNewCoin(coinData) {
    const mint = coinData.mint;
    
    if (this.knownCoins.has(mint)) {
      return;
    }

    this.knownCoins.add(mint);
    
    console.log('\n' + '='.repeat(80));
    console.log('🪙 NEW COIN CREATED!');
    console.log('='.repeat(80));
    console.log(`Name: ${coinData.name || 'N/A'}`);
    console.log(`Symbol: ${coinData.symbol || 'N/A'}`);
    console.log(`Mint Address: ${mint}`);
    console.log(`Creator: ${coinData.creator || 'N/A'}`);
    console.log(`Description: ${coinData.description?.substring(0, 100) || 'N/A'}...`);
    console.log(`Image: ${coinData.image_uri || 'N/A'}`);
    console.log(`Twitter: ${coinData.twitter || 'N/A'}`);
    console.log(`Telegram: ${coinData.telegram || 'N/A'}`);
    console.log(`Website: ${coinData.website || 'N/A'}`);
    console.log(`Pump.fun URL: https://pump.fun/coin/${mint}`);
    console.log('='.repeat(80) + '\n');
  }

  async handleCoinUpdated(coinData) {
    const mint = coinData.mint;
    if (!this.knownCoins.has(mint)) {
      return;
    }
    
    console.log(`📈 Coin updated: ${coinData.symbol || coinData.name} (${mint})`);
  }

  async handleTradeCreated(tradeData) {
    const mint = tradeData.mint;
    const action = tradeData.is_buy ? 'BUY' : 'SELL';
    const amount = tradeData.sol_amount ? parseFloat(tradeData.sol_amount).toFixed(4) : 'N/A';
    
    console.log(`💱 ${action}: ${amount} SOL on ${tradeData.symbol || mint}`);
  }

  stop() {
    console.log('🛑 Stopping monitor...');
    this.isRunning = false;
    
    if (this.monitoringMode === 'onchain') {
      if (this.connection && this.subscriptionId !== null) {
        this.connection.removeOnLogsListener(this.subscriptionId);
        console.log('🔌 Disconnected from Solana RPC');
      }
    } else {
      if (this.ws) {
        this.ws.close();
      }
    }
  }
}

// Start the monitor
const monitor = new PumpFunMonitor();
monitor.start().catch(console.error);

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\nReceived SIGINT, shutting down gracefully...');
  monitor.stop();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\nReceived SIGTERM, shutting down gracefully...');
  monitor.stop();
  process.exit(0);
});
