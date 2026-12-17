'use client';

import { useState, type FormEvent } from 'react';
import { AuthFrame, authInput, authLabel, authPrimary, blurRing, focusRing } from '@/components/auth/AuthShell';
import RecoveryModal from '@/components/auth/RecoveryModal';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showRecovery, setShowRecovery] = useState(false);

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
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.error || 'No pudimos iniciar sesión.');
        setLoading(false);
        return;
      }
      // Navegación completa: la cookie de sesión ya está puesta y cada rol aterriza en su panel.
      window.location.assign(data.data.redirect || '/panel');
    } catch {
      setError('No pudimos conectar con el servidor. Inténtalo de nuevo.');
      setLoading(false);
    }
  }

  return (
    <AuthFrame>
      <h2 style={{ fontSize: 32, fontWeight: 800, color: '#0D1B3E', letterSpacing: '-0.03em' }}>¡Bienvenido de nuevo!</h2>

      <form onSubmit={submit} className="mt-9" noValidate>
        <label htmlFor="login-email" style={authLabel}>Correo electrónico</label>
        <input id="login-email" type="email" autoComplete="username" value={email} placeholder="nombre@empresa.com"
          onChange={(e) => { setEmail(e.target.value); setError(''); }} style={authInput} onFocus={focusRing} onBlur={blurRing} />

        <label htmlFor="login-password" style={{ ...authLabel, marginTop: 20 }}>Contraseña</label>
        <div className="relative">
          <input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} placeholder="Ingresa tu contraseña"
            onChange={(e) => { setPassword(e.target.value); setError(''); }} style={{ ...authInput, paddingRight: 48 }} onFocus={focusRing} onBlur={blurRing} />
          <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            style={{ position: 'absolute', right: 14, top: 13, background: 'none', border: 'none', color: '#5579A5', cursor: 'pointer' }}>
            <svg width="19" height="19" viewBox="0 0 19 19" fill="none"><path d="M2 9.5C3.2 5.8 6.3 4 9.5 4S15.8 5.8 17 9.5c-1.2 3.7-4.3 5.5-7.5 5.5S3.2 13.2 2 9.5z" stroke="currentColor" strokeWidth="1.3" /><circle cx="9.5" cy="9.5" r="2.2" stroke="currentColor" strokeWidth="1.3" />{showPassword && <path d="M3 16L16 3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />}</svg>
          </button>
        </div>

        {error && <p role="alert" style={{ fontSize: 12.5, color: '#B91C1C', marginTop: 12 }}>{error}</p>}

        <button type="submit" disabled={loading} className="w-full rounded-xl mt-7"
          style={{ ...authPrimary, cursor: loading ? 'default' : 'pointer', opacity: loading ? 0.8 : 1 }}>
          {loading ? 'Ingresando…' : 'Iniciar sesión'}
        </button>
        <div className="text-center mt-5">
          <button type="button" onClick={() => setShowRecovery(true)}
            style={{ background: 'none', border: 'none', color: '#1D4ED8', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
            ¿Olvidaste tu contraseña?
          </button>
        </div>
      </form>

      {showRecovery && <RecoveryModal initialEmail={email} onClose={() => setShowRecovery(false)} />}
    </AuthFrame>
  );
}
