import type { ServerResponse } from 'node:http';
import { isAuthorized } from './_auth.js';
import { readJsonBody, sendJson, type ApiRequest } from './_http.js';
import { getMongoDb, getMongoDbName, isMongoConfigured } from './_mongo.js';
import {
  loadDeskStateFromMongo,
  saveDeskStateToMongo,
  validateIncomingAppState,
} from './_store.js';

export default async function handler(req: ApiRequest, res: ServerResponse): Promise<void> {
  if (!isMongoConfigured()) {
    sendJson(res, 200, {
      configured: false,
      locked: false,
      database: getMongoDbName(),
    });
    return;
  }

  if (!isAuthorized(req)) {
    sendJson(res, 401, {
      configured: true,
      locked: true,
    });
    return;
  }

  try {
    const db = await getMongoDb();
    if (!db) {
      sendJson(res, 200, {
        configured: false,
        locked: false,
        database: getMongoDbName(),
      });
      return;
    }

    if (req.method === 'GET') {
      const state = await loadDeskStateFromMongo(db);
      sendJson(res, 200, {
        configured: true,
        locked: false,
        database: getMongoDbName(),
        state,
      });
      return;
    }

    if (req.method === 'PUT') {
      const body = await readJsonBody(req);
      const rawState =
        body && typeof body === 'object' && 'state' in body ? body.state : body;
      const validated = validateIncomingAppState(rawState);

      if (!validated) {
        sendJson(res, 400, { ok: false, error: 'Invalid state payload' });
        return;
      }

      const updatedAt = await saveDeskStateToMongo(db, validated);
      sendJson(res, 200, {
        ok: true,
        configured: true,
        database: getMongoDbName(),
        updatedAt,
      });
      return;
    }

    sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  } catch (err) {
    console.error('[mongo] /api/desk error:', (err as Error).message);
    sendJson(res, 503, {
      ok: false,
      configured: true,
      error: 'Could not connect to MongoDB',
    });
  }
}
