# Dormant Guardian - Backend

This is the Node.js/Express backend for Dormant Guardian. It includes the BlockchainListener, AiAnalyzer, and NotificationService for complete wallet monitoring.

## Setup

1. Install dependencies:
```bash
npm install express ethers @supabase/supabase-js jsonwebtoken siwe cors dotenv @google/generative-ai nodemailer node-telegram-bot-api
npm install -D typescript @types/node @types/express @types/cors @types/nodemailer @types/jsonwebtoken ts-node
```

2. Create `.env` file:
```env
# Server
PORT=3001
JWT_SECRET=your-super-secret-jwt-key

# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Gemini AI
GEMINI_API_KEY=your-gemini-api-key

# Blockchain Provider (choose one)
BLOCKCHAIN_PROVIDER=alchemy
ALCHEMY_WS_URL=wss://eth-mainnet.g.alchemy.com/v2/YOUR_API_KEY
# or
# BLOCKCHAIN_PROVIDER=infura
# INFURA_WS_URL=wss://mainnet.infura.io/ws/v3/YOUR_PROJECT_ID

# Email Notifications (optional)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM=Dormant Guardian <alerts@dormantguardian.com>

# Telegram Notifications (optional)
TELEGRAM_BOT_TOKEN=your-telegram-bot-token
```

3. Run the server:
```bash
npx ts-node index.ts
```

## Services

### BlockchainListener

- Connects to Ethereum via WebSocket (Alchemy/Infura)
- Subscribes to new blocks and checks transactions
- Triggers AI analysis when dormant wallet activity detected
- Automatic reconnection with exponential backoff

### AiAnalyzer

- Uses Gemini Pro for intelligent risk analysis
- Structured JSON output: `{ risk_level, confidence, explanation, suggested_action }`
- Automatically saves alerts to Supabase
- Triggers notifications for HIGH risk alerts

### NotificationService

- Email notifications via SMTP/Nodemailer
- Telegram bot notifications
- Beautiful HTML email templates
- Only triggered for HIGH risk alerts

## API Endpoints

| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `/health` | GET | No | Health check with listener status |
| `/user/profile` | GET | Yes | Get user profile |
| `/user/alerts` | GET | Yes | Get alert history for user |
| `/user/settings` | PUT | Yes | Update monitoring settings |
| `/admin/refresh-users` | POST | No | Manually refresh monitored users |

## Database Schema Required

```sql
-- Users table
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_address TEXT UNIQUE NOT NULL,
  email TEXT,
  telegram_chat_id TEXT,
  is_monitored BOOLEAN DEFAULT true,
  dormancy_threshold_days INTEGER DEFAULT 90,
  last_active_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Alerts table
CREATE TABLE alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_address TEXT NOT NULL,
  tx_hash TEXT NOT NULL,
  risk_level TEXT NOT NULL,
  risk_score DECIMAL(3,2),
  explanation TEXT,
  suggested_action TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for faster alert queries
CREATE INDEX idx_alerts_wallet ON alerts(wallet_address);
CREATE INDEX idx_alerts_created ON alerts(created_at DESC);
```

## Deployment

- Use PM2 or Docker for production
- Set environment variables in your deployment platform
- Ensure WebSocket connections are allowed
