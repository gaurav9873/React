import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.ts';
import { authenticate } from '../../middleware/authenticate.ts';
import { validate } from '../../middleware/validate.ts';
import * as controller from './auth.controller.ts';
import { loginSchema, registerSchema, updateProfileSchema } from './auth.schema.ts';

export const authRouter: Router = Router();

authRouter.post('/register', validate({ body: registerSchema }), asyncHandler(controller.register));
authRouter.post('/login', validate({ body: loginSchema }), asyncHandler(controller.login));

// No `authenticate` on /refresh — by definition the access token is expired by the time the
// client gets here. The refresh *cookie* is the credential, and the service verifies it.
authRouter.post('/refresh', asyncHandler(controller.refresh));

// No `authenticate` on /logout either: a user whose access token has already expired must
// still be able to log out (and have their refresh token revoked). Requiring a valid access
// token here would leave dead sessions alive in the database.
authRouter.post('/logout', asyncHandler(controller.logout));

authRouter.get('/me', authenticate, asyncHandler(controller.me));

// PATCH, not PUT: the client sends only the fields it is changing (just `avatarUrl`, say),
// and the untouched ones keep their values. A PUT would mean "replace the whole resource",
// so omitting `name` should blank it — which is never what a profile form intends.
//
// `authenticate` runs BEFORE `validate` on purpose: an unauthenticated request should be
// rejected with a 401 without our even parsing its body. Validating first would burn work
// on a request we were always going to refuse, and would leak the shape of our schema (via
// the 422 field errors) to someone with no business seeing it.
authRouter.patch(
  '/me',
  authenticate,
  validate({ body: updateProfileSchema }),
  asyncHandler(controller.updateMe),
);
