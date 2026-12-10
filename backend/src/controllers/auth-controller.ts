import type { RequestHandler } from 'express';

import { AuthService } from '../services/auth-service.js';
import type { LoginInput, RegisterInput } from '../schemas/auth.js';

/**
 * Translates HTTP to the auth service and back. No business rules live here.
 *
 * The bodies are cast because `validateBody` has already parsed them against the
 * matching schema — the route guarantees it.
 *
 * Express 5 forwards a rejected promise to the error middleware on its own, so these
 * handlers need no try/catch.
 */
export class AuthController {
  constructor(private readonly service: AuthService = new AuthService()) {}

  register: RequestHandler = async (req, res) => {
    const result = await this.service.register(req.body as RegisterInput);

    res.status(201).json(result);
  };

  login: RequestHandler = async (req, res) => {
    const result = await this.service.login(req.body as LoginInput);

    res.status(200).json(result);
  };
}
