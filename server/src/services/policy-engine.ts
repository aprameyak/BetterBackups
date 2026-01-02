import type { PutOptions, GetOptions } from './storage/base.js';
import type { CloudProvider, BudgetPreference } from '../types/index.js';

/**
 * Cost-aware policy engine
 * Applies enterprise patterns to minimize costs
 */
export class PolicyEngine {
  /**
   * Determine optimal storage class based on budget preference and access patterns
   */
  static selectStorageClass(
    provider: CloudProvider,
    budgetPreference: BudgetPreference,
    accessFrequency: 'frequent' | 'occasional' | 'rare' | 'archive'
  ): string {
    const storageClasses: Record<CloudProvider, Record<string, string[]>> = {
      aws: {
        frequent: ['STANDARD'],
        occasional: ['STANDARD_IA', 'ONEZONE_IA'],
        rare: ['GLACIER', 'DEEP_ARCHIVE'],
        archive: ['GLACIER', 'DEEP_ARCHIVE'],
      },
      gcp: {
        frequent: ['STANDARD'],
        occasional: ['NEARLINE'],
        rare: ['COLDLINE'],
        archive: ['ARCHIVE'],
      },
      azure: {
        frequent: ['Hot'],
        occasional: ['Cool'],
        rare: ['Archive'],
        archive: ['Archive'],
      },
      digitalocean: {
        frequent: ['STANDARD'],
        occasional: ['STANDARD'],
        rare: ['STANDARD'],
        archive: ['STANDARD'],
      },
      backblaze: {
        frequent: ['STANDARD'],
        occasional: ['STANDARD'],
        rare: ['STANDARD'],
        archive: ['STANDARD'],
      },
      wasabi: {
        frequent: ['STANDARD'],
        occasional: ['STANDARD'],
        rare: ['STANDARD'],
        archive: ['STANDARD'],
      },
    };

    const classes = storageClasses[provider]?.[accessFrequency] || ['STANDARD'];
    
    if (budgetPreference === 'cheapest') {
      // Return cheapest class (usually last in array)
      return classes[classes.length - 1];
    }
    
    if (budgetPreference === 'fastest') {
      // Return fastest class (usually first)
      return classes[0];
    }
    
    // Balanced - return middle class
    return classes[Math.floor(classes.length / 2)] || classes[0];
  }

  /**
   * Determine if we should use streaming for large files
   */
  static shouldStream(size: number): boolean {
    // Stream files larger than 100MB to avoid memory issues
    return size > 100 * 1024 * 1024;
  }

  /**
   * Determine if we should use chunked upload for large files
   */
  static shouldChunk(size: number): boolean {
    // Use chunked upload for files larger than 5GB
    return size > 5 * 1024 * 1024 * 1024;
  }

  /**
   * Determine if we should use server-side copy instead of download+upload
   */
  static shouldUseServerSideCopy(
    sourceProvider: CloudProvider,
    destProvider: CloudProvider,
    size: number
  ): boolean {
    // Use server-side copy if same provider and file is large
    if (sourceProvider === destProvider && size > 100 * 1024 * 1024) {
      return true;
    }
    return false;
  }

  /**
   * Determine if we should use range requests for partial downloads
   */
  static shouldUseRangeRequest(
    totalSize: number,
    requestedRange?: { start: number; end: number }
  ): boolean {
    // Use range request if we're only downloading a portion
    if (requestedRange) {
      const rangeSize = requestedRange.end - requestedRange.start;
      return rangeSize < totalSize * 0.5; // Less than 50% of file
    }
    return false;
  }

  /**
   * Apply cost-optimized PUT options
   */
  static applyPutPolicy(
    provider: CloudProvider,
    budgetPreference: BudgetPreference,
    accessFrequency: 'frequent' | 'occasional' | 'rare' | 'archive',
    baseOptions?: PutOptions
  ): PutOptions {
    const storageClass = this.selectStorageClass(provider, budgetPreference, accessFrequency);
    
    return {
      ...baseOptions,
      storageClass,
      // Enable encryption by default for security
      encryption: baseOptions?.encryption !== false,
      // Set cache control for better performance
      cacheControl: baseOptions?.cacheControl || 'max-age=3600',
    };
  }

  /**
   * Apply cost-optimized GET options
   */
  static applyGetPolicy(
    size: number,
    options?: GetOptions
  ): GetOptions {
    // Use streaming for large files to reduce memory usage
    if (this.shouldStream(size) && !options?.stream) {
      return {
        ...options,
        stream: true,
      };
    }

    return options || {};
  }

  /**
   * Calculate estimated cost for an operation
   */
  static async estimateCost(
    provider: CloudProvider,
    operation: 'storage' | 'egress' | 'request',
    sizeGB: number,
    storageClass?: string
  ): Promise<number> {
    const { getProviderPricing } = await import('./storage/index.js');

    if (operation === 'storage') {
      return getProviderPricing(provider, storageClass) * sizeGB;
    }

    if (operation === 'egress') {
      // Egress pricing (varies by provider)
      const egressPricing: Record<CloudProvider, number> = {
        aws: 0.09,
        gcp: 0.12,
        azure: 0.087,
        digitalocean: 0.01,
        backblaze: 0.01,
        wasabi: 0.00, // Wasabi has no egress fees
      };
      return (egressPricing[provider] || 0.09) * sizeGB;
    }

    // Request pricing (negligible for most use cases)
    return 0;
  }

  /**
   * Select best provider for a given operation
   */
  static async selectBestProvider(
    availableProviders: CloudProvider[],
    budgetPreference: BudgetPreference,
    operation: 'storage' | 'egress' | 'request',
    sizeGB: number = 1
  ): Promise<CloudProvider> {
    if (availableProviders.length === 0) {
      throw new Error('No providers available');
    }

    if (availableProviders.length === 1) {
      return availableProviders[0];
    }

    // Calculate costs for each provider
    const costPromises = availableProviders.map(async provider => ({
      provider,
      cost: await this.estimateCost(provider, operation, sizeGB),
    }));
    const costs = await Promise.all(costPromises);

    // Sort by cost
    costs.sort((a, b) => a.cost - b.cost);

    if (budgetPreference === 'cheapest') {
      return costs[0].provider;
    }

    if (budgetPreference === 'fastest') {
      // For fastest, prefer AWS/GCP/Azure (better performance)
      const fastProviders = ['aws', 'gcp', 'azure'];
      for (const p of fastProviders) {
        if (availableProviders.includes(p as CloudProvider)) {
          return p as CloudProvider;
        }
      }
      return availableProviders[0];
    }

    // Balanced - return middle cost provider
    return costs[Math.floor(costs.length / 2)].provider;
  }
}

