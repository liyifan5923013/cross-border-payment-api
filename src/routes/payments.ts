import express from 'express';
import { PaymentService } from '../services/paymentService';
import { validatePaymentRequest, validateFeeEstimate } from '../middleware/validation';
import { logger } from '../utils/logger';

const router = express.Router();

// Create a new payment
router.post('/', validatePaymentRequest, async (req, res) => {
  try {
    const payment = await PaymentService.createPayment(req.body);
    res.status(201).json({
      success: true,
      data: payment
    });
  } catch (error) {
    logger.error('Error creating payment:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get payment by ID
router.get('/:id', async (req, res) => {
  try {
    const payment = await PaymentService.getPayment(req.params.id);
    if (!payment) {
      return res.status(404).json({
        success: false,
        error: 'Payment not found'
      });
    }
    res.json({
      success: true,
      data: payment
    });
  } catch (error) {
    logger.error('Error getting payment:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get all payments
router.get('/', async (req, res) => {
  try {
    const payments = await PaymentService.getAllPayments();
    res.json({
      success: true,
      data: payments
    });
  } catch (error) {
    logger.error('Error getting payments:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// Get fee estimate
router.get('/estimate/fees', validateFeeEstimate, async (req, res) => {
  try {
    const { amount, sourceCurrency, destinationCurrency, recipientCountry } = req.query;
    
    const estimate = await PaymentService.getFeeEstimate(
      Number(amount),
      sourceCurrency as any,
      destinationCurrency as any,
      recipientCountry as string
    );
    
    res.json({
      success: true,
      data: estimate
    });
  } catch (error) {
    logger.error('Error getting fee estimate:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

export default router;
