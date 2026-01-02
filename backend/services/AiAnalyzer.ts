// AiAnalyzer - Gemini-powered transaction analysis service
// This file is for your external Node.js backend
//
// Dependencies needed:
// npm install @google/generative-ai

import { GoogleGenerativeAI, SchemaType } from '@google/generative-ai';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { getNotificationService } from './NotificationService';

interface TransactionData {
  txHash: string;
  fromAddress: string;
  toAddress: string;
  value: string; // In ETH
  gasUsed?: string;
  blockNumber?: number;
}

interface UserContext {
  userId: string;
  walletAddress: string;
  dormancyDays: number;
  thresholdDays: number;
  lastActiveAt: string;
}

interface AnalysisResult {
  risk_level: 'LOW' | 'MEDIUM' | 'HIGH';
  confidence: number;
  explanation: string;
  suggested_action: string;
}

interface AlertRecord {
  id?: string;
  user_id: string;
  tx_hash: string;
  risk_level: string;
  confidence: number;
  explanation: string;
  suggested_action: string;
  created_at: string;
}

class AiAnalyzer {
  private genAI: GoogleGenerativeAI;
  private supabase: SupabaseClient;
  private model: any;

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is not set');
    }

    this.genAI = new GoogleGenerativeAI(apiKey);
    
    // Use Gemini Pro for analysis
    this.model = this.genAI.getGenerativeModel({
      model: 'gemini-pro',
      // Define the function for structured output
      tools: [{
        functionDeclarations: [{
          name: 'submit_risk_analysis',
          description: 'Submit the risk analysis result for a dormant wallet transaction',
          parameters: {
            type: SchemaType.OBJECT,
            properties: {
              risk_level: {
                type: SchemaType.STRING,
                enum: ['LOW', 'MEDIUM', 'HIGH'],
                description: 'The assessed risk level of the transaction'
              },
              confidence: {
                type: SchemaType.NUMBER,
                description: 'Confidence score between 0 and 1'
              },
              explanation: {
                type: SchemaType.STRING,
                description: 'Detailed explanation of the risk assessment'
              },
              suggested_action: {
                type: SchemaType.STRING,
                description: 'Recommended action for the user'
              }
            },
            required: ['risk_level', 'confidence', 'explanation', 'suggested_action']
          }
        }]
      }],
      toolConfig: {
        functionCallingConfig: {
          mode: 'ANY' as any,
          allowedFunctionNames: ['submit_risk_analysis']
        }
      }
    });

    // Initialize Supabase
    const supabaseUrl = process.env.SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    
    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Missing Supabase environment variables');
    }
    
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  /**
   * Analyze a dormant wallet's transaction using Gemini AI
   */
  async analyzeDormantActivity(
    txData: TransactionData,
    userContext: UserContext
  ): Promise<AnalysisResult> {
    console.log('[AiAnalyzer] Analyzing transaction:', txData.txHash);
    console.log('[AiAnalyzer] User context:', userContext);

    const systemPrompt = `You are a Web3 security expert specializing in detecting suspicious blockchain activity. 
A wallet that has been dormant for ${userContext.dormancyDays} days just sent ${txData.value} ETH to ${txData.toAddress}. 

Analyze the risk of this transaction considering:
1. The dormancy period vs the user's configured threshold (${userContext.thresholdDays} days)
2. The transaction amount and destination
3. Common patterns of wallet compromise (private key theft, phishing, etc.)
4. Whether this could be legitimate activity from the owner

Provide your analysis by calling the submit_risk_analysis function with your assessment.`;

    const userPrompt = `Transaction Details:
- TX Hash: ${txData.txHash}
- From: ${txData.fromAddress}
- To: ${txData.toAddress}
- Value: ${txData.value} ETH
- Block: ${txData.blockNumber || 'pending'}

User Context:
- Days Dormant: ${userContext.dormancyDays}
- Dormancy Threshold: ${userContext.thresholdDays} days
- Last Active: ${userContext.lastActiveAt}

Analyze this transaction and provide your risk assessment.`;

    try {
      const result = await this.model.generateContent([
        { role: 'user', parts: [{ text: systemPrompt + '\n\n' + userPrompt }] }
      ]);

      const response = result.response;
      const functionCall = response.candidates?.[0]?.content?.parts?.[0]?.functionCall;

      if (!functionCall || functionCall.name !== 'submit_risk_analysis') {
        console.error('[AiAnalyzer] Unexpected response format:', response);
        throw new Error('AI did not return structured analysis');
      }

      const analysis: AnalysisResult = {
        risk_level: functionCall.args.risk_level,
        confidence: Math.max(0, Math.min(1, functionCall.args.confidence)),
        explanation: functionCall.args.explanation,
        suggested_action: functionCall.args.suggested_action
      };

      console.log('[AiAnalyzer] Analysis result:', analysis);

      // Save to Supabase
      await this.saveAlert(txData, userContext, analysis);

      // Send notification for HIGH risk alerts
      if (analysis.risk_level === 'HIGH') {
        await this.sendNotification(txData, userContext, analysis);
      }

      return analysis;
    } catch (error) {
      console.error('[AiAnalyzer] Error analyzing transaction:', error);
      
      // Return a fallback analysis on error
      const fallbackAnalysis: AnalysisResult = {
        risk_level: 'HIGH',
        confidence: 0.5,
        explanation: `Analysis failed but flagged as high risk due to ${userContext.dormancyDays} days of dormancy exceeding threshold of ${userContext.thresholdDays} days. Manual review recommended.`,
        suggested_action: 'Review transaction immediately and verify wallet security.'
      };

      await this.saveAlert(txData, userContext, fallbackAnalysis);
      
      return fallbackAnalysis;
    }
  }

  /**
   * Save the analysis result to the Supabase Alerts table
   */
  private async saveAlert(
    txData: TransactionData,
    userContext: UserContext,
    analysis: AnalysisResult
  ): Promise<void> {
    const alertRecord: AlertRecord = {
      user_id: userContext.userId,
      tx_hash: txData.txHash,
      risk_level: analysis.risk_level,
      confidence: analysis.confidence,
      explanation: analysis.explanation,
      suggested_action: analysis.suggested_action,
      created_at: new Date().toISOString()
    };

    console.log('[AiAnalyzer] Saving alert to Supabase:', alertRecord);

    const { error } = await this.supabase
      .from('alerts')
      .insert(alertRecord);

    if (error) {
      console.error('[AiAnalyzer] Error saving alert:', error);
      throw error;
    }

    console.log('[AiAnalyzer] Alert saved successfully');
  }

  /**
   * Send notification for HIGH risk alerts
   */
  private async sendNotification(
    txData: TransactionData,
    userContext: UserContext,
    analysis: AnalysisResult
  ): Promise<void> {
    try {
      // Get user's email/telegram from database if available
      const { data: user } = await this.supabase
        .from('users')
        .select('email, telegram_chat_id')
        .eq('id', userContext.userId)
        .single();

      if (!user) {
        console.log('[AiAnalyzer] No user found for notification');
        return;
      }

      const notificationService = getNotificationService();
      await notificationService.sendHighRiskAlert({
        userId: userContext.userId,
        userEmail: user.email,
        telegramChatId: user.telegram_chat_id,
        alert: {
          txHash: txData.txHash,
          riskLevel: analysis.risk_level,
          explanation: analysis.explanation,
          suggestedAction: analysis.suggested_action,
          walletAddress: userContext.walletAddress,
        },
      });

      console.log('[AiAnalyzer] Notification sent successfully');
    } catch (error) {
      console.error('[AiAnalyzer] Error sending notification:', error);
      // Don't throw - notification failure shouldn't break the flow
    }
  }
}

// Export singleton instance
let analyzerInstance: AiAnalyzer | null = null;

export const getAiAnalyzer = (): AiAnalyzer => {
  if (!analyzerInstance) {
    analyzerInstance = new AiAnalyzer();
  }
  return analyzerInstance;
};

export { AiAnalyzer, TransactionData, UserContext, AnalysisResult };
