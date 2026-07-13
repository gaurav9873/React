import type { Request, Response } from 'express';
import { requireUser } from '../../middleware/authenticate.ts';
import { AppError } from '../../middleware/errorHandler.ts';
import { getBody } from '../../middleware/validate.ts';
import type { ApiSuccess, AuthResponse, User } from '../../types/api.ts';
import type { LoginInput, RegisterInput, UpdateProfileInput } from './auth.schema.ts';
import * as authService from './auth.service.ts';
import {
  clearRefreshCookieOptions,
  REFRESH_COOKIE_NAME,
  refreshCookieOptions,
} from './auth.tokens.ts';

/**
 * Controllers do three things and nothing else: pull already-validated input off the
 * request, call a service, and shape the HTTP response. No SQL, no business rules — that
 * keeps the services testable without an HTTP layer, and keeps this file readable.
 *
 * The refresh cookie is written *here* rather than in the service, because "we transport
 * this credential as a cookie" is a delivery-mechanism decision, not a domain rule. The
 * service just returns "here is a session"; swapping cookies for something else would not
 * touch it.
 */

function sendSession(res: Response, session: { auth: AuthResponse; refreshToken: string }): void {
  res.cookie(REFRESH_COOKIE_NAME, session.refreshToken, refreshCookieOptions());
  const body: ApiSuccess<AuthResponse> = { data: session.auth };
  res.json(body);
}

export async function register(req: Request, res: Response): Promise<void> {
  const session = await authService.register(getBody<RegisterInput>(req));
  res.status(201);
  sendSession(res, session);
}

export async function login(req: Request, res: Response): Promise<void> {
  const session = await authService.login(getBody<LoginInput>(req));
  sendSession(res, session);
}

export async function refresh(req: Request, res: Response): Promise<void> {
  // The token comes from the cookie, never from the body. If we accepted it in the body,
  // the `httpOnly` protection would be pointless — we would be inviting JavaScript to read
  // and forward the very credential we hid from it.
  const token: unknown = req.cookies?.[REFRESH_COOKIE_NAME];
  const session = await authService.refresh(typeof token === 'string' ? token : undefined);
  sendSession(res, session);
}

export async function logout(req: Request, res: Response): Promise<void> {
  const token: unknown = req.cookies?.[REFRESH_COOKIE_NAME];
  await authService.logout(typeof token === 'string' ? token : undefined);
  res.clearCookie(REFRESH_COOKIE_NAME, clearRefreshCookieOptions());
  res.json({ data: { success: true } } satisfies ApiSuccess<{ success: boolean }>);
}

export async function me(req: Request, res: Response): Promise<void> {
  const { id } = requireUser(req);

  // Re-read from the database rather than reconstructing the user from the JWT claims: the
  // token was minted up to 15 minutes ago, and a role change or a profile edit since then
  // must be reflected. The token proves *who* you are; it is not a cache of your record.
  const user = await authService.findUserById(id);
  if (!user) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Your account no longer exists.');
  }

  res.json({ data: user } satisfies ApiSuccess<User>);
}

export async function updateMe(req: Request, res: Response): Promise<void> {
  // The id comes from the verified token, NOT from the body. See the note on the service.
  const { id } = requireUser(req);

  const user = await authService.updateProfile(id, getBody<UpdateProfileInput>(req));
  res.json({ data: user } satisfies ApiSuccess<User>);
}
