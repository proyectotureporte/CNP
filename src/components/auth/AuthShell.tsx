'use client';

import type { CSSProperties, ReactNode } from 'react';
import InterAppScope from '@/components/layout/InterAppScope';

/** Panel de marca (lado izquierdo del login) con los dos logos oficiales. */
export function BrandSide() {
  return (
    <div
      className="hidden lg:flex relative flex-col justify-between overflow-hidden px-14 py-12"
      style={{ width: '48%', background: 'linear-gradient(150deg, #081B45 0%, #0F2D6E 48%, #1D4ED8 100%)' }}
    >
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">
        <path d="M-40 640C120 560 210 700 360 620S580 470 660 520" stroke="white" strokeOpacity="0.12" strokeWidth="1.5" />
        <path d="M-40 690C130 610 230 750 380 670S590 520 660 570" stroke="white" strokeOpacity="0.09" strokeWidth="1.5" />
        <path d="M-40 740C140 660 250 800 400 720S600 570 660 620" stroke="white" strokeOpacity="0.07" strokeWidth="1.5" />
        <path d="M640 -20C560 120 420 130 360 250S300 420 140 460S-20 400 -60 440" stroke="white" strokeOpacity="0.10" strokeWidth="1.5" />
        <path d="M660 40C580 170 450 180 400 290S350 450 190 490" stroke="white" strokeOpacity="0.07" strokeWidth="1.5" />
        <circle cx="520" cy="130" r="150" stroke="white" strokeOpacity="0.06" strokeWidth="1.5" />
      </svg>

      <div className="relative flex items-center gap-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/logo-peritus-white.png" alt="Peritus" style={{ height: 36, width: 'auto', display: 'block' }} />
        <span className="self-stretch" style={{ width: 1, background: 'rgba(255,255,255,0.3)', margin: '2px 0' }} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/logo-cnp-white.png" alt="Centro Nacional de Pruebas" style={{ height: 32, width: 'auto', display: 'block' }} />
      </div>

      <div className="relative" style={{ maxWidth: 440 }}>
        <h1 style={{ fontSize: 50, fontWeight: 800, color: 'white', lineHeight: 1.06, letterSpacing: '-0.035em' }}>
          Gestiona tus casos con confianza
        </h1>
        <p style={{ fontSize: 16, color: 'rgba(255,255,255,0.72)', lineHeight: 1.65, marginTop: 20 }}>
          Accede a la información de tus procesos periciales, consulta su estado y realiza seguimiento desde un solo lugar.
        </p>
      </div>

      <p className="relative" style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>
        © 2026 Centro Nacional de Pruebas. Todos los derechos reservados.
      </p>
    </div>
  );
}

export const authInput: CSSProperties = {
  width: '100%', border: '1.5px solid #D6E3F3', borderRadius: 10, padding: '13px 14px', fontSize: 14, color: '#0F1923',
  outline: 'none', background: 'white', fontFamily: 'inherit',
};
export const authLabel: CSSProperties = { fontSize: 12.5, fontWeight: 700, color: '#24466E', display: 'block', marginBottom: 7 };
export const authPrimary: CSSProperties = {
  background: 'linear-gradient(90deg, #0F2D6E, #1D4ED8)', color: 'white', border: 'none', padding: '14px', fontSize: 14,
  fontWeight: 750, boxShadow: '0 10px 20px rgba(15,45,110,0.2)',
};

export function focusRing(e: React.FocusEvent<HTMLInputElement>) {
  e.currentTarget.style.borderColor = '#1D4ED8';
  e.currentTarget.style.boxShadow = '0 0 0 3px rgba(29,78,216,0.12)';
}
export function blurRing(e: React.FocusEvent<HTMLInputElement>) {
  e.currentTarget.style.borderColor = '#D6E3F3';
  e.currentTarget.style.boxShadow = 'none';
}

/** Marco de las pantallas de acceso: marca a la izquierda, formulario a la derecha. */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <InterAppScope>
      <div className="min-h-screen flex" style={{ background: 'white' }}>
        <BrandSide />
        <div className="flex-1 flex flex-col px-8 py-10 bg-white">
          <div className="flex-1 flex items-center w-full mx-auto" style={{ maxWidth: 400 }}>
            <div className="w-full py-10">{children}</div>
          </div>
        </div>
      </div>
    </InterAppScope>
  );
}
