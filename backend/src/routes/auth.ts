import { Router } from 'express';

import { AuthController } from '../controllers/auth-controller.js';
import { validateBody } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../schemas/auth.js';

export const authRouter = Router();

const controller = new AuthController();

authRouter.post('/register', validateBody(registerSchema), controller.register);
authRouter.post('/login', validateBody(loginSchema), controller.login);
