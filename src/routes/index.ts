import express from 'express';
import withdrawalRoutes from './withdrawal.routes.js';
import healthRoutes from './health.routes.js';

const router = express.Router();

router.use('/health', healthRoutes);
router.use('/api/v1', withdrawalRoutes);

export default router;
