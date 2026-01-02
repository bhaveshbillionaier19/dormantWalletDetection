# Deployment Guide for Dormant Guardian

This guide covers deploying the frontend to Netlify and the backend to Render.

---

## Prerequisites

1. **GitHub Repository**: Push your code to GitHub
2. **Supabase Project**: Create at [supabase.com](https://supabase.com)
3. **Alchemy Account**: Create at [alchemy.com](https://alchemy.com)
4. **Gemini API Key**: Get from [Google AI Studio](https://aistudio.google.com/app/apikey)

---

## Part 1: Deploy Backend to Render

### Step 1: Create Render Account

1. Go to [render.com](https://render.com) and sign up
2. Connect your GitHub account

### Step 2: Create Web Service

1. Click **"New +"** → **"Web Service"**
2. Select your repository
3. Configure:
   - **Name**: `dormant-guardian-backend`
   - **Region**: Choose closest to your users
   - **Branch**: `main`
   - **Root Directory**: `backend`
   - **Runtime**: `Docker`
   - **Instance Type**: Start with Free tier

### Step 3: Add Environment Variables

In Render dashboard, go to **Environment** and add:

```
PORT=3001
NODE_ENV=production
JWT_SECRET=[generate a secure 32+ char string]
SUPABASE_URL=https://[your-project].supabase.co
SUPABASE_SERVICE_ROLE_KEY=[your-service-role-key]
GEMINI_API_KEY=[your-gemini-key]
BLOCKCHAIN_PROVIDER=alchemy
ALCHEMY_WS_URL=wss://eth-mainnet.g.alchemy.com/v2/[your-key]
CORS_ORIGINS=https://[your-app].netlify.app
```

### Step 4: Get Supabase Connection String

1. Go to [Supabase Dashboard](https://supabase.com/dashboard)
2. Select your project
3. Navigate to **Project Settings** → **Database**
4. Under **Connection String**, select **URI**
5. Copy the connection string
6. Replace `[YOUR-PASSWORD]` with your database password
7. Paste into Render as `DATABASE_URL` (if using Prisma)

### Step 5: Deploy

1. Click **"Create Web Service"**
2. Wait for build to complete (5-10 minutes)
3. Note your Render URL: `https://dormant-guardian-backend.onrender.com`

---

## Part 2: Deploy Frontend to Netlify

### Step 1: Create Netlify Account

1. Go to [netlify.com](https://netlify.com) and sign up
2. Connect your GitHub account

### Step 2: Import Project

1. Click **"Add new site"** → **"Import an existing project"**
2. Select GitHub and choose your repository
3. Configure:
   - **Branch**: `main`
   - **Base directory**: (leave empty)
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`

### Step 3: Add Environment Variables

Before deploying, go to **Site Settings** → **Environment Variables** and add:

```
VITE_API_URL=https://dormant-guardian-backend.onrender.com
```

### Step 4: Deploy

1. Click **"Deploy site"**
2. Wait for build (2-3 minutes)
3. Your site is live at `https://[random-name].netlify.app`

### Step 5: Custom Domain (Optional)

1. Go to **Domain Settings**
2. Add your custom domain
3. Follow DNS configuration instructions

---

## Part 3: Configure Supabase

### Create Database Tables

Run this SQL in Supabase SQL Editor:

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

-- Indexes
CREATE INDEX idx_alerts_wallet ON alerts(wallet_address);
CREATE INDEX idx_alerts_created ON alerts(created_at DESC);
CREATE INDEX idx_users_wallet ON users(wallet_address);

-- Enable RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;

-- RLS Policies (for service role key, full access)
CREATE POLICY "Service role full access users" ON users
  FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role full access alerts" ON alerts
  FOR ALL USING (auth.role() = 'service_role');
```

---

## Part 4: Update CORS in Backend

After deploying to Netlify, update the CORS configuration in Render:

1. Go to Render dashboard
2. Update `CORS_ORIGINS` environment variable:
   ```
   CORS_ORIGINS=https://your-actual-netlify-url.netlify.app
   ```
3. The service will auto-redeploy

---

## Verification Checklist

- [ ] Backend health check: `https://your-backend.onrender.com/health`
- [ ] Frontend loads correctly
- [ ] Wallet connection works
- [ ] SIWE sign-in works
- [ ] Dashboard loads user data
- [ ] Settings can be updated
- [ ] Alerts display correctly

---

## Troubleshooting

### Backend Not Starting
- Check Render logs for errors
- Verify all environment variables are set
- Ensure `SUPABASE_SERVICE_ROLE_KEY` is correct (not the anon key)

### CORS Errors
- Verify `CORS_ORIGINS` includes your exact Netlify URL
- Include both `https://` and no trailing slash

### WebSocket Connection Issues
- Render free tier may sleep after inactivity
- Upgrade to paid tier for always-on WebSocket connections
- Check Alchemy/Infura API key is valid

### Database Connection Errors
- Verify Supabase URL and service role key
- Check if tables exist in Supabase
- Ensure RLS policies allow service role access

---

## Production Recommendations

1. **Upgrade Render**: Free tier sleeps after 15 min inactivity
2. **Enable Monitoring**: Use Render's logging and metrics
3. **Set Up Alerts**: Configure Render notifications for failures
4. **Rate Limiting**: Add express-rate-limit for API protection
5. **Backup Database**: Enable Supabase point-in-time recovery
