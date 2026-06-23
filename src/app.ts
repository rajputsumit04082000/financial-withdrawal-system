import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import hpp from 'hpp';
import 'express-async-errors';

import routes from './routes/index.js';
import { globalErrorHandler } from './common/middleware/error.middleware.js';
import { NotFoundError } from './common/errors/index.js';

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX_REQUESTS = 100;          // per window per IP

const app = express();

// Security headers
app.use(helmet());
app.use(cors());
app.use(compression());
app.use(hpp());

// Rate limiting — applied to all /api routes
const limiter = rateLimit({
  windowMs: RATE_LIMIT_WINDOW_MS,
  max: RATE_LIMIT_MAX_REQUESTS,
});
app.use('/api', limiter);

// Body parsing — 10kb limit to prevent large payload attacks
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Routes
app.use('/', routes);

// 404 handler — must come after all routes
app.all('*', (req, _res, next) => {
  next(new NotFoundError(`Cannot find ${req.originalUrl} on this server`));
});

// Global error handler — must be last
app.use(globalErrorHandler);

export { app };
