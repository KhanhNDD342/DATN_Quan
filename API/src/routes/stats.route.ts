import { Router } from 'express';
import type { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();

router.get('/', async (req: Request, res: Response) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const fromParam = req.query.from ? new Date(String(req.query.from)) : null;
    const toParam = req.query.to ? new Date(String(req.query.to)) : null;
    const rangeStart = fromParam && !isNaN(fromParam.getTime())
      ? fromParam
      : new Date(new Date().setDate(today.getDate() - 6));
    rangeStart.setHours(0, 0, 0, 0);
    const rangeEnd = toParam && !isNaN(toParam.getTime())
      ? new Date(toParam.setHours(23, 59, 59, 999))
      : new Date();

    // 1. Doanh thu hôm nay
    const todayInvoices = await prisma.invoice.findMany({
      where: { createdAt: { gte: today } }
    });
    const todayRevenue = todayInvoices.reduce((sum, inv) => sum + inv.totalAmount, 0);

    // 2. Khách check-in hôm nay
    const todayCheckIns = await prisma.checkIn.count({
      where: { checkInTime: { gte: today } }
    });

    // 3. Số thẻ đang Active còn hạn
    const now = new Date();
    const activeMemberships = await prisma.memberSubscription.count({
      where: { status: 'ACTIVE', endDate: { gte: now } }
    });

    // 4. Tổng hội viên trên hệ thống
    const totalMembers = await prisma.user.count({
      where: { role: 'MEMBER' }
    });

    // 5. Thống kê theo khoảng ngày (mặc định 7 ngày) + tách doanh thu Gói tập vs Bán lẻ
    const rawInvoices = await prisma.invoice.findMany({
      where: { createdAt: { gte: rangeStart, lte: rangeEnd } },
      include: { items: true }
    });

    const weekStats: Record<string, { name: string; total: number; membership: number; retail: number }> = {};
    const diffDays = Math.min(31, Math.max(0, Math.round((rangeEnd.getTime() - rangeStart.getTime()) / 86400000)));
    for (let i = 0; i <= diffDays; i++) {
      const d = new Date(rangeStart);
      d.setDate(d.getDate() + i);
      const dayName = new Intl.DateTimeFormat('vi-VN', { weekday: 'short' }).format(d).toUpperCase();
      const dayKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      weekStats[dayKey] = { name: `${dayName} ${d.getDate()}/${d.getMonth() + 1}`, total: 0, membership: 0, retail: 0 };
    }

    let membershipRevenue = 0;
    let retailRevenue = 0;
    rawInvoices.forEach((inv) => {
      const d = inv.createdAt;
      const dayKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      let invMembership = 0;
      let invRetail = 0;
      for (const item of inv.items) {
        if (item.planId) invMembership += item.subTotal;
        else if (item.productId) invRetail += item.subTotal;
      }
      membershipRevenue += invMembership;
      retailRevenue += invRetail;
      if (weekStats[dayKey]) {
        weekStats[dayKey].total += inv.totalAmount;
        weekStats[dayKey].membership += invMembership;
        weekStats[dayKey].retail += invRetail;
      }
    });

    const chartData = Object.values(weekStats);

    // 6. Số lượng từng nhóm gói tập
    const expiringSubscriptions = await prisma.memberSubscription.count({
      where: {
        status: 'ACTIVE',
        endDate: {
          lte: new Date(new Date().setDate(new Date().getDate() + 7)),
          gte: now
        }
      }
    });
    const frozenSubscriptions = await prisma.memberSubscription.count({
      where: { status: 'FROZEN' }
    });
    const expiredSubscriptions = await prisma.memberSubscription.count({
      where: {
        OR: [
          { status: 'EXPIRED' },
          { status: 'ACTIVE', endDate: { lt: now } }
        ]
      }
    });

    // 7. Tỷ lệ giữ chân (Retention Rate) từ MemberSubscription hiện có
    const subsByMember = await prisma.memberSubscription.groupBy({
      by: ['memberId'],
      _count: { id: true }
    });
    const membersWithSubs = subsByMember.length;
    const retainedMembers = subsByMember.filter((m) => m._count.id > 1).length;
    const retentionRate = membersWithSubs > 0 ? Math.round((retainedMembers / membersWithSubs) * 1000) / 10 : 0;

    // 8. Mật độ giờ cao điểm (Check-in Heatmap 30 ngày gần nhất)
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);
    const checkInLogs = await prisma.checkIn.findMany({
      where: { checkInTime: { gte: thirtyDaysAgo } },
      select: { checkInTime: true }
    });
    const hourCounts: Record<number, number> = {};
    for (let h = 4; h <= 22; h++) hourCounts[h] = 0;
    for (const log of checkInLogs) {
      const h = log.checkInTime.getHours();
      if (hourCounts[h] !== undefined) {
        hourCounts[h]++;
      }
    }
    const checkInHeatmap = Object.entries(hourCounts).map(([hour, count]) => ({
      hour: `${String(hour).padStart(2, '0')}:00`,
      count
    }));

    res.json({
      overview: {
        todayRevenue,
        todayCheckIns,
        activeMemberships,
        totalMembers,
      },
      chartData,
      revenueBreakdown: {
        membershipRevenue,
        retailRevenue,
        totalRevenue: membershipRevenue + retailRevenue
      },
      retentionRate,
      checkInHeatmap,
      statusCount: {
        active: activeMemberships,
        expiring: expiringSubscriptions,
        frozen: frozenSubscriptions,
        expired: expiredSubscriptions,
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
