import { Db } from 'mongodb';

export const DELETED_NAME = 'Deleted user';
export const DELETED_EMAIL = '[deleted]';

/**
 * Takes a person's name and email out of records that belong to other people
 * or to the organization, and so outlive the account. Safe to repeat.
 */
export async function anonymizeSharedRecords(db: Db, person: { userId: string; email: string }): Promise<void> {
  const { userId } = person;
  const email = person.email.toLowerCase().trim();

  await db.collection('advice').updateMany({ authorId: userId }, { $set: { authorName: DELETED_NAME } });
  await db.collection('advice').updateMany(
    { 'replies.authorId': userId },
    { $set: { 'replies.$[mine].authorName': DELETED_NAME } },
    { arrayFilters: [{ 'mine.authorId': userId }] }
  );
  await db.collection('monthlyOutcomes').updateMany({ reviewedBy: userId }, { $set: { reviewedByName: DELETED_NAME } });
  // The message text contains the name as well
  await db.collection('notifications').updateMany({ actorId: userId }, { $set: { actorName: DELETED_NAME, message: '' } });
  // The log keeps what was done, but not from which address or device
  await db.collection('auditEvents').updateMany({ actorId: userId }, { $unset: { ip: '', userAgent: '' } });
  // The log still shows that someone was invited, but not who
  if (email) {
    await db.collection('auditEvents').updateMany({ 'metadata.email': email }, { $set: { 'metadata.email': DELETED_EMAIL } });
  }
}
