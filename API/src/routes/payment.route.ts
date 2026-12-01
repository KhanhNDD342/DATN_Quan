import { Router } from 'express';
import type { Request, Response } from 'express';
import { momoService } from '../services/momo.service.js';
import { PrismaClient } from '@prisma/client';

import jwt from 'jsonwebtoken';

const router = Router();
const prisma = new PrismaClient();
const JWT_SECRET = 'TITANGYM_SECRET_KEY';

// Helper để lấy Member ID từ Token
const getMemberId = async (req: Request) => {
  const token = req.cookies?.jwt || (req.headers.authorization ? req.headers.authorization.split(' ')[1] : null);
  if (!token) return null;
  try {
    const decoded: any = jwt.verify(token, JWT_SECRET);
    const member = await prisma.memberProfile.findUnique({ where: { userId: decoded.id } });
    return member?.id || null;
  } catch (e) { return null; }
};

router.post('/momo', async (req: Request, res: Response) => {
  try {
    let { amount, planId, memberId, redirectUrl } = req.body;
    console.log('Payment Request:', { amount, planId, memberId, redirectUrl });

    if (!memberId) {
      memberId = await getMemberId(req);
      console.log('Resolved MemberId:', memberId);
    }

    if (!amount || !planId || !memberId) {
      console.log('Missing Info:', { amount, planId, memberId });
      res.status(400).json({ error: 'Thiếu thông tin thanh toán' });
      return;
    }

    const orderId = `TITAN_${Date.now()}`;
    const requestId = orderId;
    const orderInfo = `Thanh toan goi tap Titan Gym #${planId}`;
    
    // Luu thong tin extra de IPN dung
    const extraData = Buffer.from(JSON.stringify({ memberId, planId })).toString('base64');

    console.log('Calling MoMo Service...');
    const result = await momoService.createPayment({
      orderId,
      requestId,
      orderInfo,
      amount,
      extraData,
      redirectUrl // Truyen redirectUrl tu client vao
    });
    console.log('MoMo Result:', result);

    res.json(result);
  } catch (error: any) {
    console.error('MoMo Error Caught:', error);
    res.status(500).json({ error: `Momo Error: ${error.message}` });
  }
});

// MoMo IPN (Instant Payment Notification)
router.post('/momo-ipn', async (req: Request, res: Response) => {
  console.log('MoMo IPN Received:', req.body);
  const { resultCode, extraData } = req.body;

  if (resultCode === 0 && extraData) {
    try {
      const { memberId, planId } = JSON.parse(Buffer.from(extraData, 'base64').toString());
      
      // Goi logic tu membership route (hoac copy vao day)
      // De don gian, ta se thuc hien subscribe luon o day
      const plan = await prisma.membershipPlan.findUnique({ where: { id: Number(planId) } });
      if (plan) {
         // Tìm người lập hóa đơn hệ thống (Admin)
         const systemAdmin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
         const cashierId = systemAdmin ? systemAdmin.id : 1;

         const existingSub = await prisma.memberSubscription.findFirst({
            where: { memberId: Number(memberId), status: 'ACTIVE' },
            include: { plan: true }
         });

         if (existingSub && existingSub.plan.tag === plan.tag) {
            const newEndDate = new Date(existingSub.endDate);
            newEndDate.setDate(newEndDate.getDate() + plan.durationDays);
            await prisma.$transaction([
               // 1. Lập Hóa Đơn Doanh Thu Online
               prisma.invoice.create({
                  data: {
                     cashierId,
                     memberId: Number(memberId),
                     totalAmount: plan.price,
                     paymentMethod: 'MOMO',
                     items: {
                        create: [{
                           planId: plan.id,
                           quantity: 1,
                           unitPrice: plan.price,
                           subTotal: plan.price
                        }]
                     }
                  }
               }),
               // 2. Gia hạn hợp đồng thẻ
               prisma.memberSubscription.update({
                  where: { id: existingSub.id },
                  data: { 
                     endDate: newEndDate,
                     grantedPtSessions: existingSub.grantedPtSessions + plan.ptSessions
                  }
               }),
               // 3. Nạp số buổi PT vào ví
               prisma.memberProfile.update({
                  where: { id: Number(memberId) },
                  data: { remainingPtSessions: { increment: plan.ptSessions } }
               })
            ]);
         } else {
            const endDate = new Date();
            endDate.setDate(endDate.getDate() + plan.durationDays);
            await prisma.$transaction([
               // 1. Lập Hóa Đơn Doanh Thu Online
               prisma.invoice.create({
                  data: {
                     cashierId,
                     memberId: Number(memberId),
                     totalAmount: plan.price,
                     paymentMethod: 'MOMO',
                     items: {
                        create: [{
                           planId: plan.id,
                           quantity: 1,
                           unitPrice: plan.price,
                           subTotal: plan.price
                        }]
                     }
                  }
               }),
               // 2. Khởi tạo hợp đồng gói mới
               prisma.memberSubscription.create({
                  data: {
                     memberId: Number(memberId),
                     planId: Number(planId),
                     startDate: new Date(),
                     endDate,
                     grantedPtSessions: plan.ptSessions,
                     status: 'ACTIVE'
                  }
               }),
               // 3. Nạp số buổi PT vào ví
               prisma.memberProfile.update({
                  where: { id: Number(memberId) },
                  data: { remainingPtSessions: { increment: plan.ptSessions } }
               })
            ]);
         }
         console.log('Successfully activated subscription & generated MoMo Invoice');
      }
    } catch (e) {
      console.error('IPN Processing Error:', e);
    }
  }

  res.status(204).send();
});

// Thanh toán bằng mã thẻ thanh toán (Test / Demo Card)
router.post('/card', async (req: Request, res: Response) => {
  try {
    let { planId, memberId, cardNumber } = req.body;
    if (!memberId) {
      memberId = await getMemberId(req);
    }
    if (!memberId) {
      return res.status(401).json({ error: 'Vui lòng đăng nhập tài khoản hội viên' });
    }
    if (!planId) {
      return res.status(400).json({ error: 'Thiếu thông tin gói tập (planId)' });
    }

    const digitsOnly = String(cardNumber || '').replace(/\s+/g, '');
    if (!/^\d{12,19}$/.test(digitsOnly)) {
      return res.status(400).json({ error: 'Số thẻ thanh toán không hợp lệ (cần 12-19 chữ số)' });
    }

    const plan = await prisma.membershipPlan.findUnique({ where: { id: Number(planId) } });
    if (!plan) {
      return res.status(404).json({ error: 'Gói tập không tồn tại' });
    }

    const systemAdmin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
    const cashierId = systemAdmin ? systemAdmin.id : 1;
    const mId = Number(memberId);

    const existingSub = await prisma.memberSubscription.findFirst({
      where: { memberId: mId, status: 'ACTIVE', endDate: { gte: new Date() } },
      include: { plan: true }
    });

    const result = await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.create({
        data: {
          cashierId,
          memberId: mId,
          totalAmount: plan.price,
          paymentMethod: 'CARD',
          items: {
            create: [{
              planId: plan.id,
              quantity: 1,
              unitPrice: plan.price,
              subTotal: plan.price
            }]
          }
        },
        include: { items: true }
      });

      let subscription;
      if (existingSub && existingSub.plan.tag === plan.tag) {
        const newEndDate = new Date(existingSub.endDate);
        newEndDate.setDate(newEndDate.getDate() + plan.durationDays);
        subscription = await tx.memberSubscription.update({
          where: { id: existingSub.id },
          data: {
            endDate: newEndDate,
            grantedPtSessions: existingSub.grantedPtSessions + plan.ptSessions
          }
        });
      } else {
        const endDate = new Date();
        endDate.setDate(endDate.getDate() + plan.durationDays);
        subscription = await tx.memberSubscription.create({
          data: {
            memberId: mId,
            planId: plan.id,
            startDate: new Date(),
            endDate,
            grantedPtSessions: plan.ptSessions,
            status: 'ACTIVE'
          }
        });
      }

      await tx.memberProfile.update({
        where: { id: mId },
        data: { remainingPtSessions: { increment: plan.ptSessions } }
      });

      return { invoice, subscription };
    });

    res.json({
      success: true,
      message: 'Thanh toán thẻ thành công',
      ...result
    });
  } catch (error: any) {
    res.status(500).json({ error: `Lỗi thanh toán thẻ: ${error.message}` });
  }
});

export default router;
