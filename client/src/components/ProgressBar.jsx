// ProgressBar — Real-time transfer progress with speed and ETA
// Gradient-filled bar with pulsing animation during active transfer

import { formatFileSize, formatSpeed, formatDuration, formatPercentage } from '../utils/formatters';

export default function ProgressBar({ progress = 0, speed = 0, eta = 0, transferredBytes = 0, totalBytes = 0, state = 'idle' }) {
  const percentage = Math.min(progress * 100, 100);
  const isActive = state === 'sending' || state === 'receiving';
  const isHashing = state === 'hashing';
  const isVerifying = state === 'verifying';
  const isComplete = state === 'completed';

  return (
    <div className="w-full max-w-xl mx-auto animate-fade-in">
      <div className="p-5 rounded-xl bg-white/5 border border-white/10 backdrop-blur-sm space-y-4">
        {/* Status label */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isHashing && (
              <>
                <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                <span className="text-sm text-amber-400 font-medium">Computing file hash...</span>
              </>
            )}
            {isActive && (
              <>
                <div className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
                <span className="text-sm text-indigo-300 font-medium">
                  {state === 'sending' ? 'Sending...' : 'Receiving...'}
                </span>
              </>
            )}
            {isVerifying && (
              <>
                <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                <span className="text-sm text-amber-400 font-medium">Verifying integrity...</span>
              </>
            )}
            {isComplete && (
              <>
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-emerald-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span className="text-sm text-emerald-400 font-medium">Transfer complete!</span>
              </>
            )}
          </div>

          <span className="text-sm font-mono text-white/60">
            {isHashing || isVerifying ? '...' : formatPercentage(progress)}
          </span>
        </div>

        {/* Progress bar */}
        <div className="relative h-3 rounded-full bg-white/10 overflow-hidden">
          {/* Animated gradient fill */}
          <div
            className={`
              h-full rounded-full transition-all duration-300 ease-out relative
              ${isComplete
                ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                : 'bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500'
              }
            `}
            style={{ width: `${isHashing || isVerifying ? 100 : percentage}%` }}
          >
            {/* Shimmer effect */}
            {(isActive || isHashing || isVerifying) && (
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" />
            )}
          </div>
        </div>

        {/* Stats row */}
        {(isActive || isComplete) && (
          <div className="flex items-center justify-between text-xs text-white/40">
            <span>
              {formatFileSize(transferredBytes)} / {formatFileSize(totalBytes)}
            </span>
            <div className="flex items-center gap-4">
              {isActive && (
                <>
                  <span className="flex items-center gap-1">
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                    </svg>
                    {formatSpeed(speed)}
                  </span>
                  <span>ETA: {formatDuration(eta)}</span>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
