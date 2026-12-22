import type { ServerResponse } from 'node:http';
import {
  buildClearSessionCookie,
  buildSessionCookie,
  isAuthRequired,
  isAuthorized,
  verifyPasscode,
} from './_auth.js';
import { readJsonBody, sendJson, type ApiRequest } from './_http.js';

export default async function handler(req: ApiRequest, res: ServerResponse): Promise<void> {
  if (req.method === 'GET') {
    sendJson(res, 200, {
      authRequired: isAuthRequired(),
      authenticated: isAuthorized(req),
    });
    return;
  }

  if (req.method === 'POST') {
    if (!isAuthRequired()) {
      sendJson(res, 200, { ok: true, authenticated: true });
      return;
    }

    try {
      const body = await readJsonBody(req);
      const password =
        body && typeof body === 'object' && 'password' in body && typeof body.password === 'string'
          ? body.password
          : '';

      if (!verifyPasscode(password)) {
        sendJson(res, 401, { ok: false, error: 'Wrong passcode' });
        return;
      }

      res.setHeader('Set-Cookie', buildSessionCookie(req));
      sendJson(res, 200, { ok: true, authenticated: true });
    } catch {
      sendJson(res, 400, { ok: false, error: 'Invalid request' });
    }
    return;
  }

  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', buildClearSessionCookie());
    sendJson(res, 200, { ok: true, authenticated: false });
    return;
  }

  sendJson(res, 405, { ok: false, error: 'Method not allowed' });
}
