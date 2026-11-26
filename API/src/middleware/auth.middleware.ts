import type { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';

const prisma = new PrismaClient();
export const JWT_SECRET = process.env.JWT_SECRET || 'TITANGYM_SECRET_KEY';

export const SUBSCRIPTION_PRIORITY: Record<string, number> = {
  DIAMOND: 4,
  VIP: 3,
  PROMO_VIP: 2,
  GOLD: 2,
  STANDARD: 1,
  ADDON: 0
};

export interface AuthedRequest extends Request {
  user?: any;
}

export function extractToken(req: Request): string | null {
  if (req.cookies?.jwt) return req.cookies.jwt;
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

export function sanitizeUser<T extends Record<string, any> | null | undefined>(user: T): T {
  if (!user) return user;
  const { passwordHash: _removed, ...rest } = user;
  return rest as T;
}

export async function authenticateJWT(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Vui lòng đăng nhập để tiếp tục' });
    }
    const decoded: any = jwt.verify(token, JWT_SECRET);
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      include: { memberProfile: true, trainerProfile: true }
    });
    if (!user) {
      return res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ' });
    }
    if (!user.isActive) {
      return res.status(403).json({ error: 'Tài khoản đã bị khóa, vui lòng liên hệ quản lý' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Phiên đăng nhập hết hạn hoặc không hợp lệ' });
  }
}

export async function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  try {
    const token = extractToken(req);
    if (token) {
      const decoded: any = jwt.verify(token, JWT_SECRET);
      const user = await prisma.user.findUnique({
        where: { id: decoded.id },
        include: { memberProfile: true, trainerProfile: true }
      });
      if (user && user.isActive) {
        req.user = user;
      }
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
}

export function authorizeRoles(...allowedRoles: string[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Chưa xác thực người dùng' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Bạn không có quyền truy cập chức năng này' });
    }
    next();
  };
}

export function createGateQrToken(userId: number, memberId: number, ttlSeconds = 60): string {
  const payload = {
    uid: userId,
    mid: memberId,
    exp: Date.now() + ttlSeconds * 1000
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(encoded).digest('base64url');
  return `TITAN-GATE-V1:${encoded}.${sig}`;
}

export function verifyGateQrToken(tokenStr: string): { valid: boolean; expired?: boolean; uid?: number; mid?: number } {
  if (!tokenStr.startsWith('TITAN-GATE-V1:')) {
    return { valid: false };
  }
  const raw = tokenStr.slice('TITAN-GATE-V1:'.length);
  const parts = raw.split('.');
  if (parts.length !== 2) return { valid: false };
  const [encoded, sig] = parts;
  if (!encoded || !sig) return { valid: false };
  const expectedSig = crypto.createHmac('sha256', JWT_SECRET).update(encoded).digest('base64url');
  if (sig !== expectedSig) return { valid: false };
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed.uid || !parsed.exp) return { valid: false };
    if (Date.now() > Number(parsed.exp)) {
      return { valid: false, expired: true };
    }
    return { valid: true, uid: Number(parsed.uid), mid: Number(parsed.mid) };
  } catch {
    return { valid: false };
  }
}
