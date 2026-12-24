import { Request, Response, NextFunction } from 'express';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { ObjectId } from 'mongodb';
import { config } from '../config/index.js';
import { getDb } from '../db/mongo.js';
import { logger } from '../lib/logger.js';
import {
  UserAuthContext,
  SystemRole,
  Permission,
  PERMISSIONS,
  getEffectivePermissions,
  hasPermission,
  hasAnyPermission,
  hasAllPermissions,
} from '@reportbd/shared';

// Initialize Firebase Admin SDK
let firebaseAppInitialized = false;

if (config.firebase.projectId) {
  try {
    if (getApps().length > 0) {
      firebaseAppInitialized = true;
    } else if (config.firebase.clientEmail && config.firebase.privateKey) {
      initializeApp({
        credential: cert({
          projectId: config.firebase.projectId,
          clientEmail: config.firebase.clientEmail,
          privateKey: config.firebase.privateKey,
        }),
      });
      firebaseAppInitialized = true;
      logger.info('firebase_ready', { credential: 'service_account' });
    } else {
      initializeApp({
        projectId: config.firebase.projectId,
      });
      firebaseAppInitialized = true;
      logger.info('firebase_ready', { credential: 'project_id_only' });
    }
  } catch (err) {
    logger.error('firebase_init_failed', { error: (err as Error)?.message });
  }
}

export function isFirebaseInitialized(): boolean {
  return firebaseAppInitialized || getApps().length > 0;
}

export interface AuthenticatedRequest extends Request {
  user?: UserAuthContext;
  /** True only when the identity provider has confirmed the address. */
  emailVerified?: boolean;
}

/**
 * Token verifier function type (allows injection in unit tests)
 */
export type TokenVerifier = (token: string) => Promise<{
  uid: string;
  email?: string;
  name?: string;
  emailVerified?: boolean;
}>;

let customTokenVerifier: TokenVerifier | null = null;

export function setCustomTokenVerifier(verifier: TokenVerifier | null): void {
  customTokenVerifier = verifier;
}

/** Removes the sign-in identity itself. Already-deleted identities are not an error. */
export async function deleteIdentity(firebaseUid: string): Promise<void> {
  if (customTokenVerifier || !config.firebase.privateKey || !isFirebaseInitialized()) return;
  try {
    await getAuth().deleteUser(firebaseUid);
  } catch (err: any) {
    if (err?.code !== 'auth/user-not-found') throw err;
  }
}

/**
 * Primary Authentication Middleware
 * Validates identity and populates user context.
 * Does NOT silently grant roles or assign default organizations.
 */
export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      code: 'UNAUTHORIZED',
      message: 'Missing or malformed Authorization header.',
    });
    return;
  }

  const token = authHeader.split('Bearer ')[1].trim();
  if (!token) {
    res.status(401).json({
      code: 'UNAUTHORIZED',
      message: 'Empty authentication token provided.',
    });
    return;
  }

  let firebaseUid = '';
  let email = '';
  let name = '';
  let emailVerified = false;

  // 1. Verify identity
  try {
    if (customTokenVerifier) {
      // Test-injected verifier
      const verified = await customTokenVerifier(token);
      firebaseUid = verified.uid;
      email = verified.email || '';
      name = verified.name || 'User';
      emailVerified = verified.emailVerified === true;
    } else if (token === 'mock-token') {
      // Strictly isolated dev-only mock token: never permitted in production
      if (!config.allowDevMockAuth) {
        res.status(401).json({
          code: 'MOCK_AUTH_DISABLED',
          message: 'Mock authentication is not permitted in this environment.',
        });
        return;
      }
      firebaseUid = 'mock_user_123';
      email = 'student@reportbd.org';
      name = 'Demo Student';
      emailVerified = true;
    } else if (isFirebaseInitialized()) {
      // Standard cryptographic verification via Firebase Admin SDK
      const decodedToken = await getAuth().verifyIdToken(token);
      firebaseUid = decodedToken.uid;
      email = decodedToken.email || '';
      emailVerified = decodedToken.email_verified === true;
      name = (decodedToken as any).name || decodedToken.email?.split('@')[0] || 'User';
    } else {
      // Firebase not configured
      res.status(500).json({
        code: 'AUTH_MISCONFIGURED',
        message: 'Authentication provider is not properly configured.',
      });
      return;
    }
  } catch (tokenErr: any) {
    // Sanitized token verification failure (do not leak internal stack traces)
    res.status(401).json({
      code: 'INVALID_TOKEN',
      message: 'Invalid, malformed, or expired authentication token.',
    });
    return;
  }

  // 2. Resolve database user and membership (separated from token verification)
  try {
    const db = await getDb();

    // Find or create user record by immutable firebaseUid
    let userRecord = await db.collection('users').findOne({ firebaseUid });
    const now = new Date().toISOString();

    if (!userRecord) {
      // A deleted account's ID token stays valid for up to an hour. Ask Firebase
      // before creating a record, so that a stale tab cannot resurrect the account.
      if (!customTokenVerifier && token !== 'mock-token' && config.firebase.privateKey) {
        try {
          await getAuth().verifyIdToken(token, true);
        } catch {
          res.status(401).json({ code: 'INVALID_TOKEN', message: 'This session is no longer valid. Please sign in again.' });
          return;
        }
      }

      try {
        const newUser = { firebaseUid, email: email.toLowerCase(), name, status: 'active', createdAt: now, updatedAt: now };
        const insertResult = await db.collection('users').insertOne(newUser);
        userRecord = { ...newUser, _id: insertResult.insertedId };
      } catch (insertErr: any) {
        // Two first requests can arrive together; the unique index lets one win
        if (insertErr?.code !== 11000) throw insertErr;
        userRecord = await db.collection('users').findOne({ firebaseUid });
        if (!userRecord) throw insertErr;
      }
    }

    // Enforce account status: Reject suspended or disabled accounts
    if (userRecord.status !== 'active') {
      res.status(403).json({
        code: 'ACCOUNT_SUSPENDED',
        message: 'Your account has been suspended or deactivated. Contact your administrator.',
      });
      return;
    }

    // Resolve active membership & roles (No silent grant of student or org_default)
    const userId = userRecord._id.toString();
    let membership = await db.collection('memberships').findOne({
      userId,
      status: 'active',
    });

    // Roles come only from invitations, an organization admin, or the
    // `admin:grant` script. Never derive them from an email address.
    if (!membership && token === 'mock-token' && config.allowDevMockAuth) {
      const mockMembership = {
        _id: new ObjectId(),
        userId,
        orgId: 'org_default',
        roles: ['student'] as SystemRole[],
        status: 'active',
        createdAt: now,
        updatedAt: now,
      };
      await db.collection('memberships').insertOne(mockMembership);
      membership = mockMembership;
    }

    const roles: SystemRole[] = membership && Array.isArray(membership.roles) ? membership.roles : [];
    const orgId = membership?.orgId || undefined;
    const permissions = getEffectivePermissions(roles);

    req.emailVerified = emailVerified;
    req.user = {
      userId,
      firebaseUid,
      email: email || userRecord.email,
      name: userRecord.name || name,
      orgId,
      roles,
      permissions,
      membership: membership as any,
    };

    next();
  } catch (dbError: any) {
    logger.error('auth_database_error', { error: dbError?.message });
    // Explicitly report database failure as a 503 Service Unavailable, NEVER as an auth/token error
    res.status(503).json({
      code: 'DATABASE_UNAVAILABLE',
      message: 'Database service is currently unavailable. Please retry shortly.',
    });
  }
}

/**
 * Middleware: Requires the user to have an active organization membership.
 * Protects organization-scoped resources from unassigned or external identities.
 */
export function requireActiveMembership(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ code: 'UNAUTHORIZED', message: 'Authentication required' });
    return;
  }

  if (!req.user.orgId || !req.user.membership || req.user.roles.length === 0) {
    res.status(403).json({
      code: 'NO_ACTIVE_MEMBERSHIP',
      message: 'You do not have an active organization membership. Please accept an invitation first.',
    });
    return;
  }

  next();
}

/**
 * Middleware: Requires the user to hold at least one of the specified roles.
 */
export function requireRole(allowedRoles: SystemRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Authentication required' });
      return;
    }

    const hasRole = req.user.roles.some((r) => allowedRoles.includes(r));
    if (!hasRole) {
      res.status(403).json({
        code: 'FORBIDDEN',
        message: 'You do not have permission to perform this action.',
      });
      return;
    }

    next();
  };
}

/**
 * Middleware: Requires the user to hold the specified permission(s).
 * If an array of permissions is supplied, the user must hold ALL of them.
 */
export function requirePermission(permission: Permission | Permission[]) {
  const requiredList = Array.isArray(permission) ? permission : [permission];
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Authentication required' });
      return;
    }

    if (!hasAllPermissions(req.user.roles, requiredList)) {
      res.status(403).json({
        code: 'FORBIDDEN',
        message: 'You do not have permission to perform this action.',
        requiredPermissions: requiredList,
      });
      return;
    }

    next();
  };
}

/**
 * Middleware: Requires the user to hold AT LEAST ONE of the specified permissions.
 */
export function requireAnyPermission(permissions: Permission[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Authentication required' });
      return;
    }

    if (!hasAnyPermission(req.user.roles, permissions)) {
      res.status(403).json({
        code: 'FORBIDDEN',
        message: 'You do not have permission to perform this action.',
        requiredPermissions: permissions,
      });
      return;
    }

    next();
  };
}
