// App.jsx — Root component with routing
// Wraps all pages with Navbar, Footer, and ParticleBackground

import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ParticleBackground from './components/ParticleBackground';
import HomePage from './pages/HomePage';
import SendPage from './pages/SendPage';
import ReceivePage from './pages/ReceivePage';

export default function App() {
  return (
    <Router>
      <div className="min-h-screen bg-[#0a0a1a] text-white font-outfit flex flex-col relative overflow-x-hidden">
        {/* Animated particle background */}
        <ParticleBackground />

        {/* Global gradient orbs */}
        <div className="fixed inset-0 pointer-events-none z-0">
          <div className="absolute top-[-20%] right-[-10%] w-[600px] h-[600px] rounded-full bg-indigo-600/8 blur-[120px]" />
          <div className="absolute bottom-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-purple-600/8 blur-[120px]" />
        </div>

        {/* Navigation */}
        <Navbar />

        {/* Main content */}
        <main className="flex-1 flex flex-col">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/send" element={<SendPage />} />
            <Route path="/room/:roomId" element={<ReceivePage />} />
          </Routes>
        </main>

        {/* Footer */}
        <Footer />

        {/* Toast notifications */}
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: 'rgba(15, 15, 35, 0.9)',
              color: '#e2e8f0',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              backdropFilter: 'blur(12px)',
              borderRadius: '12px',
              fontSize: '14px'
            }
          }}
        />
      </div>
    </Router>
  );
}
