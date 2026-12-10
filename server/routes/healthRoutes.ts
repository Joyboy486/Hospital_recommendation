import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { analyzeHealthConcern } from '../services/geminiService';

export const healthRouter = Router();

healthRouter.post('/analyze', requireAuth, async (req, res) => {
  try {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (!query || query.length < 5) {
      res.status(400).json({
        error: 'Please enter a clear description of your symptoms or health concern (at least 5 characters).',
      });
      return;
    }

    if (query.length > 2000) {
      res.status(400).json({
        error: 'Please keep your health description under 2,000 characters.',
      });
      return;
    }

    const analysis = await analyzeHealthConcern(query);
    res.json({ analysis });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Unable to analyze health concern at this time.';
    const status = message.includes('GEMINI_API_KEY') ? 503 : 502;
    res.status(status).json({ error: message });
  }
});
