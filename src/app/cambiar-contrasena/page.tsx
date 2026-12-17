'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AuthFrame, authInput, authLabel, authPrimary, blurRing, focusRing } from '@/components/auth/AuthShell';

export default function CambiarContrasenaPage() {
  const router = useRouter();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (next.length < 8) return setError('La contraseña nueva debe tener al menos 8 caracteres.');
    if (next !== confirm) return setError('Las contraseñas nuevas no coinciden.');
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/cambiar-contrasena', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.error || 'No pudimos cambiar la contraseña.');
        setLoading(false);
        return;
      }
      router.replace('/panel');
    } catch {
      setError('No pudimos conectar con el servidor.');
      setLoading(false);
    }
  }

  return (
    <AuthFrame>
      <h2 style={{ fontSize: 30, fontWeight: 800, color: '#0D1B3E', letterSpacing: '-0.03em' }}>Cambia tu contraseña</h2>
      <p style={{ fontSize: 14, color: '#6680A0', marginTop: 8, lineHeight: 1.6 }}>
        Entraste con una contraseña temporal. Elige una nueva para continuar.
      </p>
      <form onSubmit={submit} className="mt-8" noValidate>
        <label htmlFor="cp-actual" style={authLabel}>Contraseña actual (temporal)</label>
        <input id="cp-actual" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} style={authInput} onFocus={focusRing} onBlur={blurRing} />
        <label htmlFor="cp-nueva" style={{ ...authLabel, marginTop: 18 }}>Contraseña nueva</label>
        <input id="cp-nueva" type="password" autoComplete="new-password" value={next} placeholder="Mínimo 8 caracteres" onChange={(e) => setNext(e.target.value)} style={authInput} onFocus={focusRing} onBlur={blurRing} />
        <label htmlFor="cp-confirmar" style={{ ...authLabel, marginTop: 18 }}>Confirma la contraseña nueva</label>
        <input id="cp-confirmar" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} style={authInput} onFocus={focusRing} onBlur={blurRing} />
        {error && <p role="alert" style={{ fontSize: 12.5, color: '#B91C1C', marginTop: 12 }}>{error}</p>}
        <button type="submit" disabled={loading} className="w-full rounded-xl mt-7" style={{ ...authPrimary, cursor: loading ? 'default' : 'pointer', opacity: loading ? 0.8 : 1 }}>
          {loading ? 'Guardando…' : 'Guardar y continuar'}
        </button>
      </form>
    </AuthFrame>
  );
}
