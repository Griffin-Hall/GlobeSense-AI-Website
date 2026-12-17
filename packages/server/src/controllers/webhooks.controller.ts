import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/database.js';
import { verifyWebhook } from '@clerk/express/webhooks';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

export async function handleClerkWebhook(req: Request, res: Response, next: NextFunction) {
  // Only accept events that carry a valid Clerk (Svix) signature. The route receives the
  // raw body (see app.ts) because the signature is computed over the exact bytes sent.
  const signingSecret = env.CLERK_WEBHOOK_SIGNING_SECRET;
  if (!signingSecret) {
    res.status(503).json({ success: false, error: 'Webhooks are not configured' });
    return;
  }

  let event;
  try {
    event = await verifyWebhook(req, { signingSecret });
  } catch (error) {
    logger.warn({ error }, 'Rejected Clerk webhook with an invalid signature');
    res.status(400).json({ success: false, error: 'Invalid webhook signature' });
    return;
  }

  try {
    const eventType = event.type;

    logger.info({ eventType }, 'Received Clerk webhook');

    switch (eventType) {
      case 'user.created':
      case 'user.updated': {
        const { id, email_addresses, first_name, last_name, image_url } = event.data;
        const primaryEmail = email_addresses?.[0]?.email_address;

        if (!primaryEmail) {
          logger.warn({ id }, 'User webhook missing email');
          break;
        }

        await prisma.user.upsert({
          where: { clerkId: id },
          update: {
            email: primaryEmail,
            firstName: first_name,
            lastName: last_name,
            avatarUrl: image_url,
          },
          create: {
            clerkId: id,
            email: primaryEmail,
            firstName: first_name,
            lastName: last_name,
            avatarUrl: image_url,
          },
        });
        break;
      }

      case 'user.deleted': {
        const { id } = event.data;
        await prisma.user.deleteMany({ where: { clerkId: id } });
        break;
      }
    }

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}
