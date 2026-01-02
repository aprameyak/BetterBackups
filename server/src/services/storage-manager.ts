import * as cloudCredentialsService from './cloud-credentials.js';
import { createStorageAdapter, getProviderPricing, getSupportedProviders } from './storage/index.js';
import type { StorageAdapter } from './storage/base.js';
import type { CloudProvider } from '../types/index.js';
import { logger } from '../config/logger.js';

/**
 * Storage Manager - manages user's cloud storage adapters
 * Handles selecting the best provider based on user preferences
 */
export class StorageManager {
  /**
   * Get storage adapter for a user's configured provider
   */
  static async getAdapterForUser(
    userId: string,
    provider?: CloudProvider
  ): Promise<StorageAdapter> {
    if (provider) {
      // Get specific provider
      const credentials = await cloudCredentialsService.getCloudCredentials(userId, provider);
      return createStorageAdapter(credentials);
    }

    // Get all configured providers and select the cheapest
    const providers = await cloudCredentialsService.listUserCloudProviders(userId);
    
    if (providers.length === 0) {
      throw new Error('No cloud storage providers configured');
    }

    // Find cheapest provider
    let cheapestProvider = providers[0];
    let cheapestPrice = getProviderPricing(providers[0]);

    for (const p of providers) {
      const price = getProviderPricing(p);
      if (price < cheapestPrice) {
        cheapestPrice = price;
        cheapestProvider = p;
      }
    }

    logger.info({ userId, provider: cheapestProvider, price: cheapestPrice }, 'Selected storage provider');
    const credentials = await cloudCredentialsService.getCloudCredentials(userId, cheapestProvider);
    return createStorageAdapter(credentials);
  }

  /**
   * Get adapter for specific provider (if user has it configured)
   */
  static async getAdapterForProvider(
    userId: string,
    provider: CloudProvider
  ): Promise<StorageAdapter> {
    const credentials = await cloudCredentialsService.getCloudCredentials(userId, provider);
    return createStorageAdapter(credentials);
  }

  /**
   * Get all available providers with pricing
   */
  static getAvailableProviders(): Array<{ provider: CloudProvider; pricing: number }> {
    const providers = getSupportedProviders();
    return providers.map(provider => ({
      provider,
      pricing: getProviderPricing(provider),
    })).sort((a, b) => a.pricing - b.pricing);
  }

  /**
   * Select best provider based on user's budget preference
   */
  static async selectBestProvider(
    userId: string,
    budgetPreference: 'cheapest' | 'balanced' | 'fastest'
  ): Promise<CloudProvider> {
    const configuredProviders = await cloudCredentialsService.listUserCloudProviders(userId);
    
    if (configuredProviders.length === 0) {
      throw new Error('No cloud storage providers configured');
    }

    if (budgetPreference === 'cheapest') {
      // Return cheapest
      let cheapest = configuredProviders[0];
      let cheapestPrice = getProviderPricing(configuredProviders[0]);
      
      for (const p of configuredProviders) {
        const price = getProviderPricing(p);
        if (price < cheapestPrice) {
          cheapestPrice = price;
          cheapest = p;
        }
      }
      return cheapest;
    }

    if (budgetPreference === 'fastest') {
      // For fastest, prefer providers with better performance
      // AWS and GCP typically have better performance
      const fastProviders = ['aws', 'gcp', 'azure'];
      for (const p of fastProviders) {
        if (configuredProviders.includes(p as CloudProvider)) {
          return p as CloudProvider;
        }
      }
      // Fallback to first configured
      return configuredProviders[0];
    }

    // Balanced - use middle ground pricing
    const sorted = configuredProviders
      .map(p => ({ provider: p, price: getProviderPricing(p) }))
      .sort((a, b) => a.price - b.price);
    
    const middleIndex = Math.floor(sorted.length / 2);
    return sorted[middleIndex].provider;
  }
}

