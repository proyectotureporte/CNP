'use client';

import { useEffect, useState, type FormEvent } from 'react';
import InterAppScope from '@/components/layout/InterAppScope';
import RecoveryModal from '@/components/auth/RecoveryModal';
import './inter-estatica.css';

const REMEMBER_KEY = 'cnp-portal-cliente-correo';

/** Acceso de los clientes persona natural y empresa (diseño «Portal oficial de clientes»). */
function ClientPortalLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [showRecovery, setShowRecovery] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // «Recordar mi cuenta»: guarda solo el correo en este navegador (la contraseña la recuerda el gestor de contraseñas del navegador).
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(REMEMBER_KEY);
      if (saved) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- lectura única de localStorage tras hidratar
        setEmail(saved);
      }
    } catch {
      /* almacenamiento no disponible */
    }
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError(email.trim() ? 'Ingresa tu contraseña.' : 'Ingresa tu correo electrónico.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, portal: 'cliente' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.error || 'No pudimos iniciar sesión.');
        setLoading(false);
        return;
      }
      try {
        if (remember) window.localStorage.setItem(REMEMBER_KEY, email.trim().toLowerCase());
        else window.localStorage.removeItem(REMEMBER_KEY);
      } catch {
        /* almacenamiento no disponible */
      }
      window.location.assign(data.data.redirect || '/panel');
    } catch {
      setError('No pudimos conectar con el servidor. Inténtalo de nuevo.');
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen w-full relative overflow-hidden px-8 py-10"
      style={{ background: 'linear-gradient(135deg, #F4F9FF 0%, #FFFFFF 52%, #EDF5FF 100%)' }}>
      <div className="absolute rounded-full" style={{ width: 420, height: 420, left: -250, top: -260, background: '#E1EEFF' }} />
      <div className="absolute rounded-full" style={{ width: 360, height: 360, right: -235, bottom: -235, background: '#D9E9FF' }} />
      <div className="absolute rounded-full" style={{ width: 360, height: 360, right: -160, top: -220, border: '1.5px solid #93C5FD' }} />

      <div className="relative mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12 items-center" style={{ maxWidth: 1280, minHeight: 'calc(100vh - 80px)' }}>
        <div className="px-4 lg:px-8">
          <div className="flex items-center gap-5">
            <div className="flex items-center justify-center" style={{ borderRadius: 16, width: 72, height: 72, background: 'linear-gradient(145deg, #10274A, #07162F)', boxShadow: '0 12px 26px rgba(15,45,110,0.22)' }}>
              <div className="text-center">
                <span style={{ fontSize: 20, fontWeight: 800, color: 'white', letterSpacing: '0.04em' }}>CNP</span>
                <div className="mx-auto mt-1 rounded-full" style={{ width: 23, height: 3, background: '#38BDF8' }} />
              </div>
            </div>
            <div className="h-12 w-px" style={{ background: '#9BAAB8' }} />
            <p style={{ fontSize: 18, fontWeight: 800, color: '#0D1B3E', lineHeight: 1.25 }}>Centro Nacional<br />de Pruebas</p>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full mt-10"
            style={{ background: '#E6F2FF', color: '#1464D2', fontSize: 10.5, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', padding: '7px 13px' }}>
              <span className="rounded-full" style={{ width: 7, height: 7, background: '#10B981' }} />
              Portal oficial de clientes
          </div>
          <h1 style={{ fontSize: 43, fontWeight: 800, color: '#0D1B3E', lineHeight: 1.12, letterSpacing: '-0.035em', marginTop: 22 }}>Tus procesos,<br />en un solo lugar</h1>
          <p style={{ fontSize: 15.5, color: '#6680A0', lineHeight: 1.7, marginTop: 20, maxWidth: 420 }}>
            Accede a la trazabilidad completa de tus procesos periciales con la coordinación y respaldo de CNP.
          </p>

          <div className="relative mt-10 hidden sm:block" style={{ height: 240 }}>
            <div className="absolute rounded-full" style={{ width: 360, height: 190, left: 22, top: 20, background: 'linear-gradient(135deg, #E0EEFF, #B9D6FF)' }} />
            <div className="absolute" style={{ borderRadius: 12, width: 310, height: 178, left: 88, top: 30, background: 'linear-gradient(145deg, #416AA5, #173967)', transform: 'rotate(-2deg)', boxShadow: '0 18px 30px rgba(24,63,112,0.18)', padding: 10 }}>
              <div className="h-full p-4" style={{ borderRadius: 8, background: '#F8FBFF' }}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center justify-center" style={{ borderRadius: 6, width: 28, height: 28, background: '#0F2D6E', color: 'white', fontSize: 8, fontWeight: 800 }}>CNP</div>
                  <div className="flex gap-1"><span className="rounded-full" style={{ width: 5, height: 5, background: '#D6E3F3' }} /><span className="rounded-full" style={{ width: 5, height: 5, background: '#D6E3F3' }} /></div>
                </div>
                {[1, 2, 3].map(item => (
                  <div key={item} className="flex items-center gap-3 mb-3">
                    <div className="rounded-full flex items-center justify-center" style={{ width: 20, height: 20, background: '#ECFDF5', color: '#10B981' }}>
                      <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4l2.5 2.5L9 1" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </div>
                    <div className="rounded-full" style={{ width: 110 + item * 15, height: 7, background: '#D8E4F3' }} />
                  </div>
                ))}
              </div>
            </div>
            <div className="absolute flex items-center justify-center" style={{ borderRadius: 12, width: 52, height: 52, left: 56, top: 0, background: 'white', color: '#1D4ED8', boxShadow: '0 9px 20px rgba(29,78,216,0.12)' }}>
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M6 2h7l4 4v14H6V2zm7 0v4h4M9 11h5M9 15h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </div>
            <div className="absolute flex items-center justify-center" style={{ borderRadius: 12, width: 52, height: 52, right: 70, top: 4, background: '#7CB3FF', color: 'white', boxShadow: '0 9px 20px rgba(29,78,216,0.15)' }}>
              <svg width="23" height="23" viewBox="0 0 24 24" fill="none"><path d="M12 2l7 3v6c0 5-3 8-7 10-4-2-7-5-7-10V5l7-3z" stroke="currentColor" strokeWidth="1.6" /></svg>
            </div>
          </div>
        </div>

        <div className="p-9 lg:p-12" style={{ borderRadius: 24, background: 'rgba(255,255,255,0.94)', boxShadow: '0 25px 60px rgba(36,83,145,0.14)', border: '1px solid rgba(219,234,254,0.9)' }}>
          <h2 style={{ fontSize: 32, fontWeight: 800, color: '#0D1B3E', letterSpacing: '-0.025em' }}>Bienvenido</h2>
          <p style={{ fontSize: 14.5, color: '#6680A0', marginTop: 5 }}>Inicia sesión en tu portal de clientes</p>

          <form onSubmit={submit} className="mt-9">
            <label htmlFor="cliente-email" style={{ fontSize: 12.5, fontWeight: 700, color: '#24466E', display: 'block', marginBottom: 7 }}>Correo electrónico</label>
            <div className="relative">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={{ position: 'absolute', left: 16, top: 15, color: '#5579A5' }}><rect x="2" y="4" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.3" /><path d="M3 5l6 5 6-5" stroke="currentColor" strokeWidth="1.3" /></svg>
              <input id="cliente-email" type="email" autoComplete="username" value={email} onChange={event => { setEmail(event.target.value); setError(''); }} placeholder="ejemplo@correo.com"
                style={{ width: '100%', border: '1.5px solid #D6E3F3', borderRadius: 10, padding: '13px 14px 13px 48px', fontSize: 13.5, color: '#0F1923', outline: 'none', background: 'white' }} />
            </div>

            <label htmlFor="cliente-password" style={{ fontSize: 12.5, fontWeight: 700, color: '#24466E', display: 'block', marginTop: 22, marginBottom: 7 }}>Contraseña</label>
            <div className="relative">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={{ position: 'absolute', left: 16, top: 15, color: '#5579A5' }}><path d="M5 8V6a4 4 0 018 0v2M4 8h10v8H4V8z" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <input id="cliente-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={event => { setPassword(event.target.value); setError(''); }} placeholder="Ingresa tu contraseña"
                style={{ width: '100%', border: '1.5px solid #D6E3F3', borderRadius: 10, padding: '13px 48px', fontSize: 13.5, color: '#0F1923', outline: 'none', background: 'white' }} />
              <button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} style={{ position: 'absolute', right: 14, top: 12, background: 'none', border: 'none', color: '#5579A5', cursor: 'pointer' }}>
                <svg width="19" height="19" viewBox="0 0 19 19" fill="none"><path d="M2 9.5C3.2 5.8 6.3 4 9.5 4S15.8 5.8 17 9.5c-1.2 3.7-4.3 5.5-7.5 5.5S3.2 13.2 2 9.5z" stroke="currentColor" strokeWidth="1.3" /><circle cx="9.5" cy="9.5" r="2.2" stroke="currentColor" strokeWidth="1.3" /></svg>
              </button>
            </div>

            <div className="flex items-center justify-between mt-5">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)} style={{ accentColor: '#1D4ED8', width: 16, height: 16 }} />
                <span style={{ fontSize: 12, color: '#315A89' }}>Recordar mi cuenta</span>
              </label>
              <button type="button" onClick={() => setShowRecovery(true)} style={{ background: 'none', border: 'none', color: '#1464D2', textDecoration: 'underline', fontSize: 12, cursor: 'pointer' }}>¿Olvidaste tu contraseña?</button>
            </div>

            {error && <p role="alert" style={{ fontSize: 12.5, color: '#B91C1C', marginTop: 12 }}>{error}</p>}

            <button type="submit" disabled={loading} className="w-full mt-8 flex items-center justify-center gap-3"
              style={{ borderRadius: 12, background: 'linear-gradient(90deg, #1648A5, #1152BA)', color: 'white', border: 'none', padding: '14px', fontSize: 13.5, fontWeight: 700, cursor: loading ? 'default' : 'pointer', opacity: loading ? 0.8 : 1, boxShadow: '0 10px 20px rgba(22,72,165,0.18)' }}>
              {loading ? 'Ingresando…' : 'Ingresar al portal'}
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <div className="flex items-center justify-center gap-2 mt-4" style={{ color: '#7690AE' }}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" style={{ color: '#10B981' }}><path d="M5 7V5a3 3 0 016 0v2M4 7h8v7H4V7z" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <p style={{ fontSize: 10.5 }}>Acceso protegido para clientes con cuenta o invitación activa</p>
            </div>
          </form>

        </div>
      </div>

      {showRecovery && <RecoveryModal initialEmail={email} onClose={() => setShowRecovery(false)} accent="#1648A5" emailPlaceholder="ejemplo@correo.com" />}
    </div>
  );
}

export default function PortalClientePage() {
  return (
    <InterAppScope>
      <div className="min-h-screen flex portal-cliente-raiz" style={{ background: '#F4F6FA', fontSize: 14, lineHeight: 1.5, WebkitFontSmoothing: 'antialiased', MozOsxFontSmoothing: 'grayscale' }}>
        <ClientPortalLogin />
      </div>
    </InterAppScope>
  );
}
