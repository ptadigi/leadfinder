import type { UserProfile } from '../types/user';
import { supabase } from '../config/supabase';

export async function getProfile(userId: string): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();
  if (error || !data) return null;
  return data as UserProfile;
}

export async function updateProfile(userId: string, updates: { name?: string }): Promise<void> {
  await supabase.from('profiles').update(updates).eq('id', userId);
}
