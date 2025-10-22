import Joi from 'joi';
import { Request, Response, NextFunction } from 'express';
import { Currency } from '../types/payment';

const paymentRequestSchema = Joi.object({
  idempotencyKey: Joi.string().required().min(1).max(255),
  amount: Joi.number().positive().max(1000000).required(),
  sourceCurrency: Joi.string().valid(...Object.values(Currency)).required(),
  destinationCurrency: Joi.string().valid(...Object.values(Currency)).required(),
  recipientDetails: Joi.object({
    name: Joi.string().required().min(1).max(255),
    email: Joi.string().email().required(),
    country: Joi.string().required().length(2),
    bankAccount: Joi.object({
      accountNumber: Joi.string().required(),
      routingNumber: Joi.string().required(),
      bankName: Joi.string().required()
    }).optional(),
    walletAddress: Joi.string().optional()
  }).required(),
  metadata: Joi.object().optional()
});

const feeEstimateSchema = Joi.object({
  amount: Joi.number().positive().max(1000000).required(),
  sourceCurrency: Joi.string().valid(...Object.values(Currency)).required(),
  destinationCurrency: Joi.string().valid(...Object.values(Currency)).required(),
  recipientCountry: Joi.string().required().length(2)
});

export const validatePaymentRequest = (
  req: Request, 
  res: Response, 
  next: NextFunction
) => {
  const { error } = paymentRequestSchema.validate(req.body);
  if (error) {
    return res.status(400).json({
      error: 'Validation failed',
      details: error.details.map(d => d.message)
    });
  }
  next();
};

export const validateFeeEstimate = (
  req: Request, 
  res: Response, 
  next: NextFunction
) => {
  const { error } = feeEstimateSchema.validate(req.query);
  if (error) {
    return res.status(400).json({
      error: 'Validation failed',
      details: error.details.map(d => d.message)
    });
  }
  next();
};
