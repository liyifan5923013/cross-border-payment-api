import { v4 as uuidv4 } from 'uuid';
import { WebhookEvent } from '../types/payment';
import { DatabaseService } from './database';
import { logger } from '../utils/logger';

export class WebhookService {
  private static webhookEndpoints: string[] = [];

  public static registerWebhookEndpoint(url: string): void {
    this.webhookEndpoints.push(url);
    logger.info(`Webhook endpoint registered: ${url}`);
  }

  public static async sendEvent(
    type: string, 
    paymentId: string, 
    data: any
  ): Promise<void> {
    const event: WebhookEvent = {
      id: uuidv4(),
      type,
      paymentId,
      data,
      timestamp: new Date()
    };

    // Save event to database
    await DatabaseService.saveWebhookEvent(event);

    // In a real implementation, you would send HTTP requests to registered endpoints
    // For this demo, we'll just log the events
    logger.info(`Webhook event: ${type}`, {
      eventId: event.id,
      paymentId,
      data: JSON.stringify(data, null, 2)
    });

    // Simulate webhook delivery
    this.webhookEndpoints.forEach(endpoint => {
      logger.info(`Sending webhook to ${endpoint}:`, event);
    });
  }

  public static getWebhookEndpoints(): string[] {
    return [...this.webhookEndpoints];
  }
}
