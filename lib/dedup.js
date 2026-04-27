import * as ImageManipulator from 'expo-image-manipulator';
import * as Crypto from 'expo-crypto';
import { hashExists, insertHash } from './db';

// Compute a content hash by downscaling to 16×16 and SHA-256-ing the base64 thumbnail.
// Catches exact duplicates and re-imported copies of the same photo.
export async function computeHash(uri) {
  try {
    const result = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 16, height: 16 } }],
      { format: ImageManipulator.SaveFormat.JPEG, base64: true, compress: 0.5 }
    );
    return Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      result.base64
    );
  } catch {
    return null;
  }
}

// Returns true if we've seen this photo before; stores the hash if new.
export async function isDuplicate(uri, photoId) {
  const hash = await computeHash(uri);
  if (!hash) return false;

  const exists = await hashExists(hash);
  if (!exists) {
    await insertHash(hash, photoId);
  }
  return exists;
}

// Approximate sharpness score 0–100.
// Strategy: compress a 64×64 thumbnail at maximum quality.
// Sharp images have high-frequency detail → compress poorly → larger base64.
// Blurry images compress aggressively → smaller base64.
// Empirically calibrated: ≈4 KB = very blurry (0), ≈12 KB = sharp (100).
export async function computeSharpness(uri) {
  try {
    const result = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 64, height: 64 } }],
      { format: ImageManipulator.SaveFormat.JPEG, base64: true, compress: 1.0 }
    );
    const len = result.base64.length;
    const score = Math.min(100, Math.max(0, Math.round(((len - 4000) / 8000) * 100)));
    return score;
  } catch {
    return 50; // assume acceptable if computation fails
  }
}
