import { Router } from 'express';
import type { Response } from 'express';
import { PrismaClient } from '@prisma/client';
import {
  authenticateJWT,
  authorizeRoles,
  SUBSCRIPTION_PRIORITY,
  verifyGateQrToken,
  type AuthedRequest
} from '../middleware/auth.middleware.js';

const router = Router();
const prisma = new PrismaClient();

// Tra cứu hội viên quét cổng (SĐT, Fingerprint ID hoặc Dynamic QR TITAN-GATE)
router.post('/lookup', authenticateJWT, authorizeRoles('ADMIN', 'RECEPTIONIST'), async (req: AuthedRequest, res: Response) => {
  try {
    const rawPayload = typeof req.body?.payload === 'string' ? req.body.payload.trim() : '';

    if (!rawPayload) {
      res.status(400).json({ error: 'Vui lòng cung cấp số điện thoại, mã vân tay hoặc mã QR' });
      return;
    }

    let whereUser: any = {
      OR: [
        { phone: rawPayload },
        { memberProfile: { fingerprintId: rawPayload } }
      ]
    };

    if (rawPayload.startsWith('TITAN-GATE-V1:')) {
      const verified = verifyGateQrToken(rawPayload);
      if (!verified.valid) {
        res.status(400).json({
          error: verified.expired
            ? 'Mã QR đã hết hạn (60 giây), vui lòng làm mới mã trên App Hội viên'
            : 'Mã QR check-in cổng không hợp lệ'
        });
        return;
      }
      whereUser = { id: verified.uid };
    } else if (/^TITAN-GATE-\d+$/.test(rawPayload)) {
      const uid = Number(rawPayload.replace('TITAN-GATE-', ''));
      whereUser = { id: uid };
    }

    const now = new Date();
    const user = await prisma.user.findFirst({
      where: whereUser,
      include: {
        memberProfile: {
          include: {
            subscriptions: {
              where: {
                status: 'ACTIVE',
                endDate: { gte: now }
              },
              include: { plan: true }
            }
          }
        }
      }
    });

    if (!user || !user.memberProfile) {
      res.status(404).json({ error: 'Không tìm thấy hồ sơ hội viên trùng khớp' });
      return;
    }

    const activeSubs = [...(user.memberProfile.subscriptions || [])].sort((a, b) => {
      const pA = SUBSCRIPTION_PRIORITY[a.plan?.tag || ''] ?? 0;
      const pB = SUBSCRIPTION_PRIORITY[b.plan?.tag || ''] ?? 0;
      if (pB !== pA) return pB - pA;
      return new Date(b.endDate).getTime() - new Date(a.endDate).getTime();
    });

    let hasAccess = false;
    let mainPlan = 'Vãng Lai';
    let daysRemaining = 0;
    let expireString = '-';

    if (activeSubs.length > 0) {
      const currentPlan = activeSubs[0];
      if (currentPlan) {
        hasAccess = user.isActive;
        mainPlan = currentPlan.plan.name;
        const expireDateObj = new Date(currentPlan.endDate);
        expireString = expireDateObj.toLocaleDateString('vi-VN');
        daysRemaining = Math.max(0, Math.ceil((expireDateObj.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
      }
    }

    res.json({
      id: user.id,
      memberId: user.memberProfile.id,
      name: user.fullName,
      phone: user.phone,
      avatarUrl: user.avatarUrl,
      hasAccess,
      plan: mainPlan,
      expireDate: expireString,
      remainingDays: daysRemaining,
      remainingPtSessions: user.memberProfile.remainingPtSessions || 0
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Chốt ca và lưu lịch sử mở cổng (có chống quét trùng anti-passback trong 2 phút)
router.post('/record', authenticateJWT, authorizeRoles('ADMIN', 'RECEPTIONIST'), async (req: AuthedRequest, res: Response) => {
  try {
    const { memberId, method } = req.body;

    if (!memberId) {
      res.status(400).json({ error: 'Trường memberId là bắt buộc' });
      return;
    }

    const mId = Number(memberId);
    const checkMethod = method || 'MANUAL';

    if (checkMethod !== 'MANUAL') {
      const recentCheckIn = await prisma.checkIn.findFirst({
        where: {
          memberId: mId,
          checkInTime: { gte: new Date(Date.now() - 2 * 60 * 1000) }
        },
        orderBy: { checkInTime: 'desc' }
      });
      if (recentCheckIn) {
        res.status(429).json({ error: 'Hội viên vừa quét cổng cách đây dưới 2 phút (chống quét trùng)' });
        return;
      }
    }

    const checkInLog = await prisma.checkIn.create({
      data: {
        memberId: mId,
        method: checkMethod, // MANUAL, QR_CODE, FINGERPRINT, FACE_ID
      }
    });

    res.json({ message: 'Ghi nhận ra vào cổng thành công', data: checkInLog });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
