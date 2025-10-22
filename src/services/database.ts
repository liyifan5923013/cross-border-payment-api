import sqlite3 from 'sqlite3';
import { Payment, PaymentStatus, WebhookEvent } from '../types/payment';
import { logger } from '../utils/logger';

export class DatabaseService {
  private static db: sqlite3.Database;

  public static async initialize(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(':memory:', (err) => {
        if (err) {
          logger.error('Error opening database:', err);
          reject(err);
          return;
        }
        
        logger.info('Connected to SQLite database');
        this.createTables().then(resolve).catch(reject);
      });
    });
  }

  private static async createTables(): Promise<void> {
    const createPaymentsTable = `
      CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY,
        idempotency_key TEXT UNIQUE NOT NULL,
        status TEXT NOT NULL,
        amount REAL NOT NULL,
        source_currency TEXT NOT NULL,
        destination_currency TEXT NOT NULL,
        exchange_rate REAL NOT NULL,
        fees TEXT NOT NULL,
        recipient_details TEXT NOT NULL,
        onramp_transaction_id TEXT,
        offramp_transaction_id TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        completed_at TEXT,
        metadata TEXT
      )
    `;

    const createWebhookEventsTable = `
      CREATE TABLE IF NOT EXISTS webhook_events (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        payment_id TEXT NOT NULL,
        data TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        FOREIGN KEY (payment_id) REFERENCES payments (id)
      )
    `;

    return new Promise((resolve, reject) => {
      this.db.serialize(() => {
        this.db.run(createPaymentsTable, (err) => {
          if (err) {
            logger.error('Error creating payments table:', err);
            reject(err);
            return;
          }
        });

        this.db.run(createWebhookEventsTable, (err) => {
          if (err) {
            logger.error('Error creating webhook_events table:', err);
            reject(err);
            return;
          }
          resolve();
        });
      });
    });
  }

  public static async savePayment(payment: Payment): Promise<void> {
    const query = `
      INSERT OR REPLACE INTO payments (
        id, idempotency_key, status, amount, source_currency, destination_currency,
        exchange_rate, fees, recipient_details, onramp_transaction_id, offramp_transaction_id,
        created_at, updated_at, completed_at, metadata
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    return new Promise((resolve, reject) => {
      this.db.run(query, [
        payment.id,
        payment.idempotencyKey,
        payment.status,
        payment.amount,
        payment.sourceCurrency,
        payment.destinationCurrency,
        payment.exchangeRate,
        JSON.stringify(payment.fees),
        JSON.stringify(payment.recipientDetails),
        payment.onrampTransactionId,
        payment.offrampTransactionId,
        payment.createdAt.toISOString(),
        payment.updatedAt.toISOString(),
        payment.completedAt?.toISOString(),
        payment.metadata ? JSON.stringify(payment.metadata) : null
      ], (err) => {
        if (err) {
          logger.error('Error saving payment:', err);
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  public static async getPayment(id: string): Promise<Payment | null> {
    const query = 'SELECT * FROM payments WHERE id = ?';

    return new Promise((resolve, reject) => {
      this.db.get(query, [id], (err, row: any) => {
        if (err) {
          logger.error('Error getting payment:', err);
          reject(err);
        } else if (!row) {
          resolve(null);
        } else {
          resolve(this.rowToPayment(row));
        }
      });
    });
  }

  public static async getPaymentByIdempotencyKey(key: string): Promise<Payment | null> {
    const query = 'SELECT * FROM payments WHERE idempotency_key = ?';

    return new Promise((resolve, reject) => {
      this.db.get(query, [key], (err, row: any) => {
        if (err) {
          logger.error('Error getting payment by idempotency key:', err);
          reject(err);
        } else if (!row) {
          resolve(null);
        } else {
          resolve(this.rowToPayment(row));
        }
      });
    });
  }

  public static async getAllPayments(): Promise<Payment[]> {
    const query = 'SELECT * FROM payments ORDER BY created_at DESC';

    return new Promise((resolve, reject) => {
      this.db.all(query, [], (err, rows: any[]) => {
        if (err) {
          logger.error('Error getting all payments:', err);
          reject(err);
        } else {
          resolve(rows.map(row => this.rowToPayment(row)));
        }
      });
    });
  }

  public static async saveWebhookEvent(event: WebhookEvent): Promise<void> {
    const query = `
      INSERT INTO webhook_events (id, type, payment_id, data, timestamp)
      VALUES (?, ?, ?, ?, ?)
    `;

    return new Promise((resolve, reject) => {
      this.db.run(query, [
        event.id,
        event.type,
        event.paymentId,
        JSON.stringify(event.data),
        event.timestamp.toISOString()
      ], (err) => {
        if (err) {
          logger.error('Error saving webhook event:', err);
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  private static rowToPayment(row: any): Payment {
    return {
      id: row.id,
      idempotencyKey: row.idempotency_key,
      status: row.status as PaymentStatus,
      amount: row.amount,
      sourceCurrency: row.source_currency,
      destinationCurrency: row.destination_currency,
      exchangeRate: row.exchange_rate,
      fees: JSON.parse(row.fees),
      recipientDetails: JSON.parse(row.recipient_details),
      onrampTransactionId: row.onramp_transaction_id,
      offrampTransactionId: row.offramp_transaction_id,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
      completedAt: row.completed_at ? new Date(row.completed_at) : undefined,
      metadata: row.metadata ? JSON.parse(row.metadata) : undefined
    };
  }
}
