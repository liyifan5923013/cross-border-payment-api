import { v4 as uuidv4 } from 'uuid';
import { Payment, PaymentRequest, PaymentStatus, Currency } from '../types/payment';
import { FeeEngine } from './feeEngine';
import { OnrampService } from './onrampService';
import { OfframpService } from './offrampService';
import { DatabaseService } from './database';
import { WebhookService } from './webhookService';
import { logger } from '../utils/logger';

export class PaymentService {
  public static async createPayment(request: PaymentRequest): Promise<Payment> {
    // Check for existing payment with same idempotency key
    const existingPayment = await DatabaseService.getPaymentByIdempotencyKey(
      request.idempotencyKey
    );
    
    if (existingPayment) {
      logger.info(`Returning existing payment for idempotency key: ${request.idempotencyKey}`);
      return existingPayment;
    }

    // Calculate fees
    const fees = FeeEngine.calculateFees(
      request.amount,
      request.sourceCurrency,
      request.destinationCurrency,
      request.recipientDetails.country
    );

    // Get exchange rate
    const exchangeRate = OfframpService.getExchangeRate(request.destinationCurrency);

    // Create payment record
    const payment: Payment = {
      id: uuidv4(),
      idempotencyKey: request.idempotencyKey,
      status: PaymentStatus.PENDING,
      amount: request.amount,
      sourceCurrency: request.sourceCurrency,
      destinationCurrency: request.destinationCurrency,
      exchangeRate,
      fees,
      recipientDetails: request.recipientDetails,
      createdAt: new Date(),
      updatedAt: new Date(),
      metadata: request.metadata
    };

    // Save to database
    await DatabaseService.savePayment(payment);

    // Send webhook event
    await WebhookService.sendEvent('payment.created', payment.id, {
      payment: payment,
      estimatedDelivery: FeeEngine.getEstimatedDeliveryTime(
        request.destinationCurrency,
        request.recipientDetails.country
      )
    });

    // Start async processing
    this.processPaymentAsync(payment.id);

    logger.info(`Payment created: ${payment.id}`);
    return payment;
  }

  private static async processPaymentAsync(paymentId: string): Promise<void> {
    try {
      const payment = await DatabaseService.getPayment(paymentId);
      if (!payment) {
        logger.error(`Payment not found: ${paymentId}`);
        return;
      }

      // Update status to processing
      payment.status = PaymentStatus.PROCESSING;
      payment.updatedAt = new Date();
      await DatabaseService.savePayment(payment);
      await WebhookService.sendEvent('payment.processing', paymentId, { payment });

      // Step 1: Onramp (USD -> USDC)
      logger.info(`Starting onramp for payment: ${paymentId}`);
      const onrampTransaction = await OnrampService.processUSDToUSDC(
        payment.amount,
        paymentId
      );
      
      payment.onrampTransactionId = onrampTransaction.id;
      await DatabaseService.savePayment(payment);

      // Wait for onramp completion
      await this.waitForOnrampCompletion(onrampTransaction.id, paymentId);

      // Step 2: Offramp (USDC -> destination currency)
      logger.info(`Starting offramp for payment: ${paymentId}`);
      const offrampTransaction = await OfframpService.processUSDCToCurrency(
        onrampTransaction.usdcAmount,
        payment.destinationCurrency,
        payment.recipientDetails,
        paymentId
      );

      payment.offrampTransactionId = offrampTransaction.id;
      await DatabaseService.savePayment(payment);

      // Wait for offramp completion
      await this.waitForOfframpCompletion(offrampTransaction.id, paymentId);

    } catch (error) {
      logger.error(`Error processing payment ${paymentId}:`, error);
      await this.markPaymentAsFailed(paymentId, error as Error);
    }
  }

  private static async waitForOnrampCompletion(
    transactionId: string, 
    paymentId: string
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const checkStatus = async () => {
        const transaction = OnrampService.getTransaction(transactionId);
        if (!transaction) {
          reject(new Error(`Onramp transaction not found: ${transactionId}`));
          return;
        }

        if (transaction.status === 'completed') {
          logger.info(`Onramp completed for payment: ${paymentId}`);
          await WebhookService.sendEvent('payment.onramp_completed', paymentId, {
            transactionId,
            usdcAmount: transaction.usdcAmount
          });
          resolve();
        } else if (transaction.status === 'failed') {
          reject(new Error(`Onramp failed for transaction: ${transactionId}`));
        } else {
          // Check again in 1 second
          setTimeout(checkStatus, 1000);
        }
      };

      checkStatus();
    });
  }

  private static async waitForOfframpCompletion(
    transactionId: string, 
    paymentId: string
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const checkStatus = async () => {
        const transaction = OfframpService.getTransaction(transactionId);
        if (!transaction) {
          reject(new Error(`Offramp transaction not found: ${transactionId}`));
          return;
        }

        if (transaction.status === 'completed') {
          logger.info(`Offramp completed for payment: ${paymentId}`);
          await this.markPaymentAsCompleted(paymentId);
          resolve();
        } else if (transaction.status === 'failed') {
          reject(new Error(`Offramp failed for transaction: ${transactionId}`));
        } else {
          // Check again in 1 second
          setTimeout(checkStatus, 1000);
        }
      };

      checkStatus();
    });
  }

  private static async markPaymentAsCompleted(paymentId: string): Promise<void> {
    const payment = await DatabaseService.getPayment(paymentId);
    if (!payment) return;

    payment.status = PaymentStatus.COMPLETED;
    payment.completedAt = new Date();
    payment.updatedAt = new Date();
    
    await DatabaseService.savePayment(payment);
    await WebhookService.sendEvent('payment.completed', paymentId, { payment });
    
    logger.info(`Payment completed: ${paymentId}`);
  }

  private static async markPaymentAsFailed(paymentId: string, error: Error): Promise<void> {
    const payment = await DatabaseService.getPayment(paymentId);
    if (!payment) return;

    payment.status = PaymentStatus.FAILED;
    payment.updatedAt = new Date();
    
    await DatabaseService.savePayment(payment);
    await WebhookService.sendEvent('payment.failed', paymentId, { 
      payment, 
      error: error.message 
    });
    
    logger.error(`Payment failed: ${paymentId} - ${error.message}`);
  }

  public static async getPayment(id: string): Promise<Payment | null> {
    return DatabaseService.getPayment(id);
  }

  public static async getAllPayments(): Promise<Payment[]> {
    return DatabaseService.getAllPayments();
  }

  public static async getFeeEstimate(
    amount: number,
    sourceCurrency: Currency,
    destinationCurrency: Currency,
    recipientCountry: string
  ) {
    const fees = FeeEngine.calculateFees(amount, sourceCurrency, destinationCurrency, recipientCountry);
    const exchangeRate = OfframpService.getExchangeRate(destinationCurrency);
    const estimatedDelivery = FeeEngine.getEstimatedDeliveryTime(destinationCurrency, recipientCountry);

    return {
      fees,
      exchangeRate,
      estimatedDelivery,
      totalAmount: amount + fees.totalFee,
      destinationAmount: (amount - fees.totalFee) * exchangeRate
    };
  }
}
