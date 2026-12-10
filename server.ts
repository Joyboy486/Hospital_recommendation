import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDatabase, isDatabaseConnected } from './server/config/database';
import { authRouter } from './server/routes/authRoutes';
import { healthRouter } from './server/routes/healthRoutes';
import { locationRouter } from './server/routes/locationRoutes';
import { hospitalRouter } from './server/routes/hospitalRoutes';
import { profileRouter } from './server/routes/profileRoutes';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  await connectDatabase();

  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  
  // CORS configuration
  const allowedOrigins = [
    'https://hospital-recommendation.vercel.app',
  ];

  app.use((req, res, next) => {
    const origin = req.headers.origin;

    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
    }

    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization',
    );
    res.setHeader('Vary', 'Origin');

    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }

    next();
  });

  app.use(express.json({ limit: '1mb' }));

  // Basic security response headers (no X-Frame-Options to preserve iframe compatibility)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Health check endpoint
  app.get('/api/status', (_req, res) => {
    res.json({
      ok: true,
      databaseMode: isDatabaseConnected() ? 'mongodb' : 'prototype-memory',
      hospitalProvider: process.env.GOOGLE_PLACES_API_KEY?.trim()
        ? 'Google Places'
        : 'OpenStreetMap',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  // Modular API routes
  app.use('/api/auth', authRouter);
  app.use('/api/health', healthRouter);
  app.use('/api/locations', locationRouter);
  app.use('/api/hospitals', hospitalRouter);
  app.use('/api/profile', profileRouter);

  // Unknown API route handler
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[server] AI Hospital Recommendation System running on http://localhost:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('[server] Fatal startup error:', error);
  process.exit(1);
});
