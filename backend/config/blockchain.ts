// Blockchain configuration for the listener service
// This file is for your external Node.js backend

export const BLOCKCHAIN_CONFIG = {
  // Use environment variables for these - defaults to Sepolia testnet
  ALCHEMY_WS_URL: process.env.ALCHEMY_WS_URL || 'wss://eth-sepolia.g.alchemy.com/v2/YOUR_API_KEY',
  INFURA_WS_URL: process.env.INFURA_WS_URL || 'wss://sepolia.infura.io/ws/v3/YOUR_PROJECT_ID',
  
  // Which provider to use: 'alchemy' or 'infura'
  PROVIDER: process.env.BLOCKCHAIN_PROVIDER || 'alchemy',
  
  // Polling interval for checking blocks (fallback if WS fails)
  POLL_INTERVAL_MS: 12000, // ~12 seconds per block on Ethereum
};

export const getProviderUrl = (): string => {
  return BLOCKCHAIN_CONFIG.PROVIDER === 'alchemy' 
    ? BLOCKCHAIN_CONFIG.ALCHEMY_WS_URL 
    : BLOCKCHAIN_CONFIG.INFURA_WS_URL;
};
