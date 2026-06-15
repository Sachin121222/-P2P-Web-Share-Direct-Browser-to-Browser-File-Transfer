// Footer — Minimal footer with attribution

export default function Footer() {
  return (
    <footer className="relative z-10 border-t border-white/5 py-6 mt-auto">
      <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-3">
        <p className="text-white/30 text-sm">
          Built with WebRTC · Files never touch the server
        </p>
        <div className="flex items-center gap-4 text-white/20 text-xs">
          <span>MARS Open Projects 2026</span>
          <span>·</span>
          <span>P2P Web Share</span>
        </div>
      </div>
    </footer>
  );
}
