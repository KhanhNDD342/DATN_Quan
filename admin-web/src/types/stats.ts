export interface DashboardStats {
  overview: {
    todayRevenue: number;
    todayCheckIns: number;
    activeMemberships: number;
    totalMembers: number;
  };
  chartData: { name: string; total: number; membership?: number; retail?: number }[];
  revenueBreakdown?: {
    membershipRevenue: number;
    retailRevenue: number;
    totalRevenue: number;
  };
  retentionRate?: number;
  checkInHeatmap?: { hour: string; count: number }[];
  statusCount: {
    active: number;
    expiring: number;
    frozen: number;
    expired: number;
  };
}
