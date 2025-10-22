import express from 'express';
import { WebhookService } from '../services/webhookService';
import { logger } from '../utils/logger';

const router = express.Router();

// Register webhook endpoint
router.post('/register', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) {
      return res.status(400).json({
        success: false,
        error: 'URL is required'
      });
    }

    WebhookService.registerWebhookEndpoint(url);
    res.json({
      success: true,
      message: 'Webhook endpoint registered successfully'
    });
  } catch (error) {
    logger.error('Error registering webhook:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get registered webhook endpoints
router.get('/endpoints', async (req, res) => {
  try {
    const endpoints = WebhookService.getWebhookEndpoints();
    res.json({
      success: true,
      data: endpoints
    });
  } catch (error) {
    logger.error('Error getting webhook endpoints:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

export default router;
