export interface PlanConfig {
  name: string;
  price: number;
  daily_jobs: number;
  concurrent_jobs: number;
  max_leads: number;
  features: string[];
}

export type Plans = Record<string, PlanConfig>;
