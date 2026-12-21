'use client';

import { useState, type FormEvent } from 'react';
import { authInput, authLabel, blurRing, focusRing } from './AuthShell';

type Step = 'solicitar' | 'confirmar' | 'listo';

/** Recuperar contraseña: correo + cédula/NIT → código de 6 dígitos al correo → contraseña nueva. */
export default function RecoveryModal({ initialEmail = '', onClose, accent = '#0F2D6E', emailPlaceholder = 'nombre@empresa.com' }: { initialEmail?: string; onClose: () => void; accent?: string; emailPlaceholder?: string }) {
  const [step, setStep] = useState<Step>('solicitar');
  const [email, setEmail] = useState(initialEmail);
  const [documento, setDocumento] = useState('');
  const [codigo, setCodigo] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function call(body: Record<string, string>) {
    const res = await fetch('/api/auth/recuperar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok && data.success, error: data.error as string | undefined };
  }

  async function solicitar(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!email.trim()) return setError('Ingresa tu correo electrónico.');
    setLoading(true);
    const r = await call({ paso: 'solicitar', email, documento });
    setLoading(false);
    if (!r.ok) return setError(r.error || 'No pudimos procesar la solicitud.');
    setStep('confirmar');
  }

  async function confirmar(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(codigo.trim())) return setError('El código tiene 6 dígitos.');
    if (password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.');
    setLoading(true);
    const r = await call({ paso: 'confirmar', email, codigo, password });
    setLoading(false);
    if (!r.ok) return setError(r.error || 'No pudimos cambiar la contraseña.');
    setStep('listo');
  }

  const primary = {
    background: accent, color: 'white', border: 'none', padding: '12px', fontSize: 13, fontWeight: 700,
    cursor: loading ? 'default' : 'pointer', opacity: loading ? 0.8 : 1,
  } as const;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6" style={{ background: 'rgba(13,27,62,0.50)', backdropFilter: 'blur(3px)' }} onClick={onClose}>
      <div className="rounded-2xl p-7 w-full" style={{ maxWidth: 430, background: 'white', boxShadow: '0 24px 60px rgba(13,27,62,0.22)' }} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Recuperar contraseña">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p style={{ fontSize: 19, fontWeight: 780, color: '#0D1B3E' }}>Recuperar contraseña</p>
            <p style={{ fontSize: 12.5, color: '#6680A0', marginTop: 5 }}>
              {step === 'solicitar' && 'Verificamos tu identidad y te enviamos un código a tu correo.'}
              {step === 'confirmar' && 'Si los datos coinciden, te enviamos un código de 6 dígitos. Vale 15 minutos.'}
              {step === 'listo' && 'Tu contraseña fue actualizada. Ya puedes iniciar sesión.'}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" style={{ background: 'none', border: 'none', color: '#9BAAB8', fontSize: 20, cursor: 'pointer' }}>×</button>
        </div>

        {step === 'solicitar' && (
          <form onSubmit={solicitar} noValidate>
            <label htmlFor="rec-email" style={{ ...authLabel, marginTop: 20 }}>Correo electrónico</label>
            <input id="rec-email" type="email" autoComplete="email" value={email} placeholder={emailPlaceholder} onChange={(e) => setEmail(e.target.value)} style={authInput} onFocus={focusRing} onBlur={blurRing} />
            <label htmlFor="rec-doc" style={{ ...authLabel, marginTop: 16 }}>Cédula o NIT</label>
            <input id="rec-doc" autoComplete="off" value={documento} placeholder="Ej: 1020304050 o 900123456-7" onChange={(e) => setDocumento(e.target.value)} style={authInput} onFocus={focusRing} onBlur={blurRing} />
            <p style={{ fontSize: 11.5, color: '#6680A0', marginTop: 8 }}>Escríbelo como prefieras, con o sin puntos y con o sin guion: solo se toman los números. En el NIT puedes incluir o no el dígito de verificación. Si tu cuenta no tiene cédula o NIT registrado, puedes dejarlo vacío.</p>
            {error && <p role="alert" style={{ fontSize: 12.5, color: '#B91C1C', marginTop: 12 }}>{error}</p>}
            <button type="submit" disabled={loading} className="w-full rounded-xl mt-5" style={primary}>{loading ? 'Enviando…' : 'Enviar código'}</button>
          </form>
        )}

        {step === 'confirmar' && (
          <form onSubmit={confirmar} noValidate>
            <label htmlFor="rec-code" style={{ ...authLabel, marginTop: 20 }}>Código de 6 dígitos</label>
            <input id="rec-code" inputMode="numeric" maxLength={6} autoComplete="one-time-code" value={codigo} placeholder="000000" onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} style={{ ...authInput, letterSpacing: 6, fontWeight: 700 }} onFocus={focusRing} onBlur={blurRing} />
            <label htmlFor="rec-pass" style={{ ...authLabel, marginTop: 16 }}>Contraseña nueva</label>
            <input id="rec-pass" type="password" autoComplete="new-password" value={password} placeholder="Mínimo 8 caracteres" onChange={(e) => setPassword(e.target.value)} style={authInput} onFocus={focusRing} onBlur={blurRing} />
            {error && <p role="alert" style={{ fontSize: 12.5, color: '#B91C1C', marginTop: 12 }}>{error}</p>}
            <button type="submit" disabled={loading} className="w-full rounded-xl mt-5" style={primary}>{loading ? 'Guardando…' : 'Cambiar contraseña'}</button>
          </form>
        )}

        {step === 'listo' && (
          <button type="button" onClick={onClose} className="w-full rounded-xl mt-5" style={primary}>Volver al inicio de sesión</button>
        )}
      </div>
    </div>
  );
}
