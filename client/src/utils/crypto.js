// Crypto utilities — SHA-256 hashing + AES-GCM encryption
// Uses native Web Crypto API (no external dependencies)

/**
 * Generate SHA-256 hash of an ArrayBuffer
 * @param {ArrayBuffer} buffer - Data to hash
 * @returns {Promise<string>} Hex digest
 */
export async function hashBuffer(buffer) {
  if (!window.crypto?.subtle) return 'unverified';
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Generate SHA-256 hash of an entire File
 * @param {File} file - File to hash
 * @returns {Promise<string>} Hex digest
 */
export async function hashFile(file) {
  const buffer = await file.arrayBuffer();
  return hashBuffer(buffer);
}

// ─── Zero-Knowledge Encryption (AES-256-GCM) ─────────────────────

/**
 * Generate a random AES-256-GCM encryption key
 * @returns {Promise<CryptoKey>}
 */
export async function generateEncryptionKey() {
  return crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true, // extractable — needed to export to URL hash
    ['encrypt', 'decrypt']
  );
}

/**
 * Export a CryptoKey to a base64url string (for URL hash fragment)
 * @param {CryptoKey} key
 * @returns {Promise<string>}
 */
export async function exportKey(key) {
  const raw = await crypto.subtle.exportKey('raw', key);
  return bufferToBase64Url(raw);
}

/**
 * Import a base64url string back into a CryptoKey
 * @param {string} base64Url
 * @returns {Promise<CryptoKey>}
 */
export async function importKey(base64Url) {
  const raw = base64UrlToBuffer(base64Url);
  return crypto.subtle.importKey(
    'raw',
    raw,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt a chunk with AES-GCM
 * @param {ArrayBuffer} chunk - Plaintext data
 * @param {CryptoKey} key - AES-GCM key
 * @returns {Promise<{encrypted: ArrayBuffer, iv: Uint8Array}>}
 */
export async function encryptChunk(chunk, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12)); // 96-bit IV
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    chunk
  );
  return { encrypted, iv };
}

/**
 * Decrypt a chunk with AES-GCM
 * @param {ArrayBuffer} encrypted - Ciphertext
 * @param {CryptoKey} key - AES-GCM key
 * @param {Uint8Array} iv - Initialization vector
 * @returns {Promise<ArrayBuffer>}
 */
export async function decryptChunk(encrypted, key, iv) {
  return crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    encrypted
  );
}

// ─── Helper conversions ──────────────────────────────────────────

function bufferToBase64Url(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBuffer(base64Url) {
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - base64.length % 4) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}
