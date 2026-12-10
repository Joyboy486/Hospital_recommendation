import { Router } from 'express';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import {
  clearUserSearchHistory,
  getUserSearchHistory,
  updateHistoryPreference,
} from '../services/authService';

export const profileRouter = Router();

profileRouter.get('/history', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const history = await getUserSearchHistory(req.user!.id);
    res.json({ history });
  } catch {
    res.status(500).json({ error: 'Unable to load search history.' });
  }
});

profileRouter.delete('/history', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    await clearUserSearchHistory(req.user!.id);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Unable to clear search history.' });
  }
});

profileRouter.patch('/preferences', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const saveSearchHistory = Boolean(req.body?.saveSearchHistory);
    const updatedUser = await updateHistoryPreference(req.user!.id, saveSearchHistory);
    if (!updatedUser) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }
    res.json({ user: updatedUser });
  } catch {
    res.status(500).json({ error: 'Unable to update privacy preferences.' });
  }
});
