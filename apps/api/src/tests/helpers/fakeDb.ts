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
      if (op === '$lt') return actual < arg;
      throw new Error(`fakeDb: unsupported operator ${op}`);
    });
  }
  if (Array.isArray(actual)) return actual.map(plain).includes(plain(expected));
  return plain(actual) === plain(expected);
}

/** Reads "a.b", looking inside every element when it meets an array. */
function valueAt(doc: any, path: string): any {
  return path.split('.').reduce((at, key) => (Array.isArray(at) ? at.map((item) => item?.[key]) : at?.[key]), doc);
}

const matches = (doc: any, query: any = {}): boolean =>
  Object.entries(query).every(([key, value]: [string, any]) =>
    key === '$or' ? value.some((q: any) => matches(doc, q)) : matchesValue(valueAt(doc, key), value)
  );

/** Writes "a.b", or "list.$[name].b" for the elements that arrayFilters selects. */
function setAt(doc: any, [key, ...rest]: string[], value: any, arrayFilters: any[]): void {
  const name = /^\$\[(\w+)\]$/.exec(key)?.[1];
  if (name) {
    const filter = arrayFilters.find((f) => Object.keys(f).every((k) => k.startsWith(`${name}.`)));
    if (!filter) throw new Error(`fakeDb: no array filter for ${name}`);
    const query = Object.fromEntries(Object.entries(filter).map(([k, v]) => [k.slice(name.length + 1), v]));
    for (const item of doc) if (matches(item, query)) setAt(item, rest, value, arrayFilters);
  } else if (rest.length === 0) doc[key] = value;
  else setAt((doc[key] ??= {}), rest, value, arrayFilters);
}

function apply(doc: any, update: any, inserting = false, arrayFilters: any[] = []): void {
  for (const [path, value] of Object.entries(update.$set || {})) setAt(doc, path.split('.'), value, arrayFilters);
  if (inserting) Object.assign(doc, update.$setOnInsert);
  for (const k of Object.keys(update.$unset || {})) delete doc[k];
  for (const [k, v] of Object.entries(update.$inc || {})) doc[k] = (doc[k] || 0) + (v as number);
  for (const [k, v] of Object.entries(update.$push || {})) doc[k] = [...(doc[k] || []), v];
}

/** The unique indexes that the API relies on. */
const UNIQUE: Record<string, string[]> = {
  dailyReports: ['orgId', 'studentId', 'dateKey'],
  monthlyPlans: ['orgId', 'studentId', 'monthKey'],
  monthlyOutcomes: ['orgId', 'studentId', 'monthKey'],
  notifications: ['orgId', 'recipientId', 'idempotencyKey'],
};

class FakeCollection {
  docs: any[] = [];
  constructor(private name: string) {}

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
    const unique = UNIQUE[this.name];
    if (unique?.every((key) => doc[key] !== undefined) && this.docs.some((d) => unique.every((key) => d[key] === doc[key]))) {
      throw Object.assign(new Error('E11000 duplicate key error'), { code: 11000 });
    }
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
  async updateMany(query: any, update: any, options: any = {}) {
    const hits = this.docs.filter((d) => matches(d, query));
    hits.forEach((d) => apply(d, update, false, options.arrayFilters));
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
  collections: Record<string, FakeCollection> = {};
  collection(name: string): any {
    return (this.collections[name] ??= new FakeCollection(name));
  }
  async command() {
    return { ok: 1 };
  }
}
