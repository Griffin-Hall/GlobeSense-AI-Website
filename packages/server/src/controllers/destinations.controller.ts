import { Request, Response, NextFunction } from 'express';
import * as destinationService from '../services/destination.service.js';
import { z } from 'zod';
import { VIBE_TAGS } from '@voyage-matcher/shared';
import { destinationQuerySchema } from '../validators/destination.validator.js';

export async function listDestinations(req: Request, res: Response, next: NextFunction) {
  try {
    const query = destinationQuerySchema.parse(req.query);
    const result = await destinationService.getDestinations(query);
    // Cache list responses for 5 minutes (CDN/browser)
    res.set('Cache-Control', 'public, max-age=300, s-maxage=300, stale-while-revalidate=60');
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}

export async function getDestination(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const destination = await destinationService.getDestinationById(id);
    // Cache individual destinations for 10 minutes
    res.set('Cache-Control', 'public, max-age=600, s-maxage=600, stale-while-revalidate=120');
    res.json({ success: true, data: destination });
  } catch (error) {
    next(error);
  }
}

export async function getFeatured(req: Request, res: Response, next: NextFunction) {
  try {
    const destinations = await destinationService.getFeaturedDestinations();
    // Cache featured list for 10 minutes
    res.set('Cache-Control', 'public, max-age=600, s-maxage=600, stale-while-revalidate=120');
    res.json({ success: true, data: destinations });
  } catch (error) {
    next(error);
  }
}

export async function getSimilar(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const data = await destinationService.getSimilarDestinations(id);
    res.set('Cache-Control', 'public, max-age=600, s-maxage=600, stale-while-revalidate=120');
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

const bestInMonthSchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  tag: z.enum(VIBE_TAGS).optional(),
});

export async function getBestInMonth(req: Request, res: Response, next: NextFunction) {
  try {
    const { month, tag } = bestInMonthSchema.parse({ month: req.params.month, tag: req.query.tag });
    const data = await destinationService.getBestInMonth(month, tag);
    res.set('Cache-Control', 'public, max-age=600, s-maxage=600, stale-while-revalidate=120');
    res.json({ success: true, data });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ success: false, error: 'month must be 1-12 and tag a known vibe' });
      return;
    }
    next(error);
  }
}
