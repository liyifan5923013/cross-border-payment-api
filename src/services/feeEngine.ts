import { Currency, FeeBreakdown } from '../types/payment';

export class FeeEngine {
  private static readonly BASE_ONRAMP_FEE_RATE = 0.029; // 2.9%
  private static readonly BASE_OFFRAMP_FEE_RATE = 0.025; // 2.5%
  private static readonly NETWORK_FEE_USD = 5.0;
  private static readonly EXCHANGE_FEE_RATE = 0.005; // 0.5%

  // Country-specific fee multipliers
  private static readonly COUNTRY_MULTIPLIERS: Record<string, number> = {
    'US': 1.0,
    'GB': 1.1,
    'EU': 1.15,
    'DE': 1.15, // Germany
    'FR': 1.15, // France
    'IT': 1.15, // Italy
    'ES': 1.15, // Spain
    'JP': 1.2,
    'CA': 1.05,
    'AU': 1.1,
    'DEFAULT': 1.3
  };

  // Currency-specific fees
  private static readonly CURRENCY_FEES: Record<Currency, number> = {
    [Currency.USD]: 0,
    [Currency.EUR]: 2.5,
    [Currency.GBP]: 3.0,
    [Currency.JPY]: 1.5,
    [Currency.CAD]: 2.0,
    [Currency.AUD]: 2.5,
    [Currency.USDC]: 0.5
  };

  public static calculateFees(
    amount: number,
    sourceCurrency: Currency,
    destinationCurrency: Currency,
    recipientCountry: string
  ): FeeBreakdown {
    const countryMultiplier = this.COUNTRY_MULTIPLIERS[recipientCountry] || 
                             this.COUNTRY_MULTIPLIERS.DEFAULT;

    // Onramp fee (USD -> USDC)
    const onrampFee = amount * this.BASE_ONRAMP_FEE_RATE;

    // Offramp fee (USDC -> destination currency)
    const baseOfframpFee = amount * this.BASE_OFFRAMP_FEE_RATE;
    const currencyFee = this.CURRENCY_FEES[destinationCurrency] || 0;
    const offrampFee = (baseOfframpFee + currencyFee) * countryMultiplier;

    // Network fee (blockchain transaction)
    const networkFee = this.NETWORK_FEE_USD;

    // Exchange fee (currency conversion)
    const exchangeFee = amount * this.EXCHANGE_FEE_RATE;

    const totalFee = onrampFee + offrampFee + networkFee + exchangeFee;

    return {
      onrampFee: Math.round(onrampFee * 100) / 100,
      offrampFee: Math.round(offrampFee * 100) / 100,
      networkFee,
      exchangeFee: Math.round(exchangeFee * 100) / 100,
      totalFee: Math.round(totalFee * 100) / 100
    };
  }

  public static getEstimatedDeliveryTime(
    destinationCurrency: Currency,
    recipientCountry: string
  ): string {
    const baseTime = this.CURRENCY_FEES[destinationCurrency] ? '1-3 business days' : '3-5 business days';
    
    if (['US', 'CA'].includes(recipientCountry)) {
      return '1-2 business days';
    } else if (['GB', 'EU', 'DE', 'FR', 'IT', 'ES'].includes(recipientCountry)) {
      return '2-3 business days';
    }
    
    return baseTime;
  }
}
