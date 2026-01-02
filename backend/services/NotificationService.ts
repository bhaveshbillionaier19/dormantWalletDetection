// NotificationService - Email and Telegram notifications for alerts
// This file is for your external Node.js backend
//
// Dependencies needed:
// npm install nodemailer @types/nodemailer node-telegram-bot-api @types/node-telegram-bot-api
//
// Environment variables:
// - SMTP_HOST
// - SMTP_PORT
// - SMTP_USER
// - SMTP_PASS
// - SMTP_FROM
// - TELEGRAM_BOT_TOKEN (optional)

import nodemailer from 'nodemailer';
import TelegramBot from 'node-telegram-bot-api';

interface NotificationPayload {
  userId: string;
  userEmail?: string;
  telegramChatId?: string;
  alert: {
    txHash: string;
    riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
    explanation: string;
    suggestedAction: string;
    walletAddress: string;
  };
}

class NotificationService {
  private emailTransporter: nodemailer.Transporter | null = null;
  private telegramBot: TelegramBot | null = null;

  constructor() {
    this.initEmail();
    this.initTelegram();
  }

  private initEmail() {
    const host = process.env.SMTP_HOST;
    const port = parseInt(process.env.SMTP_PORT || '587');
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (host && user && pass) {
      this.emailTransporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
      console.log('[NotificationService] Email transport configured');
    } else {
      console.log('[NotificationService] Email not configured - missing SMTP env vars');
    }
  }

  private initTelegram() {
    const token = process.env.TELEGRAM_BOT_TOKEN;

    if (token) {
      this.telegramBot = new TelegramBot(token);
      console.log('[NotificationService] Telegram bot configured');
    } else {
      console.log('[NotificationService] Telegram not configured - missing TELEGRAM_BOT_TOKEN');
    }
  }

  /**
   * Send notification for HIGH risk alerts
   */
  async sendHighRiskAlert(payload: NotificationPayload): Promise<void> {
    if (payload.alert.riskLevel !== 'HIGH') {
      console.log('[NotificationService] Skipping notification - not HIGH risk');
      return;
    }

    const promises: Promise<void>[] = [];

    // Send email if configured and user has email
    if (this.emailTransporter && payload.userEmail) {
      promises.push(this.sendEmail(payload));
    }

    // Send Telegram if configured and user has chat ID
    if (this.telegramBot && payload.telegramChatId) {
      promises.push(this.sendTelegram(payload));
    }

    await Promise.allSettled(promises);
  }

  private async sendEmail(payload: NotificationPayload): Promise<void> {
    if (!this.emailTransporter || !payload.userEmail) return;

    const { alert } = payload;
    const etherscanUrl = `https://etherscan.io/tx/${alert.txHash}`;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0a0d14; color: #f1f5f9; margin: 0; padding: 20px; }
          .container { max-width: 600px; margin: 0 auto; background: #111827; border-radius: 12px; padding: 24px; border: 1px solid #1f2937; }
          .header { display: flex; align-items: center; gap: 12px; margin-bottom: 24px; }
          .logo { width: 40px; height: 40px; background: linear-gradient(135deg, #10b981, #06b6d4); border-radius: 8px; display: flex; align-items: center; justify-content: center; }
          .title { font-size: 24px; font-weight: bold; color: #f1f5f9; margin: 0; }
          .alert-badge { display: inline-block; background: #7f1d1d; color: #fecaca; padding: 4px 12px; border-radius: 9999px; font-size: 12px; font-weight: 600; text-transform: uppercase; }
          .section { background: #1f2937; border-radius: 8px; padding: 16px; margin: 16px 0; }
          .label { font-size: 12px; color: #9ca3af; text-transform: uppercase; margin-bottom: 4px; }
          .value { font-size: 14px; color: #f1f5f9; word-break: break-all; }
          .explanation { font-size: 16px; line-height: 1.6; color: #e5e7eb; }
          .action-box { background: #064e3b; border: 1px solid #10b981; border-radius: 8px; padding: 16px; margin-top: 16px; }
          .action-title { font-size: 12px; color: #34d399; font-weight: 600; margin-bottom: 4px; }
          .action-text { font-size: 14px; color: #d1fae5; }
          .button { display: inline-block; background: linear-gradient(135deg, #10b981, #06b6d4); color: #000; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600; margin-top: 24px; }
          .footer { text-align: center; margin-top: 32px; font-size: 12px; color: #6b7280; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="logo">🛡️</div>
            <h1 class="title">Dormant Guardian</h1>
          </div>
          
          <span class="alert-badge">🚨 High Risk Alert</span>
          
          <p class="explanation" style="margin-top: 20px;">${alert.explanation}</p>
          
          <div class="section">
            <div class="label">Transaction Hash</div>
            <div class="value">${alert.txHash}</div>
          </div>
          
          <div class="section">
            <div class="label">Wallet Address</div>
            <div class="value">${alert.walletAddress}</div>
          </div>
          
          <div class="action-box">
            <div class="action-title">Suggested Action</div>
            <div class="action-text">${alert.suggestedAction}</div>
          </div>
          
          <a href="${etherscanUrl}" class="button">View Transaction on Etherscan</a>
          
          <div class="footer">
            This alert was generated by Dormant Guardian's AI security system.<br>
            If you believe this is not your transaction, take immediate action to secure your wallet.
          </div>
        </div>
      </body>
      </html>
    `;

    try {
      await this.emailTransporter.sendMail({
        from: process.env.SMTP_FROM || 'Dormant Guardian <alerts@dormantguardian.com>',
        to: payload.userEmail,
        subject: '🚨 HIGH RISK: Suspicious activity detected on your wallet',
        html: htmlContent,
      });
      console.log(`[NotificationService] Email sent to ${payload.userEmail}`);
    } catch (error) {
      console.error('[NotificationService] Email send failed:', error);
      throw error;
    }
  }

  private async sendTelegram(payload: NotificationPayload): Promise<void> {
    if (!this.telegramBot || !payload.telegramChatId) return;

    const { alert } = payload;
    const etherscanUrl = `https://etherscan.io/tx/${alert.txHash}`;

    const message = `
🚨 *HIGH RISK ALERT* 🚨

🛡️ *Dormant Guardian* has detected suspicious activity on your wallet.

*Wallet:* \`${alert.walletAddress.slice(0, 10)}...${alert.walletAddress.slice(-8)}\`

*Analysis:*
${alert.explanation}

*Suggested Action:*
${alert.suggestedAction}

[View Transaction on Etherscan](${etherscanUrl})

⚠️ _If this wasn't you, secure your wallet immediately!_
    `;

    try {
      await this.telegramBot.sendMessage(payload.telegramChatId, message, {
        parse_mode: 'Markdown',
        disable_web_page_preview: false,
      });
      console.log(`[NotificationService] Telegram sent to ${payload.telegramChatId}`);
    } catch (error) {
      console.error('[NotificationService] Telegram send failed:', error);
      throw error;
    }
  }
}

// Export singleton
let notificationInstance: NotificationService | null = null;

export const getNotificationService = (): NotificationService => {
  if (!notificationInstance) {
    notificationInstance = new NotificationService();
  }
  return notificationInstance;
};

export { NotificationService, NotificationPayload };
