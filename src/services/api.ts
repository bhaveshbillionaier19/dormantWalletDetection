// API configuration for external backend
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

interface ApiResponse<T> {
  data?: T;
  error?: string;
}

interface AuthResponse {
  token: string;
  user: {
    id: number;
    wallet_address: string;
    dormancy_threshold_days: number;
    last_active_at: string;
    is_monitored: boolean;
  };
}

interface VerifyPayload {
  message: string;
  signature: string;
}

class ApiService {
  private getAuthHeader(): HeadersInit {
    const token = localStorage.getItem('auth_token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...this.getAuthHeader(),
          ...options.headers,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        return { error: data.error || 'Request failed' };
      }

      return { data };
    } catch (error) {
      console.error('API request failed:', error);
      return { error: 'Network error. Please try again.' };
    }
  }

  async verifySignature(payload: VerifyPayload): Promise<ApiResponse<AuthResponse>> {
    return this.request<AuthResponse>('/auth/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getProfile(): Promise<ApiResponse<AuthResponse['user']>> {
    return this.request<AuthResponse['user']>('/user/profile');
  }

  async getAlerts(): Promise<ApiResponse<any[]>> {
    return this.request<any[]>('/user/alerts');
  }

  async updateSettings(settings: Partial<AuthResponse['user']>): Promise<ApiResponse<AuthResponse['user']>> {
    return this.request<AuthResponse['user']>('/user/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  }
}

export const api = new ApiService();
export type { AuthResponse, VerifyPayload };
