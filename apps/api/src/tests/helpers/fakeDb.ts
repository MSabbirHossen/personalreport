import { ObjectId } from 'mongodb';

/** Small in-memory stand-in for a MongoDB database, honouring the operators the API uses. */
const plain = (v: any) => (v instanceof ObjectId ? v.toString() : v instanceof Date ? v.getTime() : v);

function matchesValue(actual: any, expected: any): boolean {
  if (expected && typeof expected === 'object' && !(expected instanceof ObjectId) && !(expected instanceof Date)) {
    return Object.entries(expected).every(([op, arg]: [string, any]) => {
      if (op === '$ne') return plain(actual) !== plain(arg);
      if (op === '$in') {
        const list = arg.map(plain);
        return Array.isArray(actual) ? actual.some((a) => list.includes(plain(a))) : list.includes(plain(actual));
      }
      if (op === '$regex') return new RegExp(arg).test(String(actual));
      if (op === '$gte') return actual >= arg;
      if (op === '$lte') return actual <= arg;
      throw new Error(`fakeDb: unsupported operator ${op}`);
    });
  }
  if (Array.isArray(actual)) return actual.map(plain).includes(plain(expected));
  return plain(actual) === plain(expected);
}

const matches = (doc: any, query: any = {}): boolean =>
  Object.entries(query).every(([key, value]: [string, any]) =>
    key === '$or' ? value.some((q: any) => matches(doc, q)) : matchesValue(doc[key], value)
  );

function apply(doc: any, update: any, inserting = false): void {
  Object.assign(doc, update.$set);
  if (inserting) Object.assign(doc, update.$setOnInsert);
  for (const [k, v] of Object.entries(update.$inc || {})) doc[k] = (doc[k] || 0) + (v as number);
  for (const [k, v] of Object.entries(update.$push || {})) doc[k] = [...(doc[k] || []), v];
}

class FakeCollection {
  docs: any[] = [];

  async findOne(query: any) {
    const found = this.docs.find((d) => matches(d, query));
    return found ? { ...found } : null;
  }
  find(query: any = {}) {
    let rows = this.docs.filter((d) => matches(d, query)).map((d) => ({ ...d }));
    const cursor = {
      sort: (spec: Record<string, 1 | -1>) => {
        rows.sort((a, b) => {
          for (const [k, dir] of Object.entries(spec)) {
            if (a[k] !== b[k]) return (a[k] ?? '') > (b[k] ?? '') ? dir : -dir;
          }
          return 0;
        });
        return cursor;
      },
      skip: (n: number) => ((rows = rows.slice(n)), cursor),
      limit: (n: number) => ((rows = rows.slice(0, n)), cursor),
      collation: () => cursor,
      toArray: async () => rows,
    };
    return cursor;
  }
  async insertOne(doc: any) {
    const _id = doc._id ?? new ObjectId();
    this.docs.push({ ...doc, _id });
    return { insertedId: _id };
  }
  async updateOne(query: any, update: any, options: any = {}) {
    const doc = this.docs.find((d) => matches(d, query));
    if (doc) {
      apply(doc, update);
      return { matchedCount: 1, modifiedCount: 1 };
    }
    if (options.upsert) {
      const created = { _id: new ObjectId(), ...query };
      apply(created, update, true);
      this.docs.push(created);
    }
    return { matchedCount: 0, modifiedCount: 0 };
  }
  async updateMany(query: any, update: any) {
    const hits = this.docs.filter((d) => matches(d, query));
    hits.forEach((d) => apply(d, update));
    return { matchedCount: hits.length, modifiedCount: hits.length };
  }
  async deleteMany(query: any) {
    const before = this.docs.length;
    this.docs = this.docs.filter((d) => !matches(d, query));
    return { deletedCount: before - this.docs.length };
  }
  async deleteOne(query: any) {
    const i = this.docs.findIndex((d) => matches(d, query));
    if (i >= 0) this.docs.splice(i, 1);
    return { deletedCount: i >= 0 ? 1 : 0 };
  }
  async countDocuments(query: any) {
    return this.docs.filter((d) => matches(d, query)).length;
  }
}

export class FakeDb {
  private collections: Record<string, FakeCollection> = {};
  collection(name: string): any {
    return (this.collections[name] ??= new FakeCollection());
  }
  async command() {
    return { ok: 1 };
  }
}
