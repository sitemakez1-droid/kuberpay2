/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import kuberLogoImg from '../assets/images/kuber_pay_logo_1784601519824.jpg';

interface LogoProps {
  variant?: 'horizontal' | 'vertical' | 'square' | 'favicon' | 'login' | 'dashboard';
  className?: string;
  showTagline?: boolean;
  size?: number;
}

export default function KuberLogo({
  variant = 'horizontal',
  className = '',
  showTagline = true,
  size,
}: LogoProps) {
  const [imgError, setImgError] = useState(false);

  // SVG Graphic part of the Logo: Gold Coin + Shield + Rupee + Upward Arrow
  const renderGraphic = (defaultSize = 40) => {
    const graphicSize = size || defaultSize;

    if (!imgError) {
      return (
        <img
          src={kuberLogoImg}
          alt="KUBER PAY Logo"
          style={{ width: graphicSize, height: graphicSize }}
          className="shrink-0 object-contain rounded-xl shadow-xs"
          onError={() => setImgError(true)}
        />
      );
    }

    return (
      <svg
        width={graphicSize}
        height={graphicSize}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        <defs>
          {/* Royal Blue Gradients */}
          <linearGradient id="shieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0B5ED7" />
            <stop offset="100%" stopColor="#052E70" />
          </linearGradient>
          
          {/* Premium Metallic Gold Gradients */}
          <linearGradient id="goldCoinGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFE066" />
            <stop offset="35%" stopColor="#D4AF37" />
            <stop offset="100%" stopColor="#996515" />
          </linearGradient>

          <linearGradient id="goldInnerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFF" stopOpacity={0.8} />
            <stop offset="50%" stopColor="#D4AF37" />
            <stop offset="100%" stopColor="#6E4400" />
          </linearGradient>

          <linearGradient id="arrowGrad" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#4BB543" />
            <stop offset="100%" stopColor="#2E7D32" />
          </linearGradient>

          {/* Glow Filters */}
          <filter id="goldGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#D4AF37" floodOpacity="0.4" />
          </filter>
        </defs>

        {/* 1. Secure Shield Background (Royal Blue) */}
        <path
          d="M50 8C65 8 82 14 82 32C82 56 66 76 50 92C34 76 18 56 18 32C18 14 35 8 50 8Z"
          fill="url(#shieldGrad)"
          stroke="#FFFFFF"
          strokeWidth="3"
          filter="drop-shadow(0px 4px 6px rgba(0, 0, 0, 0.2))"
        />

        {/* 2. Golden Coin Centered */}
        <circle
          cx="50"
          cy="48"
          r="24"
          fill="url(#goldCoinGrad)"
          stroke="#FFFFFF"
          strokeWidth="2"
          filter="url(#goldGlow)"
        />
        <circle
          cx="50"
          cy="48"
          r="19"
          fill="none"
          stroke="url(#goldInnerGrad)"
          strokeWidth="2"
        />

        {/* 3. Indian Rupee symbol (₹) centered in Gold Coin */}
        <path
          d="M40 37H60M40 43H56M40 37V48C45 48 52 47 54 43M40 48L58 61"
          stroke="#1E1E1E"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M40 37H60M40 43H56"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* 4. Upward Arrow integrated into bottom-right of the coin */}
        <g filter="drop-shadow(0px 2px 3px rgba(0,0,0,0.3))">
          <path
            d="M68 56L82 42M82 42H72M82 42V52"
            stroke="#FFE066"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M68 56L82 42M82 42H72M82 42V52"
            stroke="#4BB543"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    );
  };

  // Layout switcher
  if (variant === 'favicon') {
    return <div className={`inline-flex items-center justify-center ${className}`}>{renderGraphic(32)}</div>;
  }

  if (variant === 'square') {
    return (
      <div className={`flex flex-col items-center justify-center p-6 bg-white rounded-2xl shadow-xl border border-gray-100 text-center ${className}`}>
        {renderGraphic(72)}
        <h1 className="mt-4 font-sans text-2xl font-extrabold tracking-tight text-gray-900">
          KUBER <span className="text-[#D4AF37]">PAY</span>
        </h1>
        {showTagline && (
          <p className="mt-1 font-sans text-xs font-semibold tracking-widest text-[#0B5ED7] uppercase">
            Secure • Fast • Trusted
          </p>
        )}
      </div>
    );
  }

  if (variant === 'login') {
    return (
      <div className={`flex flex-col items-center justify-center text-center ${className}`}>
        <div className="relative p-1 bg-gradient-to-br from-[#0B5ED7] to-[#D4AF37] rounded-2xl shadow-lg">
          <div className="bg-white p-3 rounded-xl">
            {renderGraphic(64)}
          </div>
        </div>
        <h1 className="mt-4 font-sans text-3xl font-extrabold tracking-tight text-slate-900">
          KUBER <span className="text-[#0B5ED7]">PAY</span>
        </h1>
        {showTagline && (
          <p className="mt-1.5 font-sans text-xs font-bold tracking-[0.25em] text-[#D4AF37] uppercase">
            Secure • Fast • Trusted
          </p>
        )}
      </div>
    );
  }

  if (variant === 'dashboard') {
    return (
      <div className={`flex items-center gap-3 ${className}`}>
        <div className="bg-white/10 p-1.5 rounded-lg border border-white/20">
          {renderGraphic(36)}
        </div>
        <div>
          <h2 className="font-sans text-lg font-black tracking-tight text-white leading-none">
            KUBER <span className="text-[#D4AF37]">PAY</span>
          </h2>
          {showTagline && (
            <span className="text-[9px] font-bold tracking-widest text-[#D4AF37]/80 uppercase block mt-1">
              FINTECH SERVICES
            </span>
          )}
        </div>
      </div>
    );
  }

  // Default: Horizontal
  return (
    <div className={`flex items-center gap-3.5 ${className}`}>
      {renderGraphic(44)}
      <div className="flex flex-col justify-center">
        <span className="font-sans text-2xl font-black tracking-tight text-slate-900 leading-none">
          KUBER <span className="text-[#0B5ED7]">PAY</span>
        </span>
        {showTagline && (
          <span className="font-sans text-[10px] font-bold tracking-widest text-slate-500 uppercase mt-1">
            Secure • Fast • Trusted
          </span>
        )}
      </div>
    </div>
  );
}
