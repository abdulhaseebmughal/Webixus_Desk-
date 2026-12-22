import { MongoClient, type Db } from 'mongodb';

const DEFAULT_DB_NAME = 'webixus_desk';

const globalForMongo = globalThis as unknown as {
  __webixusDeskMongoPromise?: Promise<MongoClient>;
  __webixusDeskMongoUri?: string;
};

export function getMongoUri(): string {
  return (process.env.MONGODB_URI ?? '').trim();
}

export function isMongoConfigured(): boolean {
  return getMongoUri().length > 0;
}

function extractDbNameFromUri(uri: string): string | null {
  try {
    const parsed = new URL(uri);
    const dbPath = parsed.pathname.replace(/^\/+/, '').trim();
    return dbPath || null;
  } catch {
    return null;
  }
}

export function getMongoDbName(): string {
  const explicit = (process.env.MONGODB_DB ?? '').trim();
  if (explicit) return explicit;
  const uri = getMongoUri();
  if (uri) {
    const fromUri = extractDbNameFromUri(uri);
    if (fromUri) return fromUri;
  }
  return DEFAULT_DB_NAME;
}

export async function getMongoDb(): Promise<Db | null> {
  const uri = getMongoUri();
  if (!uri) return null;

  if (!globalForMongo.__webixusDeskMongoPromise || globalForMongo.__webixusDeskMongoUri !== uri) {
    globalForMongo.__webixusDeskMongoUri = uri;
    globalForMongo.__webixusDeskMongoPromise = new MongoClient(uri, {
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 5,
    })
      .connect()
      .catch((err) => {
        globalForMongo.__webixusDeskMongoPromise = undefined;
        throw err;
      });
  }

  const client = await globalForMongo.__webixusDeskMongoPromise;
  return client.db(getMongoDbName());
}
