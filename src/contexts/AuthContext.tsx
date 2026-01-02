import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAccount, useSignMessage, useDisconnect } from 'wagmi';
import { SiweMessage } from 'siwe';
import { api, type AuthResponse } from '@/services/api';
import { toast } from 'sonner';

interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: AuthResponse['user'] | null;
  signIn: () => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<AuthResponse['user'] | null>(null);

  const { address, isConnected, chainId } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const { disconnect } = useDisconnect();

  // Check for existing session on mount
  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    const storedAddress = localStorage.getItem('auth_address');

    if (token && storedAddress && address && storedAddress.toLowerCase() === address.toLowerCase()) {
      // Verify token is still valid
      api.getProfile().then((result) => {
        if (result.data) {
          setUser(result.data);
          setIsAuthenticated(true);
        } else {
          // Token invalid, clear storage
          localStorage.removeItem('auth_token');
          localStorage.removeItem('auth_address');
        }
        setIsLoading(false);
      });
    } else {
      setIsLoading(false);
    }
  }, [address]);

  // Handle wallet disconnect
  useEffect(() => {
    if (!isConnected && isAuthenticated) {
      signOut();
    }
  }, [isConnected, isAuthenticated]);

  const signIn = useCallback(async () => {
    if (!address || !chainId) {
      toast.error('Please connect your wallet first');
      return;
    }

    setIsLoading(true);

    try {
      // Create SIWE message
      const siweMessage = new SiweMessage({
        domain: window.location.host,
        address,
        statement: 'Sign in to Dormant Guardian to secure your wallet.',
        uri: window.location.origin,
        version: '1',
        chainId,
        nonce: generateNonce(),
      });

      const message = siweMessage.prepareMessage();

      // Request signature
      const signature = await signMessageAsync({ account: address, message });

      // Verify with backend
      const result = await api.verifySignature({ message, signature });

      if (result.error) {
        toast.error(result.error);
        setIsLoading(false);
        return;
      }

      if (result.data) {
        localStorage.setItem('auth_token', result.data.token);
        localStorage.setItem('auth_address', address);
        setUser(result.data.user);
        setIsAuthenticated(true);
        toast.success('Successfully signed in!');
      }
    } catch (error: any) {
      if (error.code === 4001) {
        toast.error('Signature rejected');
      } else {
        toast.error('Failed to sign in. Please try again.');
        console.error('Sign in error:', error);
      }
    }

    setIsLoading(false);
  }, [address, chainId, signMessageAsync]);

  const signOut = useCallback(() => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_address');
    setUser(null);
    setIsAuthenticated(false);
    disconnect();
    toast.success('Signed out successfully');
  }, [disconnect]);

  return (
    <AuthContext.Provider value={{ isAuthenticated, isLoading, user, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

function generateNonce(): string {
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  return Array.from(array, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
