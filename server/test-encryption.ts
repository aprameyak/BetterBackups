import crypto from 'crypto';

/**
 * Quick test to verify encryption/decryption functionality
 */
const algorithm = 'aes-256-gcm';

// Test with a sample encryption key
const testKey = 'test-encryption-key-at-least-32-chars-long!!';
const key = crypto.scryptSync(testKey, 'salt', 32);

function encrypt(plaintext: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(algorithm, key, iv) as crypto.CipherGCM;

  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const authTag = cipher.getAuthTag();

  const result = {
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    encrypted,
  };

  return Buffer.from(JSON.stringify(result)).toString('base64');
}

function decrypt(encryptedData: string): string {
  const data = JSON.parse(Buffer.from(encryptedData, 'base64').toString('utf8'));

  const decipher = crypto.createDecipheriv(
    algorithm,
    key,
    Buffer.from(data.iv, 'hex')
  ) as crypto.DecipherGCM;

  decipher.setAuthTag(Buffer.from(data.authTag, 'hex'));

  let decrypted = decipher.update(data.encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

// Test
const testCredentials = {
  provider: 'aws',
  accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
  secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  region: 'us-east-1'
};

console.log('Original:', testCredentials);

const encrypted = encrypt(JSON.stringify(testCredentials));
console.log('\nEncrypted:', encrypted);

const decrypted = decrypt(encrypted);
console.log('\nDecrypted:', decrypted);

const parsed = JSON.parse(decrypted);
console.log('\nParsed:', parsed);

console.log('\n✅ Match:', JSON.stringify(testCredentials) === JSON.stringify(parsed));
