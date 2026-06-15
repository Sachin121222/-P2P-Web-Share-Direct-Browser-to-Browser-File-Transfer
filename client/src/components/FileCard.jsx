// FileCard — File metadata display card
// Shows file name, size, type icon, and optional remove action

import { formatFileSize, getFileTypeIcon } from '../utils/formatters';

export default function FileCard({ file, onRemove = null }) {
  const icon = getFileTypeIcon(file.type);

  return (
    <div className="w-full max-w-xl mx-auto animate-fade-in">
      <div className="flex items-center gap-4 p-4 rounded-xl bg-white/5 border border-white/10 backdrop-blur-sm">
        {/* File type icon */}
        <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-gradient-to-br from-indigo-500/20 to-purple-500/20 flex items-center justify-center text-2xl">
          {icon}
        </div>

        {/* File info */}
        <div className="flex-1 min-w-0">
          <p className="text-white/90 font-medium truncate">{file.name}</p>
          <p className="text-white/40 text-sm">{formatFileSize(file.size)} · {file.type || 'Unknown type'}</p>
        </div>

        {/* Remove button */}
        {onRemove && (
          <button
            onClick={onRemove}
            className="flex-shrink-0 p-2 rounded-lg text-white/40 hover:text-red-400 hover:bg-red-500/10 transition-colors"
            title="Remove file"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}

// Variant for receiver showing incoming file metadata
export function IncomingFileCard({ metadata }) {
  if (!metadata) return null;

  const icon = getFileTypeIcon(metadata.fileType);

  return (
    <div className="w-full max-w-xl mx-auto animate-fade-in">
      <div className="flex items-center gap-4 p-4 rounded-xl bg-white/5 border border-white/10 backdrop-blur-sm">
        <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-gradient-to-br from-emerald-500/20 to-teal-500/20 flex items-center justify-center text-2xl">
          {icon}
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-white/90 font-medium truncate">{metadata.fileName}</p>
          <div className="flex items-center gap-2 text-sm text-white/40">
            <span>{formatFileSize(metadata.fileSize)}</span>
            <span>·</span>
            <span>{metadata.fileType || 'Unknown type'}</span>
            {metadata.encrypted && (
              <>
                <span>·</span>
                <span className="text-emerald-400 flex items-center gap-1">
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                  </svg>
                  Encrypted
                </span>
              </>
            )}
          </div>
        </div>

        {/* Incoming indicator */}
        <div className="flex-shrink-0 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-medium">
          Incoming
        </div>
      </div>
    </div>
  );
}
