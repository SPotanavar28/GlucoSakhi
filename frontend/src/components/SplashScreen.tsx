import React, { useEffect, useState } from 'react';

export const SplashScreen: React.FC = () => {
  const [entered, setEntered] = useState(false);
  const [splitting, setSplitting] = useState(false);
  const [removed, setRemoved] = useState(false);

  useEffect(() => {
    const enterFrame = requestAnimationFrame(() => {
      setEntered(true);
    });

    // 4.25s: start 750ms split-curtain reveal so it finishes at 5.0s
    const splitTimer = window.setTimeout(() => {
      setSplitting(true);
    }, 4250);

    // 5.0s: unmount splash overlay from DOM completely
    const removeTimer = window.setTimeout(() => {
      setRemoved(true);
    }, 5000);

    return () => {
      cancelAnimationFrame(enterFrame);
      window.clearTimeout(splitTimer);
      window.clearTimeout(removeTimer);
    };
  }, []);

  if (removed) return null;

  return (
    <div
      className="gs-splash-overlay"
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        pointerEvents: splitting ? 'none' : 'auto',
        overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes gsSplashFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-5px); }
        }
        @keyframes gsSplashProgress {
          0% { width: 0%; }
          100% { width: 100%; }
        }
      `}</style>

      {/* Top Curtain (50vh) */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: '50vh',
          background: 'linear-gradient(180deg, #F0FDFA 0%, #FFFFFF 100%)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          alignItems: 'center',
          paddingBottom: '26px',
          paddingLeft: '20px',
          paddingRight: '20px',
          transform: splitting ? 'translateY(-100%)' : 'translateY(0%)',
          transition: 'transform 750ms cubic-bezier(0.77, 0, 0.175, 1)',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '16px',
            opacity: entered ? 1 : 0,
            transform: entered ? 'scale(1)' : 'scale(0.95)',
            transition: 'opacity 500ms ease-out, transform 500ms ease-out',
          }}
        >
          {/* Rounded Square Icon Badge (76x76, border-radius 22px) */}
          <div
            style={{
              width: '76px',
              height: '76px',
              borderRadius: '22px',
              background: 'linear-gradient(135deg, #0D9488 0%, #115E59 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 14px 30px -8px rgba(15, 118, 110, 0.35)',
              animation: 'gsSplashFloat 2.8s ease-in-out infinite',
            }}
          >
            <svg
              width="38"
              height="38"
              viewBox="0 0 36 36"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M18 4C18 4 8 15.1 8 22.2C8 27.72 12.48 32.2 18 32.2C23.52 32.2 28 27.72 28 22.2C28 15.1 18 4 18 4Z"
                fill="rgba(255,255,255,0.22)"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M11.5 22.5H14.5L16.5 18.5L19.5 26L21.5 22.5H24.5"
                stroke="#FFFFFF"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          {/* Brand Title + Full Kannada Badge */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
            }}
          >
            <span
              style={{
                color: '#0F172A',
                fontSize: 'clamp(2.5rem, 4.5vw, 3rem)',
                fontWeight: 800,
                letterSpacing: '-0.03em',
                lineHeight: 1.05,
              }}
            >
              GlucoSakhi
            </span>
            <span
              style={{
                backgroundColor: '#CCFBF1',
                color: '#0F766E',
                borderRadius: '9999px',
                padding: '5px 14px',
                fontSize: '0.95rem',
                fontWeight: 700,
              }}
            >
              ಗ್ಲುಕೋಸಖಿ
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Curtain (50vh) */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: '50vh',
          background: 'linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 100%)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-start',
          alignItems: 'center',
          paddingTop: '26px',
          paddingLeft: '20px',
          paddingRight: '20px',
          transform: splitting ? 'translateY(100%)' : 'translateY(0%)',
          transition: 'transform 750ms cubic-bezier(0.77, 0, 0.175, 1)',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '18px',
            opacity: entered ? 1 : 0,
            transform: entered ? 'scale(1)' : 'scale(0.95)',
            transition: 'opacity 500ms ease-out, transform 500ms ease-out',
          }}
        >
          <p
            style={{
              margin: 0,
              color: '#64748B',
              fontSize: '0.95rem',
              fontWeight: 500,
              textAlign: 'center',
            }}
          >
            A Little Care, A Better Understanding.
          </p>

          {/* 200px x 5px Rounded Progress Bar */}
          <div
            style={{
              width: '200px',
              height: '5px',
              borderRadius: '9999px',
              backgroundColor: '#E2E8F0',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                borderRadius: '9999px',
                backgroundColor: '#0F766E',
                animation: 'gsSplashProgress 4.3s cubic-bezier(0.22, 1, 0.36, 1) forwards',
              }}
            />
          </div>

          <div
            style={{
              color: '#0F766E',
              fontSize: '11px',
              fontWeight: 700,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
            }}
          >
            PREPARING YOUR DASHBOARD...
          </div>
        </div>
      </div>
    </div>
  );
};
