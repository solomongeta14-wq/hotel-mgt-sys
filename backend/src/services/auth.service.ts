import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { UnauthorizedError } from '../utils/errors.js';

export interface LoginResult {
  token: string;
  expiresIn: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    roleCode: string;
    roleName: string;
    permissions: string[];
  };
}

export async function loginUser(
  email: string,
  password: string,
  ipAddress?: string,
): Promise<LoginResult> {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
    include: {
      role: {
        include: {
          permissions: {
            include: { permission: true },
          },
        },
      },
    },
  });

  if (!user || !user.isActive) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    throw new UnauthorizedError('Invalid email or password');
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    }),
    prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'AUTH_LOGIN',
        resource: 'User',
        details: { email: user.email, roleCode: user.role.code },
        ipAddress: ipAddress ?? null,
      },
    }),
  ]);

  const token = jwt.sign(
    { sub: user.id, roleCode: user.role.code },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] },
  );

  return {
    token,
    expiresIn: env.JWT_EXPIRES_IN,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      roleCode: user.role.code,
      roleName: user.role.name,
      permissions: user.role.permissions.map((rp) => rp.permission.code),
    },
  };
}
