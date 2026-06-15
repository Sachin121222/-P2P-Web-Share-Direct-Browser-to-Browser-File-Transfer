// File chunking and reassembly utilities
// Splits files into optimal chunks for WebRTC data channel transfer

const DEFAULT_CHUNK_SIZE = 16 * 1024; // 16KB — optimal for WebRTC data channels

/**
 * Split a file into chunks for streaming transfer
 * @param {File} file - File to split
 * @param {number} chunkSize - Size of each chunk in bytes
 * @returns {AsyncGenerator<{index: number, data: ArrayBuffer, totalChunks: number}>}
 */
export async function* splitFile(file, chunkSize = DEFAULT_CHUNK_SIZE) {
  const totalChunks = Math.ceil(file.size / chunkSize);

  for (let i = 0; i < totalChunks; i++) {
    const start = i * chunkSize;
    const end = Math.min(start + chunkSize, file.size);
    const slice = file.slice(start, end);
    const data = await slice.arrayBuffer();

    yield {
      index: i,
      data,
      totalChunks
    };
  }
}

/**
 * Reassemble received chunks into a Blob for download
 * @param {ArrayBuffer[]} chunks - Ordered array of chunk data
 * @param {string} mimeType - File MIME type
 * @returns {Blob}
 */
export function reassembleChunks(chunks, mimeType = 'application/octet-stream') {
  return new Blob(chunks, { type: mimeType });
}

/**
 * Trigger a file download from a Blob
 * @param {Blob} blob - File blob
 * @param {string} fileName - Filename for download
 */
export function triggerDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  // Revoke after a long delay to ensure download starts and "Save As" completes
  setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
}

/**
 * Get the total number of chunks for a file
 * @param {number} fileSize - File size in bytes
 * @param {number} chunkSize - Chunk size in bytes
 * @returns {number}
 */
export function getTotalChunks(fileSize, chunkSize = DEFAULT_CHUNK_SIZE) {
  return Math.ceil(fileSize / chunkSize);
}

export { DEFAULT_CHUNK_SIZE };
