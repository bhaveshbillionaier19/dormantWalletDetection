// Load environment variables FIRST using require (before ES imports are processed)
// eslint-disable-next-line @typescript-eslint/no-var-requires
require('dotenv').config({ path: require('path').resolve(__dirname, '.env') });

// Verify env vars loaded
console.log('[ENV] SUPABASE_URL:', process.env.SUPABASE_URL ? 'loaded' : 'MISSING');
console.log('[ENV] ALCHEMY_WS_URL:', process.env.ALCHEMY_WS_URL || 'MISSING');
console.log('[ENV] Using network:', process.env.ALCHEMY_WS_URL?.includes('sepolia') ? 'Sepolia Testnet' : 'Check URL');

// Now import everything else
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import { SiweMessage } from 'siwe';
import { createClient } from '@supabase/supabase-js';

const app = express();
const PORT = process.env.PORT || 3001;

// Initialize Supabase
const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// CORS configuration
const corsOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',').map(origin => origin.trim())
  : ['http://localhost:5173', 'http://localhost:3000'];

app.use(cors({
  origin: corsOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-client-info', 'apikey'],
}));
app.use(express.json());

// Auth middleware
interface AuthRequest extends Request {
  userId?: string;
  walletAddress?: string;
}

const authMiddleware = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const token = authHeader.split(' ')[1];
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { 
      userId: string; 
      walletAddress: string 
    };
    req.userId = decoded.userId;
    req.walletAddress = decoded.walletAddress;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// Start server and blockchain listener
const startServer = async () => {
  try {
    // Import BlockchainListener
    const BlockchainListener = (await import('./services/BlockchainListener')).default;
    
    // Health check endpoint
    app.get('/health', (req, res) => {
      const listener = BlockchainListener.getInstance();
      res.json({
        status: 'ok',
        blockchain: listener.getStatus(),
      });
    });

    // PUBLIC ENDPOINTS (no auth required)
    
    // GET /public/wallets - Get all monitored wallets (public)
    app.get('/public/wallets', async (req: Request, res: Response) => {
      try {
        const { data, error } = await supabase
          .from('users')
          .select('id, wallet_address, dormancy_threshold_days, last_active_at, is_monitored')
          .eq('is_monitored', true)
          .order('created_at', { ascending: false });

        if (error) {
          console.error('[API] Error fetching wallets:', error);
          res.status(500).json({ error: 'Failed to fetch wallets' });
          return;
        }

        res.json(data || []);
      } catch (error) {
        console.error('[API] Error in /public/wallets:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
    });

    // GET /public/alerts - Get all alerts (public)
    app.get('/public/alerts', async (req: Request, res: Response) => {
      try {
        const { data, error } = await supabase
          .from('alerts')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100);

        if (error) {
          console.error('[API] Error fetching alerts:', error);
          res.status(500).json({ error: 'Failed to fetch alerts' });
          return;
        }

        res.json(data || []);
      } catch (error) {
        console.error('[API] Error in /public/alerts:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
    });

    // AUTHENTICATED ENDPOINTS
    app.post('/auth/verify', async (req: Request, res: Response) => {
      try {
        const { message, signature } = req.body;

        if (!message || !signature) {
          res.status(400).json({ error: 'Message and signature are required' });
          return;
        }

        // Parse and verify the SIWE message
        const siweMessage = new SiweMessage(message);
        const fields = await siweMessage.verify({ signature });

        if (!fields.success) {
          res.status(401).json({ error: 'Invalid signature' });
          return;
        }

        const walletAddress = fields.data.address.toLowerCase();

        // Check if user exists, create if not
        let { data: user, error } = await supabase
          .from('users')
          .select('*')
          .eq('wallet_address', walletAddress)
          .single();

        if (error && error.code === 'PGRST116') {
          // User doesn't exist, create new one
          const { data: newUser, error: createError } = await supabase
            .from('users')
            .insert({
              wallet_address: walletAddress,
              dormancy_threshold_days: 30,
              is_monitored: false,
              last_active_at: new Date().toISOString(),
            })
            .select()
            .single();

          if (createError) {
            console.error('[Auth] Error creating user:', createError);
            res.status(500).json({ error: 'Failed to create user' });
            return;
          }
          user = newUser;
        } else if (error) {
          console.error('[Auth] Error fetching user:', error);
          res.status(500).json({ error: 'Database error' });
          return;
        }

        // Generate JWT token
        const token = jwt.sign(
          { userId: user.id, walletAddress },
          process.env.JWT_SECRET!,
          { expiresIn: '7d' }
        );

        res.json({
          token,
          user: {
            id: user.id,
            wallet_address: user.wallet_address,
            dormancy_threshold_days: user.dormancy_threshold_days,
            last_active_at: user.last_active_at,
            is_monitored: user.is_monitored,
          },
        });
      } catch (error) {
        console.error('[Auth] Verification error:', error);
        res.status(500).json({ error: 'Authentication failed' });
      }
    });

    // GET /user/alerts - Fetch alerts for the logged-in user
    app.get('/user/alerts', authMiddleware, async (req: AuthRequest, res: Response) => {
      try {
        const { data, error } = await supabase
          .from('alerts')
          .select('*')
          .eq('wallet_address', req.walletAddress)
          .order('created_at', { ascending: false });

        if (error) {
          console.error('[API] Error fetching alerts:', error);
          res.status(500).json({ error: 'Failed to fetch alerts' });
          return;
        }

        res.json(data || []);
      } catch (error) {
        console.error('[API] Error in /user/alerts:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
    });

    // GET /user/profile - Get user profile
    app.get('/user/profile', authMiddleware, async (req: AuthRequest, res: Response) => {
      try {
        const { data, error } = await supabase
          .from('users')
          .select('*')
          .eq('wallet_address', req.walletAddress)
          .single();

        if (error) {
          console.error('[API] Error fetching profile:', error);
          res.status(500).json({ error: 'Failed to fetch profile' });
          return;
        }

        res.json(data);
      } catch (error) {
        console.error('[API] Error in /user/profile:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
    });

    // PUT /user/settings - Update user settings
    app.put('/user/settings', authMiddleware, async (req: AuthRequest, res: Response) => {
      try {
        const { is_monitored, dormancy_threshold_days } = req.body;

        const updateData: Record<string, any> = {};
        if (typeof is_monitored === 'boolean') updateData.is_monitored = is_monitored;
        if (typeof dormancy_threshold_days === 'number') updateData.dormancy_threshold_days = dormancy_threshold_days;

        const { data, error } = await supabase
          .from('users')
          .update(updateData)
          .eq('wallet_address', req.walletAddress)
          .select()
          .single();

        if (error) {
          console.error('[API] Error updating settings:', error);
          res.status(500).json({ error: 'Failed to update settings' });
          return;
        }

        // Refresh blockchain listener's monitored users
        const listener = BlockchainListener.getInstance();
        await listener.refreshMonitoredUsers();

        res.json(data);
      } catch (error) {
        console.error('[API] Error in /user/settings:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
    });

    // Manually refresh monitored users
    app.post('/admin/refresh-users', async (req, res) => {
      try {
        const listener = BlockchainListener.getInstance();
        await listener.refreshMonitoredUsers();
        res.json({ success: true, status: listener.getStatus() });
      } catch (error) {
        res.status(500).json({ error: 'Failed to refresh users' });
      }
    });

    // Graceful shutdown
    process.on('SIGINT', () => {
      console.log('[Server] Shutting down...');
      const listener = BlockchainListener.getInstance();
      listener.stop();
      process.exit(0);
    });

    // Start the blockchain listener
    const listener = BlockchainListener.getInstance();
    await listener.start();

    // Start Express server
    app.listen(PORT, () => {
      console.log(`[Server] Running on port ${PORT}`);
      console.log(`[Server] Blockchain listener status:`, listener.getStatus());
    });
  } catch (error) {
    console.error('[Server] Failed to start:', error);
    process.exit(1);
  }
};

startServer();
