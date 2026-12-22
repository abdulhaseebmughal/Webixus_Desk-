import type { ServerResponse } from 'node:http';
import type { ApiRequest } from './_http.js';
import { sendJson } from './_http.js';
import { getMongoDb, getMongoDbName, isMongoConfigured } from './_mongo.js';

export default async function handler(req: ApiRequest, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    return;
  }

  if (!isMongoConfigured()) {
    sendJson(res, 200, {
      ok: true,
      configured: false,
      connected: false,
      database: getMongoDbName(),
    });
    return;
  }

  try {
    const db = await getMongoDb();
    if (!db) {
      sendJson(res, 200, {
        ok: true,
        configured: false,
        connected: false,
        database: getMongoDbName(),
      });
      return;
    }

    await db.command({ ping: 1 });
    sendJson(res, 200, {
      ok: true,
      configured: true,
      connected: true,
      database: getMongoDbName(),
    });
  } catch (err) {
    sendJson(res, 503, {
      ok: false,
      configured: true,
      connected: false,
      database: getMongoDbName(),
      error: (err as Error).message,
    });
  }
}
