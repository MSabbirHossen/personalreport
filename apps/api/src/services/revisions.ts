import { Response } from 'express';
import { Collection } from 'mongodb';

/** True, after answering 409, when the device last saw another version than the one stored. */
export function refuseOutdated(existing: any, seenRevision: number | undefined, res: Response): boolean {
  // No revision means the device believes nothing is saved yet
  if (!existing || (seenRevision ?? 0) === (existing.revision ?? 0)) return false;
  sendConflict(res, existing.revision);
  return true;
}

export function sendConflict(res: Response, serverRevision?: number): void {
  res.status(409).json({ code: 'CONFLICT', message: 'This was changed on another device. Please reload.', serverRevision });
}

/** Stores `doc`, unless someone else saved between our reading `existing` and now. Then it returns false. */
export async function saveRevision(collection: Collection, key: object, existing: any, doc: any): Promise<boolean> {
  if (existing) {
    const result = await collection.updateOne({ ...key, revision: existing.revision }, { $set: doc });
    return result.matchedCount > 0;
  }
  try {
    await collection.insertOne({ ...doc, createdAt: doc.updatedAt });
    return true;
  } catch (err: any) {
    if (err.code === 11000) return false;
    throw err;
  }
}

export const nextRevision = (existing: any): number => (existing ? (existing.revision || 1) + 1 : 1);
