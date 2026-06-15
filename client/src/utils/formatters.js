// Formatting utilities — human-readable file sizes, speeds, and durations

/**
 * Format bytes into human-readable string
 * @param {number} bytes
 * @param {number} decimals
 * @returns {string} e.g., "4.2 MB"
 */
export function formatFileSize(bytes, decimals = 2) {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(decimals)) + ' ' + sizes[i];
}

/**
 * Format transfer speed
 * @param {number} bytesPerSecond
 * @returns {string} e.g., "2.4 MB/s"
 */
export function formatSpeed(bytesPerSecond) {
  if (bytesPerSecond === 0) return '0 B/s';

  const k = 1024;
  const units = ['B/s', 'KB/s', 'MB/s', 'GB/s'];
  const i = Math.floor(Math.log(bytesPerSecond) / Math.log(k));

  return parseFloat((bytesPerSecond / Math.pow(k, i)).toFixed(1)) + ' ' + units[i];
}

/**
 * Format duration in seconds to human-readable
 * @param {number} seconds
 * @returns {string} e.g., "2m 34s" or "< 1s"
 */
export function formatDuration(seconds) {
  if (seconds < 1) return '< 1s';
  if (seconds < 60) return `${Math.round(seconds)}s`;

  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${mins}m ${secs}s`;
}

/**
 * Format percentage
 * @param {number} value - 0 to 1
 * @returns {string} e.g., "67%"
 */
export function formatPercentage(value) {
  return `${Math.round(value * 100)}%`;
}

/**
 * Get file type icon name based on MIME type
 * @param {string} mimeType
 * @returns {string} emoji
 */
export function getFileTypeIcon(mimeType) {
  if (!mimeType) return '📄';

  if (mimeType.startsWith('image/')) return '🖼️';
  if (mimeType.startsWith('video/')) return '🎬';
  if (mimeType.startsWith('audio/')) return '🎵';
  if (mimeType.startsWith('text/')) return '📝';
  if (mimeType.includes('pdf')) return '📕';
  if (mimeType.includes('zip') || mimeType.includes('rar') || mimeType.includes('tar')) return '📦';
  if (mimeType.includes('json') || mimeType.includes('javascript') || mimeType.includes('xml')) return '💻';
  if (mimeType.includes('spreadsheet') || mimeType.includes('csv') || mimeType.includes('excel')) return '📊';
  if (mimeType.includes('presentation') || mimeType.includes('powerpoint')) return '📽️';
  if (mimeType.includes('document') || mimeType.includes('word')) return '📄';

  return '📄';
}

/**
 * Generate a short, user-friendly room ID
 * @returns {string} e.g., "cloud-fox-9a3b"
 */
export function generateRoomId() {
  const adjectives = ['swift', 'cosmic', 'lunar', 'neon', 'azure', 'ember', 'frost', 'storm', 'drift', 'solar', 'pulse', 'vapor', 'blaze', 'prism', 'spark'];
  const nouns = ['fox', 'wolf', 'hawk', 'lynx', 'raven', 'puma', 'viper', 'cobra', 'eagle', 'shark', 'titan', 'atlas', 'nexus', 'orbit', 'helix'];

  const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  const hex = Math.random().toString(16).substring(2, 6);

  return `${adj}-${noun}-${hex}`;
}
