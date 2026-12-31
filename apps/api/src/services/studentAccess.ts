import { Db } from 'mongodb';
import { UserAuthContext } from '@reportbd/shared';

export const isOrgAdmin = (user: UserAuthContext): boolean =>
  user.roles.includes('org_admin') || user.roles.includes('platform_admin');

/** Administrators reach every member of their organization, supervisors only the students assigned to them. */
export async function canSuperviseStudent(db: Db, user: UserAuthContext, studentId: string): Promise<boolean> {
  const found = isOrgAdmin(user)
    ? await db.collection('memberships').findOne({ orgId: user.orgId, userId: studentId })
    : await db.collection('supervisorAssignments').findOne({
        orgId: user.orgId,
        supervisorId: user.userId,
        studentId,
        status: 'active',
      });
  return Boolean(found);
}

/** The same question about someone who is not signed in right now, such as the author of old advice. */
export async function stillSupervises(db: Db, orgId: string, userId: string, studentId: string): Promise<boolean> {
  const membership = await db.collection('memberships').findOne({ orgId, userId, status: 'active' });
  if (!membership) return false;
  return canSuperviseStudent(db, { orgId, userId, roles: membership.roles } as UserAuthContext, studentId);
}
