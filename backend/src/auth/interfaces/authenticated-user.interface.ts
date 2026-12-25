import type { Prisma } from '@prisma/client';

export const publicUserSelect = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  role: true,
  status: true,
  emailVerifiedAt: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

type PublicUser = Prisma.UserGetPayload<{ select: typeof publicUserSelect }>;

export function publicProfile(user: PublicUser): PublicUser {
  const {
    id,
    fullName,
    email,
    phone,
    role,
    status,
    emailVerifiedAt,
    createdAt,
  } = user;
  return {
    id,
    fullName,
    email,
    phone,
    role,
    status,
    emailVerifiedAt,
    createdAt,
  };
}

export type AuthenticatedUser = PublicUser & {
  sessionId: string;
  expiresAt: Date;
};
