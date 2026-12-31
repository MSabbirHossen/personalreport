import { Db, ObjectId } from 'mongodb';

/** User records by id. Ids that are malformed or unknown are left out. */
export async function loadUsers(db: Db, ids: string[]): Promise<Record<string, any>> {
  const objectIds = Array.from(new Set(ids)).filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id));
  if (objectIds.length === 0) return {};
  const users = await db.collection('users').find({ _id: { $in: objectIds } }).toArray();
  return Object.fromEntries(users.map((u) => [u._id.toString(), u]));
}
