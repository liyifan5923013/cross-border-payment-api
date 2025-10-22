import { v4 as uuidv4 } from 'uuid';
import { Currency, RecipientDetails } from '../types/payment';
import { logger } from '../utils/logger';

export interface OfframpTransaction {
  id: string;
  usdcAmount: number;
  destinationCurrency: Currency;
  destinationAmount: number;
  recipient: RecipientDetails;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  createdAt: Date;
  completedAt?: Date;
  exchangeRate: number;
}

export class OfframpService {
  private static transactions: Map<string, OfframpTransaction> = new Map();
  
  // Mock exchange rates (in production, fetch from real API)
  private static readonly EXCHANGE_RATES: Record<Currency, number> = {
    [Currency.USD]: 1.0,
    [Currency.EUR]: 0.85,
    [Currency.GBP]: 0.73,
    [Currency.JPY]: 110.0,
    [Currency.CAD]: 1.25,
    [Currency.AUD]: 1.35,
    [Currency.USDC]: 1.0
  };

  public static async processUSDCToCurrency(
    usdcAmount: number,
    destinationCurrency: Currency,
    recipient: RecipientDetails,
    paymentId: string
  ): Promise<OfframpTransaction> {
    const transactionId = uuidv4();
    const exchangeRate = this.EXCHANGE_RATES[destinationCurrency];
    const destinationAmount = usdcAmount * exchangeRate;

    const transaction: OfframpTransaction = {
      id: transactionId,
      usdcAmount,
      destinationCurrency,
      destinationAmount: Math.round(destinationAmount * 100) / 100,
      recipient,
      status: 'pending',
      createdAt: new Date(),
      exchangeRate
    };

    this.transactions.set(transactionId, transaction);
    
    logger.info(`Offramp transaction created: ${transactionId} for payment ${paymentId}`);

    // Simulate async processing with multiple stages
    setTimeout(() => {
      this.updateTransactionStatus(transactionId, 'processing');
    }, Math.random() * 2000 + 500);

    setTimeout(() => {
      this.completeTransaction(transactionId);
    }, Math.random() * 5000 + 3000); // 3-8 seconds

    return transaction;
  }

  private static updateTransactionStatus(
    transactionId: string, 
    status: OfframpTransaction['status']
  ): void {
    const transaction = this.transactions.get(transactionId);
    if (!transaction) return;

    transaction.status = status;
    this.transactions.set(transactionId, transaction);
    
    logger.info(`Offramp transaction ${transactionId} status updated to ${status}`);
  }

  private static completeTransaction(transactionId: string): void {
    const transaction = this.transactions.get(transactionId);
    if (!transaction) return;

    // 92% success rate simulation
    const isSuccess = Math.random() > 0.08;

    transaction.status = isSuccess ? 'completed' : 'failed';
    transaction.completedAt = new Date();

    this.transactions.set(transactionId, transaction);
    
    logger.info(`Offramp transaction ${transactionId} ${transaction.status}`);
  }

  public static getTransaction(transactionId: string): OfframpTransaction | undefined {
    return this.transactions.get(transactionId);
  }

  public static getExchangeRate(currency: Currency): number {
    return this.EXCHANGE_RATES[currency];
  }

  public static getAllTransactions(): OfframpTransaction[] {
    return Array.from(this.transactions.values());
  }
}
