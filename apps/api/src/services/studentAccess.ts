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
