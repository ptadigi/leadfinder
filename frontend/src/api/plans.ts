import { api } from './client';
import type { Plans } from '../types/plan';

export async function getPlans(): Promise<Plans> {
  return api.get<Plans>('/plans');
}
