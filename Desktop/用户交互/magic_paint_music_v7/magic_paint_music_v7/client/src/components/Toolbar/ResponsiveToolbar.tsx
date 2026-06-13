import React, { useState, useEffect } from 'react';
import { BrushConfig } from '@/canvas/strokeCore';

interface ResponsiveToolbarProps {
  activeBrush: BrushConfig;
  onBrushChange: (brush: BrushConfig) => void;
  onToggleMute: () => void;
  isMuted: boolean;
  brushes: BrushConfig[];
}

export const ResponsiveToolbar: React.FC<ResponsiveToolbarProps> = ({
  activeBrush,
  onBrushChange,
  onToggleMute,
  isMuted,
  brushes,
}) => {
  const [isMobile, setIsMobile] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const DesktopToolbar = () => (
    <div className="flex items-center gap-2 px-4 py-2 bg-black/50 backdrop-blur-md rounded-2xl">
      {brushes.map((brush) => (
        <button
          key={brush.id}
          onClick={() => onBrushChange(brush)}
          className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-200 ${
            activeBrush.id === brush.id
              ? 'bg-white/20 scale-110'
              : 'bg-white/5 hover:bg-white/10'
          }`}
          aria-label={brush.label}
          title={brush.label}
        >
          <span className="text-xl">{brush.icon}</span>
        </button>
      ))}
      <div className="w-px h-8 bg-white/20 mx-2" />
      <button
        onClick={onToggleMute}
        className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-200 ${
          isMuted ? 'bg-red-500/30' : 'bg-white/5 hover:bg-white/10'
        }`}
        aria-label={isMuted ? '取消静音' : '静音'}
        title={isMuted ? '取消静音 (M)' : '静音 (M)'}
      >
        <span className="text-xl">{isMuted ? '🔇' : '🔊'}</span>
      </button>
    </div>
  );

  const MobileToolbar = () => (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
      <button
        onClick={() => setIsMenuOpen(!isMenuOpen)}
        className="w-14 h-14 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/30 active:scale-95 transition-transform"
        aria-label="打开工具栏"
      >
        <span className="text-2xl">{activeBrush.icon}</span>
      </button>

      {isMenuOpen && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 flex flex-col gap-3">
          {brushes.map((brush, index) => (
            <button
              key={brush.id}
              onClick={() => {
                onBrushChange(brush);
                setIsMenuOpen(false);
              }}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-200 ${
                activeBrush.id === brush.id
                  ? 'bg-white/30 scale-110'
                  : 'bg-black/60 backdrop-blur-md'
              }`}
              style={{
                animation: `fadeInUp 0.3s ease-out ${index * 0.05}s both`,
              }}
              aria-label={brush.label}
            >
              <span className="text-xl">{brush.icon}</span>
            </button>
          ))}
          <div className="w-px h-4" />
          <button
            onClick={() => {
              onToggleMute();
              setIsMenuOpen(false);
            }}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-200 ${
              isMuted ? 'bg-red-500/50' : 'bg-black/60 backdrop-blur-md'
            }`}
            aria-label={isMuted ? '取消静音' : '静音'}
          >
            <span className="text-xl">{isMuted ? '🔇' : '🔊'}</span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      <style>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
      {isMobile ? <MobileToolbar /> : <DesktopToolbar />}
    </>
  );
};
