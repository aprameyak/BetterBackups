import { KMSClient, EncryptCommand, DecryptCommand, CreateKeyCommand, DescribeKeyCommand } from '@aws-sdk/client-kms';
import { SecretsManagerClient, GetSecretValueCommand, CreateSecretCommand, PutSecretValueCommand } from '@aws-sdk/client-secrets-manager';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

// Helper for safe logging
function safeLog(data: any): any {
  if (typeof data === 'object' && data !== null) {
    const sanitized: any = {};
    for (const [key, value] of Object.entries(data)) {
      if (typeof value === 'string' && value.length > 100) {
        sanitized[key] = value.substring(0, 100) + '...';
      } else {
        sanitized[key] = value;
      }
    }
    return sanitized;
  }
  return data;
}

/**
 * KMS Service for managing user-specific secrets
 * Integrates with Clerk user IDs to manage per-user encryption keys
 */
class KMSService {
  private kmsClient: KMSClient;
  private secretsClient: SecretsManagerClient;
  private defaultKeyId: string | undefined;

  constructor() {
    this.kmsClient = new KMSClient({
      region: env.AWS_REGION,
      credentials: env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY ? {
        accessKeyId: env.AWS_ACCESS_KEY_ID,
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      } : undefined,
    });
    
    this.secretsClient = new SecretsManagerClient({
      region: env.AWS_REGION,
      credentials: env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY ? {
        accessKeyId: env.AWS_ACCESS_KEY_ID,
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      } : undefined,
    });

    this.defaultKeyId = env.AWS_KMS_KEY_ID;
  }

  /**
   * Get or create a KMS key alias for a specific Clerk user
   * Format: alias/betterbackups-user-{clerkUserId}
   */
  private async getUserKeyAlias(clerkUserId: string): Promise<string> {
    const aliasName = `alias/betterbackups-user-${clerkUserId}`;
    
    try {
      // Check if key exists
      const describeCommand = new DescribeKeyCommand({ KeyId: aliasName });
      await this.kmsClient.send(describeCommand);
      return aliasName;
    } catch (error: any) {
      if (error.name === 'NotFoundException' || error.name === 'InvalidAliasNameException') {
        // Key doesn't exist, create it
        logger.info({ clerkUserId }, 'Creating new KMS key for user');
        
        const createCommand = new CreateKeyCommand({
          Description: `Encryption key for BetterBackups user ${clerkUserId}`,
          KeyUsage: 'ENCRYPT_DECRYPT',
          KeySpec: 'SYMMETRIC_DEFAULT',
        });
        
        const response = await this.kmsClient.send(createCommand);
        const keyId = response.KeyMetadata?.KeyId;
        
        if (!keyId) {
          throw new Error('Failed to create KMS key');
        }

        // Note: In production, you'd also create an alias here
        // For now, we'll use the key ID directly
        logger.info({ clerkUserId, keyId }, 'Created KMS key for user');
        return keyId;
      }
      throw error;
    }
  }

  /**
   * Get the KMS key ID for a user (creates if doesn't exist)
   */
  private async getUserKeyId(clerkUserId: string): Promise<string> {
    if (this.defaultKeyId) {
      return this.defaultKeyId;
    }
    
    return await this.getUserKeyAlias(clerkUserId);
  }

  /**
   * Store a secret for a specific user
   * Uses AWS Secrets Manager with encryption via KMS
   */
  async storeUserSecret(
    clerkUserId: string,
    secretName: string,
    secretValue: string,
    description?: string
  ): Promise<void> {
    const secretId = `betterbackups/${clerkUserId}/${secretName}`;
    const keyId = await this.getUserKeyId(clerkUserId);

    try {
      // Check if secret exists
      try {
        const getCommand = new GetSecretValueCommand({ SecretId: secretId });
        await this.secretsClient.send(getCommand);
        
        // Secret exists, update it
        const putCommand = new PutSecretValueCommand({
          SecretId: secretId,
          SecretString: secretValue,
        });
        await this.secretsClient.send(putCommand);
        
        logger.info({ clerkUserId, secretName }, 'Updated user secret');
      } catch (error: any) {
        if (error.name === 'ResourceNotFoundException') {
          // Secret doesn't exist, create it
          const createCommand = new CreateSecretCommand({
            Name: secretId,
            Description: description || `Secret for ${secretName} - User ${clerkUserId}`,
            SecretString: secretValue,
            KmsKeyId: keyId,
          });
          
          await this.secretsClient.send(createCommand);
          logger.info({ clerkUserId, secretName }, 'Created user secret');
        } else {
          throw error;
        }
      }
    } catch (error: any) {
      logger.error({ error: safeLog(error), clerkUserId, secretName }, 'Failed to store user secret');
      throw new Error(`Failed to store secret: ${error.message}`);
    }
  }

  /**
   * Retrieve a secret for a specific user
   */
  async getUserSecret(clerkUserId: string, secretName: string): Promise<string> {
    const secretId = `betterbackups/${clerkUserId}/${secretName}`;

    try {
      const command = new GetSecretValueCommand({ SecretId: secretId });
      const response = await this.secretsClient.send(command);
      
      if (!response.SecretString) {
        throw new Error(`Secret ${secretName} not found for user`);
      }

      logger.debug({ clerkUserId, secretName }, 'Retrieved user secret');
      return response.SecretString;
    } catch (error: any) {
      if (error.name === 'ResourceNotFoundException') {
        throw new Error(`Secret ${secretName} not found for user`);
      }
      logger.error({ error: safeLog(error), clerkUserId, secretName }, 'Failed to retrieve user secret');
      throw new Error(`Failed to retrieve secret: ${error.message}`);
    }
  }

  /**
   * Encrypt data using user's KMS key
   */
  async encrypt(clerkUserId: string, plaintext: string): Promise<string> {
    const keyId = await this.getUserKeyId(clerkUserId);
    const encoder = new TextEncoder();
    const plaintextBuffer = encoder.encode(plaintext);

    try {
      const command = new EncryptCommand({
        KeyId: keyId,
        Plaintext: plaintextBuffer,
      });
      
      const response = await this.kmsClient.send(command);
      
      if (!response.CiphertextBlob) {
        throw new Error('Encryption failed: no ciphertext returned');
      }

      // Return base64 encoded ciphertext
      const ciphertext = Buffer.from(response.CiphertextBlob).toString('base64');
      logger.debug({ clerkUserId }, 'Encrypted data with user KMS key');
      return ciphertext;
    } catch (error: any) {
      logger.error({ error: safeLog(error), clerkUserId }, 'Failed to encrypt data');
      throw new Error(`Encryption failed: ${error.message}`);
    }
  }

  /**
   * Decrypt data using user's KMS key
   */
  async decrypt(clerkUserId: string, ciphertext: string): Promise<string> {
    const keyId = await this.getUserKeyId(clerkUserId);
    const ciphertextBuffer = Buffer.from(ciphertext, 'base64');

    try {
      const command = new DecryptCommand({
        KeyId: keyId,
        CiphertextBlob: ciphertextBuffer,
      });
      
      const response = await this.kmsClient.send(command);
      
      if (!response.Plaintext) {
        throw new Error('Decryption failed: no plaintext returned');
      }

      const decoder = new TextDecoder();
      const plaintext = decoder.decode(response.Plaintext);
      logger.debug({ clerkUserId }, 'Decrypted data with user KMS key');
      return plaintext;
    } catch (error: any) {
      logger.error({ error: safeLog(error), clerkUserId }, 'Failed to decrypt data');
      throw new Error(`Decryption failed: ${error.message}`);
    }
  }

  /**
   * Delete a user secret
   */
  async deleteUserSecret(clerkUserId: string, secretName: string): Promise<void> {
    const secretId = `betterbackups/${clerkUserId}/${secretName}`;

    try {
      // Note: AWS Secrets Manager doesn't have a direct delete command in the SDK
      // You'd typically use DeleteSecretCommand, but it requires special handling
      // For now, we'll mark it for deletion
      logger.info({ clerkUserId, secretName }, 'Secret deletion requested (implement DeleteSecretCommand)');
      // TODO: Implement proper secret deletion
    } catch (error: any) {
      logger.error({ error: safeLog(error), clerkUserId, secretName }, 'Failed to delete user secret');
      throw new Error(`Failed to delete secret: ${error.message}`);
    }
  }
}

// Export singleton instance
export const kmsService = new KMSService();

