import { Router } from 'express';
import type { Response } from 'express';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { authenticateJWT, authorizeRoles, sanitizeUser, type AuthedRequest } from '../middleware/auth.middleware.js';

const router = Router();
const prisma = new PrismaClient();

// Lấy danh sách toàn bộ Users (hỗ trợ lọc role, keyword, isActive, segment phân khúc)
router.get('/', authenticateJWT, authorizeRoles('ADMIN', 'RECEPTIONIST'), async (req: AuthedRequest, res: Response) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    let limit = Math.max(1, Number(req.query.limit) || 10);
    limit = Math.min(limit, 50);

    const roleFilter = req.query.role as string;
    const keyword = req.query.keyword ? String(req.query.keyword).trim() : '';
    const segment = req.query.segment ? String(req.query.segment).toUpperCase() : '';
    const isActiveParam = req.query.isActive;

    const whereClause: any = {};
    if (roleFilter === 'STAFF') {
      whereClause.role = { not: 'MEMBER' };
    } else if (roleFilter) {
      whereClause.role = roleFilter;
    }
    if (isActiveParam !== undefined) {
      whereClause.isActive = isActiveParam === 'true';
    }
    if (keyword) {
      whereClause.OR = [
        { fullName: { contains: keyword } },
        { phone: { contains: keyword } }
      ];
    }

    const now = new Date();
    if (segment === 'ACTIVE') {
      whereClause.role = 'MEMBER';
      whereClause.memberProfile = {
        subscriptions: { some: { status: 'ACTIVE', endDate: { gte: now } } }
      };
    } else if (segment === 'EXPIRING') {
      const soon = new Date(now.getTime() + 14 * 86400000);
      whereClause.role = 'MEMBER';
      whereClause.memberProfile = {
        subscriptions: { some: { status: 'ACTIVE', endDate: { gte: now, lte: soon } } }
      };
    } else if (segment === 'INACTIVE') {
      const fourteenDaysAgo = new Date(now.getTime() - 14 * 86400000);
      whereClause.role = 'MEMBER';
      whereClause.memberProfile = {
        checkIns: { none: { checkInTime: { gte: fourteenDaysAgo } } }
      };
    }

    const total = await prisma.user.count({ where: whereClause });
    const users = await prisma.user.findMany({
      where: whereClause,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { id: 'desc' },
      include: {
        memberProfile: {
          include: {
            subscriptions: {
              include: { plan: true }
            }
          }
        },
        trainerProfile: true
      }
    });

    res.json({
      data: users.map(sanitizeUser),
      total,
      page,
      limit
    });
  } catch (error) {
    res.status(500).json({ error: 'Lỗi khi lấy danh sách user' });
  }
});

// Đăng ký User mới
router.post('/', authenticateJWT, authorizeRoles('ADMIN', 'RECEPTIONIST'), async (req: AuthedRequest, res: Response) => {
  try {
    const { phone, password, fullName, role, avatarUrl, specialization, fingerprintId } = req.body;

    if (!phone || !password || !fullName) {
      res.status(400).json({ error: 'Thiếu thông tin bắt buộc' });
      return;
    }

    const assignedRole = role || 'MEMBER';
    if (req.user.role === 'RECEPTIONIST' && assignedRole !== 'MEMBER') {
      res.status(403).json({ error: 'Lễ tân chỉ có quyền khởi tạo tài khoản Hội viên' });
      return;
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);
    const data: any = {
      phone,
      passwordHash: hashedPassword,
      fullName,
      role: assignedRole,
      avatarUrl: avatarUrl || null
    };

    if (assignedRole === 'MEMBER') {
      data.memberProfile = {
        create: fingerprintId ? { fingerprintId } : {}
      };
    } else if (assignedRole === 'PT') {
      data.trainerProfile = { create: { specialization: specialization || 'General' } };
    }

    const user = await prisma.user.create({
      data,
      include: { memberProfile: true, trainerProfile: true }
    });
    res.json(sanitizeUser(user));
  } catch (error: any) {
    res.status(500).json({ error: `Lỗi khi tạo user: ${error.message}` });
  }
});

// Lấy chi tiết một user
router.get('/:id', authenticateJWT, authorizeRoles('ADMIN', 'RECEPTIONIST'), async (req: AuthedRequest, res: Response, next) => {
  const id = Number(req.params.id);
  if (isNaN(id)) return next();

  try {
    const user = await prisma.user.findUnique({
      where: { id },
      include: { memberProfile: true, trainerProfile: true }
    });
    if (!user) {
      res.status(404).json({ error: 'Không tìm thấy user' });
      return;
    }
    res.json(sanitizeUser(user));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Cập nhật Profile (Avatar, Fingerprint...)
router.patch('/:id/profile', authenticateJWT, authorizeRoles('ADMIN', 'RECEPTIONIST'), async (req: AuthedRequest, res: Response) => {
  try {
    const userId = Number(req.params.id);
    const { avatarUrl, fingerprintId } = req.body;

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ error: 'User không tồn tại' });

    if (user.role === 'MEMBER' && fingerprintId !== undefined) {
      await prisma.memberProfile.upsert({
        where: { userId },
        update: { fingerprintId: fingerprintId || null },
        create: { userId, fingerprintId: fingerprintId || null }
      });
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(avatarUrl !== undefined ? { avatarUrl } : {})
      },
      include: { memberProfile: true, trainerProfile: true }
    });

    res.json(sanitizeUser(updatedUser));
  } catch (error: any) {
    console.error('Update Profile Error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Cập nhật thông tin chung User
router.patch('/:id', authenticateJWT, authorizeRoles('ADMIN', 'RECEPTIONIST'), async (req: AuthedRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'User không tồn tại' });
    if (req.user.role === 'RECEPTIONIST' && existing.role !== 'MEMBER') {
      return res.status(403).json({ error: 'Lễ tân chỉ được cập nhật hồ sơ Hội viên' });
    }

    const { fullName, phone, role, isActive, avatarUrl, password } = req.body;
    const updateData: any = {
      ...(fullName !== undefined ? { fullName } : {}),
      ...(phone !== undefined ? { phone } : {}),
      ...(role !== undefined && req.user.role === 'ADMIN' ? { role } : {}),
      ...(isActive !== undefined && req.user.role === 'ADMIN' ? { isActive } : {}),
      ...(avatarUrl !== undefined ? { avatarUrl } : {})
    };
    if (password) {
      updateData.passwordHash = await bcrypt.hash(String(password), 10);
    }

    const user = await prisma.user.update({
      where: { id },
      data: updateData,
      include: { memberProfile: true, trainerProfile: true }
    });
    res.json(sanitizeUser(user));
  } catch (error: any) {
    console.error('Update User Error:', error);
    res.status(400).json({ error: 'Lỗi cập nhật user: ' + error.message });
  }
});

// Xóa User
router.delete('/:id', authenticateJWT, authorizeRoles('ADMIN', 'RECEPTIONIST'), async (req: AuthedRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'User không tồn tại' });
    if (req.user.role === 'RECEPTIONIST' && existing.role !== 'MEMBER') {
      return res.status(403).json({ error: 'Lễ tân chỉ được xóa hồ sơ Hội viên' });
    }
    await prisma.user.delete({ where: { id } });
    res.json({ success: true });
  } catch (error: any) {
    console.error('Delete User Error:', error);
    res.status(400).json({ error: 'Lỗi khi xóa user: ' + error.message });
  }
});

export default router;
