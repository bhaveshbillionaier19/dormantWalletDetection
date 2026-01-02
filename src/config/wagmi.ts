import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { sepolia } from 'wagmi/chains';

// WalletConnect project ID (public key)
const projectId = '749ada87d33cb082bbca2c9b6df2a69b';

export const wagmiConfig = getDefaultConfig({
  appName: 'Dormant Guardian',
  projectId,
  chains: [sepolia],
  ssr: false,
});

export const supportedChains = [sepolia];
