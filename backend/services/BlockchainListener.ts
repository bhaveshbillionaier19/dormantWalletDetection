// BlockchainListener - Monitors blockchain for activity from registered wallets
import { WebSocketProvider, TransactionResponse, Block } from 'ethers';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { getProviderUrl, BLOCKCHAIN_CONFIG } from '../config/blockchain';
import { getAiAnalyzer, TransactionData, UserContext } from './AiAnalyzer';

interface MonitoredUser {
  id: string;
  wallet_address: string;
  dormancy_threshold_days: number;
  last_active_at: string | null;
  is_monitored: boolean;
}

interface DormancyEvent {
  userId: string;
  walletAddress: string;
  txHash: string;
  dormancyDays: number;
  thresholdDays: number;
}

// Rate limiting configuration
const RATE_LIMIT_CONFIG = {
  BATCH_SIZE: 5, // Process 5 transactions at a time
  BATCH_DELAY_MS: 200, // Wait 200ms between batches
  MAX_RETRIES: 3, // Retry failed requests up to 3 times
  RETRY_DELAY_MS: 1000, // Wait 1 second before retrying
};

// Helper function to delay execution
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Helper function to chunk array into batches
const chunkArray = <T>(array: T[], size: number): T[][] => {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
};

class BlockchainListener {
  private static instance: BlockchainListener;
  private provider: WebSocketProvider | null = null;
  private supabase: SupabaseClient;
  private monitoredAddresses: Map<string, MonitoredUser> = new Map();
  private isRunning = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  private constructor() {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Missing Supabase environment variables');
    }
    
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  public static getInstance(): BlockchainListener {
    if (!BlockchainListener.instance) {
      BlockchainListener.instance = new BlockchainListener();
    }
    return BlockchainListener.instance;
  }

  // Load monitored users from Supabase
  private async loadMonitoredUsers(): Promise<void> {
    console.log('[BlockchainListener] Loading monitored users...');
    
    const { data: users, error } = await this.supabase
      .from('users')
      .select('id, wallet_address, dormancy_threshold_days, last_active_at, is_monitored')
      .eq('is_monitored', true);

    if (error) {
      console.error('[BlockchainListener] Error loading users:', error);
      throw error;
    }

    this.monitoredAddresses.clear();
    
    if (users && users.length > 0) {
      for (const user of users) {
        if (user.wallet_address) {
          this.monitoredAddresses.set(user.wallet_address.toLowerCase(), user);
        }
      }
      console.log(`[BlockchainListener] Loaded ${users.length} monitored addresses`);
    } else {
      console.log('[BlockchainListener] No monitored users found');
    }
  }

  // Calculate dormancy in days
  private calculateDormancyDays(lastActiveAt: string | null): number {
    if (!lastActiveAt) return Infinity;
    
    const lastActive = new Date(lastActiveAt);
    const now = new Date();
    const diffMs = now.getTime() - lastActive.getTime();
    return Math.floor(diffMs / (1000 * 60 * 60 * 24));
  }

  // Process a transaction with retry logic
  private async processTransaction(tx: TransactionResponse): Promise<void> {
    if (!tx.from) return;

    const fromAddress = tx.from.toLowerCase();
    const user = this.monitoredAddresses.get(fromAddress);

    if (!user) return;

    console.log(`[BlockchainListener] Detected transaction from monitored wallet: ${fromAddress}`);
    console.log(`[BlockchainListener] TX Hash: ${tx.hash}`);

    const dormancyDays = this.calculateDormancyDays(user.last_active_at);
    
    console.log(`[BlockchainListener] User dormancy: ${dormancyDays} days, threshold: ${user.dormancy_threshold_days} days`);

    // Check if dormancy threshold exceeded - trigger AI analysis
    if (dormancyDays > user.dormancy_threshold_days) {
      console.log(`[BlockchainListener] DORMANCY ALERT! Wallet ${fromAddress} exceeded threshold`);
      
      // Prepare transaction data for AI analysis
      const txData: TransactionData = {
        txHash: tx.hash,
        fromAddress: fromAddress,
        toAddress: tx.to || 'Contract Creation',
        value: tx.value ? (Number(tx.value) / 1e18).toFixed(6) : '0',
        blockNumber: tx.blockNumber || undefined,
      };

      // Prepare user context for AI analysis
      const userContext: UserContext = {
        userId: user.id,
        walletAddress: fromAddress,
        dormancyDays,
        thresholdDays: user.dormancy_threshold_days,
        lastActiveAt: user.last_active_at || new Date().toISOString(),
      };

      // Call AI Analyzer - it handles saving to Supabase
      try {
        const analyzer = getAiAnalyzer();
        const analysis = await analyzer.analyzeDormantActivity(txData, userContext);
        console.log(`[BlockchainListener] AI Analysis complete: ${analysis.risk_level} risk`);
      } catch (error) {
        console.error('[BlockchainListener] AI Analysis failed:', error);
      }
    }

    // Always update lastActiveAt
    await this.updateLastActive(user.id, fromAddress);
  }

  // Update last active timestamp
  private async updateLastActive(userId: string, walletAddress: string): Promise<void> {
    const { error } = await this.supabase
      .from('users')
      .update({ last_active_at: new Date().toISOString() })
      .eq('id', userId);

    if (error) {
      console.error('[BlockchainListener] Error updating last_active_at:', error);
    } else {
      console.log(`[BlockchainListener] Updated last_active_at for ${walletAddress}`);
    }
  }

  // Fetch transaction with retry logic
  private async fetchTransactionWithRetry(txHash: string, retries = 0): Promise<TransactionResponse | null> {
    try {
      return await this.provider?.getTransaction(txHash) || null;
    } catch (error: any) {
      // Check if it's a rate limit error
      if (error?.error?.code === 429 && retries < RATE_LIMIT_CONFIG.MAX_RETRIES) {
        console.log(`[BlockchainListener] Rate limited, retrying in ${RATE_LIMIT_CONFIG.RETRY_DELAY_MS}ms (attempt ${retries + 1}/${RATE_LIMIT_CONFIG.MAX_RETRIES})`);
        await delay(RATE_LIMIT_CONFIG.RETRY_DELAY_MS * (retries + 1)); // Exponential backoff
        return this.fetchTransactionWithRetry(txHash, retries + 1);
      }
      throw error;
    }
  }

  // Process a block - with rate limiting
  private async processBlock(block: Block): Promise<void> {
    if (!this.monitoredAddresses.size) {
      return; // No addresses to monitor
    }

    console.log(`[BlockchainListener] Processing block ${block.number} with ${block.transactions.length} transactions`);

    // Get transaction hashes
    const txHashes = block.transactions.filter((tx): tx is string => typeof tx === 'string');
    
    // If no monitored addresses, skip detailed processing
    if (this.monitoredAddresses.size === 0) {
      return;
    }

    // Process transactions in batches to avoid rate limiting
    const batches = chunkArray(txHashes, RATE_LIMIT_CONFIG.BATCH_SIZE);
    
    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];
      
      try {
        // Process batch concurrently
        const txPromises = batch.map(async (txHash) => {
          try {
            return await this.fetchTransactionWithRetry(txHash);
          } catch (error) {
            console.error(`[BlockchainListener] Failed to fetch tx ${txHash}:`, error);
            return null;
          }
        });

        const transactions = await Promise.all(txPromises);

        // Process each transaction
        for (const tx of transactions) {
          if (tx) {
            await this.processTransaction(tx);
          }
        }

        // Add delay between batches (except for last batch)
        if (i < batches.length - 1) {
          await delay(RATE_LIMIT_CONFIG.BATCH_DELAY_MS);
        }
      } catch (error) {
        console.error(`[BlockchainListener] Error processing batch ${i + 1}:`, error);
      }
    }
  }

  // Handle block event
  private async onBlock(blockNumber: number): Promise<void> {
    try {
      const block = await this.provider?.getBlock(blockNumber, true);
      if (block) {
        await this.processBlock(block);
      }
    } catch (error) {
      console.error(`[BlockchainListener] Error processing block ${blockNumber}:`, error);
    }
  }

  // Connect to blockchain provider
  private async connect(): Promise<void> {
    const wsUrl = getProviderUrl();
    console.log('[BlockchainListener] Connecting to WebSocket provider...');

    this.provider = new WebSocketProvider(wsUrl);

    // Wait for ready
    await this.provider.ready;
    console.log('[BlockchainListener] Provider ready');

    // Handle provider error events
    this.provider.on('error', (error: any) => {
      console.error('[BlockchainListener] Provider error:', error);
    });

    // Handle network changes/disconnects
    this.provider.on('network', (newNetwork: any, oldNetwork: any) => {
      if (oldNetwork) {
        console.log('[BlockchainListener] Network changed, reconnecting...');
        this.handleDisconnect();
      }
    });

    // Subscribe to new blocks
    this.provider.on('block', (blockNumber: number) => {
      this.onBlock(blockNumber);
    });

    this.reconnectAttempts = 0;
    console.log('[BlockchainListener] Connected and listening for blocks');
  }

  // Handle disconnection with exponential backoff
  private async handleDisconnect(): Promise<void> {
    if (!this.isRunning) return;

    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('[BlockchainListener] Max reconnection attempts reached');
      return;
    }

    this.reconnectAttempts++;
    const backoffMs = Math.pow(2, this.reconnectAttempts) * 1000;
    console.log(`[BlockchainListener] Reconnecting in ${backoffMs}ms (attempt ${this.reconnectAttempts})`);

    await delay(backoffMs);

    try {
      await this.connect();
    } catch (error) {
      console.error('[BlockchainListener] Reconnection failed:', error);
      this.handleDisconnect();
    }
  }

  // Public methods
  public async start(): Promise<void> {
    if (this.isRunning) {
      console.log('[BlockchainListener] Already running');
      return;
    }

    console.log('[BlockchainListener] Starting...');
    this.isRunning = true;

    await this.loadMonitoredUsers();
    await this.connect();
  }

  public stop(): void {
    console.log('[BlockchainListener] Stopping...');
    this.isRunning = false;
    
    if (this.provider) {
      this.provider.removeAllListeners();
      this.provider.destroy();
      this.provider = null;
    }
  }

  public async refreshMonitoredUsers(): Promise<void> {
    await this.loadMonitoredUsers();
  }

  public getStatus(): { isRunning: boolean; monitoredAddresses: number; reconnectAttempts: number } {
    return {
      isRunning: this.isRunning,
      monitoredAddresses: this.monitoredAddresses.size,
      reconnectAttempts: this.reconnectAttempts,
    };
  }
}

export default BlockchainListener;
