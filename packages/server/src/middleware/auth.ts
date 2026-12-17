import { Request, Response, NextFunction } from 'express';
import { clerkClient, getAuth } from '@clerk/express';
import type { User } from '@prisma/client';
import { prisma } from '../config/database.js';
import { accountsEnabled } from '../config/env.js';
import { AppError, UnauthorizedError } from '../utils/errors.js';

/** The Clerk user id of the signed-in caller, or undefined when signed out or accounts are off. */
export function getClerkUserId(req: Request): string | undefined {
  if (!accountsEnabled) return undefined;
  return getAuth(req).userId ?? undefined;
}

/**
 * Finds the local user row for a Clerk user, creating it from Clerk's profile on first use.
 * This means sign-in works even if the Clerk webhook was never set up or missed an event.
 */
export async function findOrCreateUser(clerkId: string): Promise<User> {
  const existing = await prisma.user.findUnique({ where: { clerkId } });
  if (existing) return existing;

  const profile = await clerkClient.users.getUser(clerkId);
  const email =
    profile.primaryEmailAddress?.emailAddress ?? profile.emailAddresses[0]?.emailAddress;
  if (!email) throw new UnauthorizedError('Your account has no email address');

  return prisma.user.upsert({
    where: { clerkId },
    update: {},
    create: {
      clerkId,
      email,
      firstName: profile.firstName,
      lastName: profile.lastName,
      avatarUrl: profile.imageUrl,
    },
  });
}

/** Route guard: requires a signed-in user and puts their row on res.locals.user. */
export async function requireUser(req: Request, res: Response, next: NextFunction) {
  try {
    if (!accountsEnabled) {
      throw new AppError(503, 'Accounts are not enabled on this server');
    }
    const clerkId = getClerkUserId(req);
    if (!clerkId) throw new UnauthorizedError('Sign in to use this feature');

    res.locals.user = await findOrCreateUser(clerkId);
    next();
  } catch (error) {
    next(error);
  }
}

/** The user set by requireUser. */
export function currentUser(res: Response): User {
  return res.locals.user as User;
}
