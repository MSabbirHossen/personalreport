import { sendRouteError } from '../lib/http.js';
import { Router, Response } from 'express';
import { AuthenticatedRequest, requirePermission } from '../middleware/auth.js';
import { DEFAULT_METRIC_GROUPS, PERMISSIONS } from '@reportbd/shared';

export const templatesRouter = Router();

// GET /api/v1/templates/current
templatesRouter.get('/current', requirePermission(PERMISSIONS.ORG_TEMPLATES_READ), async (req: AuthenticatedRequest, res: Response) => {
  try {
    // In V1 pilot, return the standardized default template version
    res.json({
      template: {
        id: 'default_v1',
        version: 1,
        name: 'মানসম্মত রিপোর্ট ফরম্যাট (Standard)',
        groups: DEFAULT_METRIC_GROUPS,
        isDefault: true,
      },
    });
  } catch (err: any) {
    sendRouteError(res, err, 'FETCH_FAILED');
  }
});
