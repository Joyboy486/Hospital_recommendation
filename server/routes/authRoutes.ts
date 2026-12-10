import { Router } from 'express';
import {
  authenticateUser,
  registerUser,
  revokeSessionToken,
} from '../services/authService';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import {
  validateEmail,
  validateRegistrationInput,
  validateSignInInput,
} from '../../src/utils/triage';

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  try {
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName : '';
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : password;

    const validation = validateRegistrationInput(fullName, email, password, confirmPassword);
    if (!validation.valid) {
      const firstError = Object.values(validation.errors)[0] || 'Invalid registration fields.';
      res.status(400).json({ error: firstError, fieldErrors: validation.errors });
      return;
    }

    const result = await registerUser(fullName, email, password);
    res.status(201).json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to create account.';
    const status = message.includes('already exists') ? 409 : 500;
    res.status(status).json({ error: message });
  }
});

authRouter.post('/login', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const validation = validateSignInInput(email, password);
    if (!validation.valid) {
      const firstError = Object.values(validation.errors)[0] || 'Invalid sign-in details.';
      res.status(400).json({ error: firstError, fieldErrors: validation.errors });
      return;
    }

    const result = await authenticateUser(email, password);
    if (!result) {
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }

    res.json(result);
  } catch {
    res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
  }
});

authRouter.post('/logout', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.authToken) {
    revokeSessionToken(req.authToken);
  }
  res.json({ success: true });
});

authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

authRouter.post('/forgot-password', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  if (!validateEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  // Always return a generic response to prevent account enumeration
  res.json({
    message:
      'If an account exists for that email address, password reset instructions have been prepared. For prototype testing, you can sign in with the demo account or create a new account.',
  });
});
