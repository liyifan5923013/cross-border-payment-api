import { v4 as uuidv4 } from 'uuid';
import { Currency } from '../types/payment';
import { logger } from '../utils/logger';

export interface OnrampTransaction {
  id: string;
  amount: number;
  currency: Currency;
  status: 'pending' | 'completed' | 'failed';
  usdcAmount: number;
  createdAt: Date;
  completedAt?: Date;
}

export class OnrampService {
  private static readonly USDC_EXCHANGE_RATE = 0.9995; // Slight spread
  private static transactions: Map<string, OnrampTransaction> = new Map();

  public static async processUSDToUSDC(
    amount: number,
    paymentId: string
  ): Promise<OnrampTransaction> {
    const transactionId = uuidv4();
    const usdcAmount = amount * this.USDC_EXCHANGE_RATE;

    const transaction: OnrampTransaction = {
      id: transactionId,
      amount,
      currency: Currency.USD,
      status: 'pending',
      usdcAmount,
      createdAt: new Date()
    };

    this.transactions.set(transactionId, transaction);
    
    logger.info(`Onramp transaction created: ${transactionId} for payment ${paymentId}`);

    // Simulate async processing
    setTimeout(() => {
      this.completeTransaction(transactionId);
    }, Math.random() * 3000 + 1000); // 1-4 seconds

    return transaction;
  }

  private static completeTransaction(transactionId: string): void {
    const transaction = this.transactions.get(transactionId);
    if (!transaction) return;

    // 95% success rate simulation
    const isSuccess = Math.random() > 0.05;

    transaction.status = isSuccess ? 'completed' : 'failed';
    transaction.completedAt = new Date();

    this.transactions.set(transactionId, transaction);
    
    logger.info(`Onramp transaction ${transactionId} ${transaction.status}`);
  }

  public static getTransaction(transactionId: string): OnrampTransaction | undefined {
    return this.transactions.get(transactionId);
  }

  public static getAllTransactions(): OnrampTransaction[] {
    return Array.from(this.transactions.values());
  }
}
