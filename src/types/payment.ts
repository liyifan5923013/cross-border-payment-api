export enum PaymentStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled'
}

export enum Currency {
  USD = 'USD',
  EUR = 'EUR',
  GBP = 'GBP',
  JPY = 'JPY',
  CAD = 'CAD',
  AUD = 'AUD',
  USDC = 'USDC'
}

export interface PaymentRequest {
  idempotencyKey: string;
  amount: number;
  sourceCurrency: Currency;
  destinationCurrency: Currency;
  recipientDetails: RecipientDetails;
  metadata?: Record<string, any>;
}

export interface RecipientDetails {
  name: string;
  email: string;
  country: string;
  bankAccount?: BankAccount;
  walletAddress?: string;
}

export interface BankAccount {
  accountNumber: string;
  routingNumber: string;
  bankName: string;
}

export interface Payment {
  id: string;
  idempotencyKey: string;
  status: PaymentStatus;
  amount: number;
  sourceCurrency: Currency;
  destinationCurrency: Currency;
  exchangeRate: number;
  fees: FeeBreakdown;
  recipientDetails: RecipientDetails;
  onrampTransactionId?: string;
  offrampTransactionId?: string;
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
  metadata?: Record<string, any>;
}

export interface FeeBreakdown {
  onrampFee: number;
  offrampFee: number;
  networkFee: number;
  exchangeFee: number;
  totalFee: number;
}

export interface WebhookEvent {
  id: string;
  type: string;
  paymentId: string;
  data: any;
  timestamp: Date;
}
