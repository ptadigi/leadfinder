export interface AnalyticsOverview {
  totalLeads: number;
  contactableLeads: number;
  withPhone: number;
  withEmail: number;
  avgRating: number;
  totalJobs: number;
  completedJobs: number;
  failedJobs: number;
  runningJobs: number;
  completionRate: number;
  failureRate: number;
  contactRate: number;
  avgJobDurationMinutes: number;
  queueBacklog: number;
  staleJobs: number;
  leadsPerCompletedJob: number;
}

export interface TrendBucket {
  date: string;
  leads: number;
  contactableLeads: number;
  jobs: number;
  completedJobs: number;
  failedJobs: number;
}

export interface PerformanceRow {
  keyword?: string;
  location?: string;
  total: number;
  contactable: number;
  withPhone: number;
  withEmail: number;
  hot: number;
  contactRate: number;
  phoneRate: number;
  emailRate: number;
  avgRating: number;
}

export interface AnalyticsDelta {
  current: number;
  previous: number;
  change: number;
  changePercent: number;
}

export interface AnalyticsPayload {
  range: '7d' | '30d' | '90d';
  overview: AnalyticsOverview;
  trend: TrendBucket[];
  qualityBreakdown: Record<string, number>;
  phoneTypeBreakdown: Record<string, number>;
  phoneStatusBreakdown: Record<string, number>;
  emailStatusBreakdown: Record<string, number>;
  jobsByStatus: Record<string, number>;
  keywordPerformance: PerformanceRow[];
  locationPerformance: PerformanceRow[];
  comparison: {
    totalLeads: AnalyticsDelta;
    contactableLeads: AnalyticsDelta;
    totalJobs: AnalyticsDelta;
    contactRate: AnalyticsDelta;
    completionRate: AnalyticsDelta;
    failureRate: AnalyticsDelta;
  };
  health: {
    score: number;
    label: string;
    reasons: string[];
  };
  insights: string[];
}

export interface AdminAnalyticsPayload extends AnalyticsPayload {
  userOverview: {
    totalUsers: number;
    activeUsers: number;
    activationRate: number;
    tierBreakdown: Record<string, number>;
    apiKeys: number;
    activeApiKeys: number;
    apiRequestsToday: number;
  };
  topUsers: Array<{
    userId: string;
    email: string;
    tier: string;
    leads: number;
    jobs: number;
    completedJobs: number;
    failedJobs: number;
  }>;
}
