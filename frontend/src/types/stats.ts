export interface DashboardStats {
  total: number;
  withPhone: number;
  withEmail: number;
  avgRating: number;
  keywords: string[];
  byKeyword: { keyword: string; total: number; withPhone: number; withEmail: number }[];
  todayJobs?: number;
  runningJobs?: number;
}
