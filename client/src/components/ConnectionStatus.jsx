// ConnectionStatus — WebRTC connection state indicator
// Color-coded with animated pulse dot and human-readable text

const STATUS_CONFIG = {
  new: {
    color: 'bg-gray-400',
    textColor: 'text-gray-400',
    label: 'Not connected',
    description: 'Waiting to establish connection'
  },
  connecting: {
    color: 'bg-amber-400',
    textColor: 'text-amber-400',
    label: 'Connecting...',
    description: 'Establishing peer-to-peer connection'
  },
  connected: {
    color: 'bg-emerald-400',
    textColor: 'text-emerald-400',
    label: 'Connected',
    description: 'Direct P2P connection established'
  },
  disconnected: {
    color: 'bg-red-400',
    textColor: 'text-red-400',
    label: 'Disconnected',
    description: 'Peer has disconnected'
  },
  failed: {
    color: 'bg-red-500',
    textColor: 'text-red-500',
    label: 'Connection failed',
    description: 'Unable to establish peer connection'
  },
  waiting: {
    color: 'bg-indigo-400',
    textColor: 'text-indigo-400',
    label: 'Waiting for peer...',
    description: 'Share the link to connect'
  }
};

export default function ConnectionStatus({ state = 'new', compact = false }) {
  const config = STATUS_CONFIG[state] || STATUS_CONFIG.new;
  const isAnimated = state === 'connecting' || state === 'waiting';

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <div className="relative">
          <div className={`w-2.5 h-2.5 rounded-full ${config.color}`} />
          {isAnimated && (
            <div className={`absolute inset-0 w-2.5 h-2.5 rounded-full ${config.color} animate-ping opacity-75`} />
          )}
        </div>
        <span className={`text-sm font-medium ${config.textColor}`}>
          {config.label}
        </span>
      </div>
    );
  }

  return (
    <div className="w-full max-w-xl mx-auto animate-fade-in">
      <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-white/5 border border-white/10 backdrop-blur-sm">
        {/* Animated pulse dot */}
        <div className="relative flex-shrink-0">
          <div className={`w-3 h-3 rounded-full ${config.color}`} />
          {isAnimated && (
            <div className={`absolute inset-0 w-3 h-3 rounded-full ${config.color} animate-ping opacity-75`} />
          )}
        </div>

        <div className="flex-1">
          <p className={`text-sm font-medium ${config.textColor}`}>
            {config.label}
          </p>
          <p className="text-xs text-white/30 mt-0.5">
            {config.description}
          </p>
        </div>

        {/* P2P badge */}
        {state === 'connected' && (
          <div className="flex-shrink-0 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">
            <span className="text-xs text-emerald-400 font-mono">P2P</span>
          </div>
        )}
      </div>
    </div>
  );
}
