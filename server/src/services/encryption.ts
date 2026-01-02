import crypto from 'crypto';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

/**
 * Encryption service for encrypting user-provided cloud credentials
 * Uses AES-256-GCM encryption with a master key from environment
 */
class EncryptionService {
  private algorithm = 'aes-256-gcm';
  private key: Buffer;

  constructor() {
    // Derive a 32-byte key from the encryption key
    this.key = crypto.scryptSync(env.ENCRYPTION_KEY, 'salt', 32);
  }

  /**
   * Encrypt data
   */
  encrypt(plaintext: string): string {
    try {
      const iv = crypto.randomBytes(16);
      const cipher = crypto.createCipheriv(this.algorithm, this.key, iv) as crypto.CipherGCM;

      let encrypted = cipher.update(plaintext, 'utf8', 'hex');
      encrypted += cipher.final('hex');

      const authTag = cipher.getAuthTag();

      // Combine IV, auth tag, and encrypted data
      const result = {
        iv: iv.toString('hex'),
        authTag: authTag.toString('hex'),
        encrypted,
      };

      return Buffer.from(JSON.stringify(result)).toString('base64');
    } catch (error: any) {
      logger.error({ error: error.message }, 'Encryption failed');
      throw new Error(`Encryption failed: ${error.message}`);
    }
  }

  /**
   * Decrypt data
   */
  decrypt(encryptedData: string): string {
    try {
      const data = JSON.parse(Buffer.from(encryptedData, 'base64').toString('utf8'));

      const decipher = crypto.createDecipheriv(
        this.algorithm,
        this.key,
        Buffer.from(data.iv, 'hex')
      ) as crypto.DecipherGCM;

      decipher.setAuthTag(Buffer.from(data.authTag, 'hex'));

      let decrypted = decipher.update(data.encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error: any) {
      logger.error({ error: error.message }, 'Decryption failed');
      throw new Error(`Decryption failed: ${error.message}`);
    }
  }
}

// Export singleton instance
export const encryptionService = new EncryptionService();

