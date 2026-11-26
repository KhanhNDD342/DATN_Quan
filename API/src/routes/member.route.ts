import { Router } from 'express';
import type { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import {
  authenticateJWT,
  createGateQrToken,
  SUBSCRIPTION_PRIORITY,
  type AuthedRequest
} from '../middleware/auth.middleware.js';

const router = Router();
const prisma = new PrismaClient();

// GET /member/dashboard
router.get('/dashboard', authenticateJWT, async (req: AuthedRequest, res: Response) => {
  try {
    const member = req.user?.memberProfile;
    if (!member) return res.status(401).json({ error: 'Unauthorized Member' });

    const now = new Date();
    const subscriptions = await prisma.memberSubscription.findMany({
      where: {
        memberId: member.id,
        status: 'ACTIVE',
        endDate: { gte: now }
      },
      include: { plan: true }
    });

    // Ưu tiên: DIAMOND > VIP > PROMO_VIP = GOLD > STANDARD > ADDON
    subscriptions.sort((a: any, b: any) => {
      const priorityA = SUBSCRIPTION_PRIORITY[a.plan?.tag || ''] ?? 0;
      const priorityB = SUBSCRIPTION_PRIORITY[b.plan?.tag || ''] ?? 0;
      if (priorityB !== priorityA) return priorityB - priorityA;
      return new Date(b.endDate).getTime() - new Date(a.endDate).getTime();
    });

    const [allSubscriptions, usedPtSessions] = await Promise.all([
      prisma.memberSubscription.findMany({
        where: { memberId: member.id },
        select: { grantedPtSessions: true }
      }),
      prisma.booking.count({
        where: {
          memberId: member.id,
          trainerId: { not: null },
          status: 'COMPLETED'
        }
      })
    ]);

    const totalPurchasedPtSessions = allSubscriptions.reduce(
      (sum, s) => sum + (s.grantedPtSessions || 0),
      0
    );

    const activeSub = subscriptions.length > 0 ? subscriptions[0] : null;

    res.json({
      activeSubscription: activeSub,
      remainingPtSessions: member.remainingPtSessions ?? 0,
      totalPurchasedPtSessions,
      usedPtSessions
    });
  } catch (e) {
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /member/gate-qr (Dynamic QR 60s cho E-card check-in cổng)
router.get('/gate-qr', authenticateJWT, async (req: AuthedRequest, res: Response) => {
  try {
    const member = req.user?.memberProfile;
    if (!member) return res.status(401).json({ error: 'Unauthorized Member' });
    const ttlSeconds = 60;
    const qrToken = createGateQrToken(req.user.id, member.id, ttlSeconds);
    res.json({ qrToken, expiresIn: ttlSeconds });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /member/schedule
router.get('/schedule', authenticateJWT, async (req: AuthedRequest, res: Response) => {
  try {
    const memberId = req.user?.memberProfile?.id;
    if (!memberId) return res.status(401).json({ error: 'Unauthorized' });

    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const total = await prisma.booking.count({ where: { memberId } });

    const bookings = await prisma.booking.findMany({
      where: { memberId },
      skip,
      take: limit,
      include: {
        trainer: {
          include: {
            user: { select: { id: true, fullName: true, avatarUrl: true } }
          }
        },
        groupClass: true
      },
      orderBy: { startTime: 'asc' }
    });

    res.json({ data: bookings, page, limit, total });
  } catch (e) {
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /member/inbody
router.get('/inbody', authenticateJWT, async (req: AuthedRequest, res: Response) => {
  try {
    const memberId = req.user?.memberProfile?.id;
    if (!memberId) return res.status(401).json({ error: 'Unauthorized' });

    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const total = await prisma.bodyMetric.count({ where: { memberId } });

    const metrics = await prisma.bodyMetric.findMany({
      where: { memberId },
      skip,
      take: limit,
      include: {
        trainer: {
          include: {
            user: { select: { id: true, fullName: true, avatarUrl: true } }
          }
        }
      },
      orderBy: { recordedAt: 'asc' }
    });

    res.json({ data: metrics, page, limit, total });
  } catch (e) {
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /member/trainers (Danh sách PT - dùng chung cho Public Landing & Mobile App)
router.get('/trainers', async (_req: Request, res: Response) => {
  try {
    const trainers = await prisma.trainerProfile.findMany({
      where: { user: { isActive: true } },
      include: {
        user: { select: { id: true, fullName: true, avatarUrl: true } }
      }
    });
    res.json(trainers);
  } catch (e) {
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /member/trainer-availability/:id
router.get('/trainer-availability/:id', async (req: Request, res: Response) => {
  try {
    const trainerId = Number(req.params.id);
    const availability = await prisma.trainerAvailability.findMany({
      where: { trainerId },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }]
    });
    res.json(availability);
  } catch (e) {
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
