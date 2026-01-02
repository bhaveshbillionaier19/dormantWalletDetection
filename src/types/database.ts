export interface User {
  id: number;
  wallet_address: string;
  dormancy_threshold_days: number;
  last_active_at: string;
  is_monitored: boolean;
}

export interface Alert {
  id: number;
  wallet_address: string;
  tx_hash: string;
  risk_level: 'LOW' | 'MEDIUM' | 'HIGH' | null;
  risk_score: number | null;
  explanation: string | null;
  suggested_action: string | null;
  created_at: string;
}

export interface Database {
  public: {
    Tables: {
      users: {
        Row: User;
        Insert: Omit<User, 'id'> & { id?: number };
        Update: Partial<User>;
      };
      alerts: {
        Row: Alert;
        Insert: Omit<Alert, 'id'> & { id?: number };
        Update: Partial<Alert>;
      };
    };
  };
}
