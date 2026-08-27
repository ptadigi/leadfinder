export interface UserProfile {
  id: string;
  name: string | null;
  email: string;
  tier: 'free' | 'pro' | 'business' | 'admin';
  avatar_url: string | null;
  created_at: string;
}

export interface ApiKey {
  id: number;
  name: string;
  key_prefix: string;
  tier: string;
  last_used_at: string | null;
  created_at: string;
}
