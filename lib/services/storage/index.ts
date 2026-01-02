import type { CloudCredentials, CloudProvider } from '../../types/index';
import type { StorageAdapter, StorageAdapterFactory } from './base';
import { awsS3Factory } from './aws-s3';
import { gcpStorageFactory } from './gcp';
import { azureBlobFactory } from './azure';
import { digitalOceanFactory, backblazeFactory, wasabiFactory } from './s3-compatible';
import { logger } from '../../config/logger';

/**
 * Registry of storage adapter factories
 */
const adapterFactories: Map<CloudProvider, StorageAdapterFactory> = new Map([
  ['aws', awsS3Factory],
  ['gcp', gcpStorageFactory],
  ['azure', azureBlobFactory],
  ['digitalocean', digitalOceanFactory],
  ['backblaze', backblazeFactory],
  ['wasabi', wasabiFactory],
]);

/**
 * Create a storage adapter for the given credentials
 */
export function createStorageAdapter(credentials: CloudCredentials): StorageAdapter {
  const factory = adapterFactories.get(credentials.provider);
  
  if (!factory) {
    throw new Error(`Unsupported cloud provider: ${credentials.provider}`);
  }

  try {
    return factory.create(credentials);
  } catch (error: any) {
    logger.error({ error: error.message, provider: credentials.provider }, 'Failed to create storage adapter');
    throw new Error(`Failed to create storage adapter for ${credentials.provider}: ${error.message}`);
  }
}

/**
 * Get pricing for a provider and storage class
 */
export function getProviderPricing(provider: CloudProvider, storageClass: string = 'STANDARD'): number {
  const factory = adapterFactories.get(provider);
  if (!factory) {
    throw new Error(`Unsupported cloud provider: ${provider}`);
  }
  
  return factory.getPricingPerGB(storageClass);
}

/**
 * Get all supported providers
 */
export function getSupportedProviders(): CloudProvider[] {
  return Array.from(adapterFactories.keys());
}

/**
 * Get supported storage classes for a provider
 */
export function getSupportedStorageClasses(provider: CloudProvider): string[] {
  const factory = adapterFactories.get(provider);
  if (!factory) {
    throw new Error(`Unsupported cloud provider: ${provider}`);
  }
  return factory.getSupportedStorageClasses();
}

/**
 * Register a new storage adapter factory
 */
export function registerStorageAdapter(provider: CloudProvider, factory: StorageAdapterFactory): void {
  adapterFactories.set(provider, factory);
  logger.info({ provider }, 'Registered storage adapter');
}

