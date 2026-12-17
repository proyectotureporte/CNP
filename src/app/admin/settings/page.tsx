"use client";

import { useEffect, useState } from "react";
import { Settings, Mail, CreditCard } from "lucide-react";
import PasswordChangeForm from "@/components/crm/PasswordChangeForm";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

// Item 17: buzones por tipo de destinatario, guardados en system_setting.
const MAILBOX_KEYS = [
  { key: "email_admin", label: "Correo del administrador", hint: "Recibe alertas internas clave (cambios de estado, propuestas, pagos)" },
  { key: "email_comite", label: "Correo del comité", hint: "Recibe decisiones de comité y planes de trabajo por revisar" },
  { key: "email_comunicaciones", label: "Correo de comunicaciones", hint: "Recibe avisos de leads y formularios web" },
] as const;

const PAYMENT_ACCOUNT_KEYS = [
  { key: "payment_account_cnp", brand: "CNP" },
  { key: "payment_account_peritus", brand: "PERITUS" },
] as const;

type PaymentAccountFields = { banco: string; tipoCuenta: string; numeroCuenta: string; titular: string; nit: string };
const EMPTY_ACCOUNT: PaymentAccountFields = { banco: "", tipoCuenta: "", numeroCuenta: "", titular: "", nit: "" };

export default function AdminSettingsPage() {
  const [successMessage, setSuccessMessage] = useState("");
  const [mailboxes, setMailboxes] = useState<Record<string, string>>({});
  const [mailboxSaving, setMailboxSaving] = useState(false);
  const [mailboxMessage, setMailboxMessage] = useState("");
  const [paymentAccounts, setPaymentAccounts] = useState<Record<string, PaymentAccountFields>>({
    payment_account_cnp: { ...EMPTY_ACCOUNT },
    payment_account_peritus: { ...EMPTY_ACCOUNT },
  });
  const [accountSaving, setAccountSaving] = useState(false);
  const [accountMessage, setAccountMessage] = useState("");

  useEffect(() => {
    async function loadSettings() {
      try {
        const res = await fetch("/api/settings");
        const data = await res.json();
        if (data.success) {
          const map: Record<string, string> = {};
          for (const s of data.data as Array<{ key: string; value: string | null }>) {
            map[s.key] = s.value ?? "";
          }
          setMailboxes(map);
          setPaymentAccounts((current) => {
            const next = { ...current };
            for (const { key } of PAYMENT_ACCOUNT_KEYS) {
              try {
                const parsed = JSON.parse(map[key] || "{}") as Partial<PaymentAccountFields>;
                next[key] = { ...EMPTY_ACCOUNT, ...parsed };
              } catch {
                next[key] = { ...EMPTY_ACCOUNT };
              }
            }
            return next;
          });
        }
      } catch {
        /* ignore */
      }
    }
    loadSettings();
  }, []);

  async function handleSaveMailboxes() {
    setMailboxSaving(true);
    setMailboxMessage("");
    try {
      for (const { key, hint } of MAILBOX_KEYS) {
        await fetch("/api/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key, value: mailboxes[key] ?? "", description: hint }),
        });
      }
      setMailboxMessage("Correos guardados correctamente.");
      setTimeout(() => setMailboxMessage(""), 5000);
    } catch {
      setMailboxMessage("Error guardando los correos.");
    } finally {
      setMailboxSaving(false);
    }
  }

  async function handleSavePaymentAccounts() {
    setAccountSaving(true);
    setAccountMessage("");
    try {
      for (const { key, brand } of PAYMENT_ACCOUNT_KEYS) {
        const response = await fetch("/api/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key, value: JSON.stringify(paymentAccounts[key]), description: `Cuenta de ${brand} visible para el cliente final` }),
        });
        const payload = await response.json();
        if (!payload.success) throw new Error(payload.error || "Error guardando la cuenta");
      }
      setAccountMessage("Cuentas de pago guardadas correctamente.");
    } catch (saveError) {
      setAccountMessage(saveError instanceof Error ? saveError.message : "Error guardando las cuentas.");
    } finally {
      setAccountSaving(false);
    }
  }

  function handlePasswordChangeSuccess() {
    setSuccessMessage("Contraseña cambiada correctamente.");
    setTimeout(() => setSuccessMessage(""), 5000);
  }

  return (
    <>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#2969b0]/10">
              <Settings className="h-5 w-5" style={{ color: '#2969b0' }} />
            </div>
            <div>
              <h1 className="text-2xl font-bold" style={{ color: '#1b5697' }}>Configuración</h1>
              <p className="text-sm text-muted-foreground">
                Ajustes de seguridad y preferencias del sistema
              </p>
            </div>
          </div>
        </div>

        {/* Item 17: separación de destinatarios de correo */}
        <div className="mx-auto mb-8 max-w-lg rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#2969b0]/10">
              <Mail className="h-5 w-5 text-[#2969b0]" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Correos por tipo de destinatario</h2>
              <p className="text-xs text-gray-500">
                Cada tipo de alerta se envía a su buzón. Si un buzón queda vacío, solo se genera la alerta interna.
              </p>
            </div>
          </div>
          <div className="space-y-4">
            {MAILBOX_KEYS.map(({ key, label, hint }) => (
              <div key={key} className="space-y-1.5">
                <Label htmlFor={key}>{label}</Label>
                <Input
                  id={key}
                  type="email"
                  placeholder="correo@cnp.com.co"
                  value={mailboxes[key] ?? ""}
                  onChange={(e) => setMailboxes((prev) => ({ ...prev, [key]: e.target.value }))}
                />
                <p className="text-xs text-gray-500">{hint}</p>
              </div>
            ))}
            {mailboxMessage && (
              <p className={`text-sm font-medium ${mailboxMessage.startsWith("Error") ? "text-red-600" : "text-green-700"}`}>
                {mailboxMessage}
              </p>
            )}
            <div className="flex justify-end">
              <Button onClick={handleSaveMailboxes} disabled={mailboxSaving}>
                {mailboxSaving ? "Guardando..." : "Guardar correos"}
              </Button>
            </div>
          </div>
        </div>

        <div className="mx-auto mb-8 max-w-4xl rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#2969b0]/10"><CreditCard className="h-5 w-5 text-[#2969b0]" /></div>
            <div><h2 className="text-lg font-semibold text-gray-900">Cuentas para pagos del cliente final</h2><p className="text-xs text-gray-500">El portal muestra automáticamente la cuenta que corresponde a la marca de cada caso.</p></div>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            {PAYMENT_ACCOUNT_KEYS.map(({ key, brand }) => (
              <div key={key} className="space-y-3 rounded-lg border p-4">
                <h3 className="font-semibold">{brand}</h3>
                {([['banco', 'Banco'], ['tipoCuenta', 'Tipo de cuenta'], ['numeroCuenta', 'Número de cuenta'], ['titular', 'Titular'], ['nit', 'NIT / documento']] as const).map(([field, label]) => (
                  <div key={field} className="space-y-1.5"><Label htmlFor={`${key}-${field}`}>{label}</Label><Input id={`${key}-${field}`} value={paymentAccounts[key]?.[field] || ""} onChange={(event) => setPaymentAccounts((current) => ({ ...current, [key]: { ...current[key], [field]: event.target.value } }))} /></div>
                ))}
              </div>
            ))}
          </div>
          {accountMessage && <p className={`mt-4 text-sm ${accountMessage.startsWith("Error") ? "text-red-600" : "text-green-700"}`}>{accountMessage}</p>}
          <div className="mt-4 flex justify-end"><Button onClick={handleSavePaymentAccounts} disabled={accountSaving}>{accountSaving ? "Guardando..." : "Guardar cuentas"}</Button></div>
        </div>

        <div className="mx-auto max-w-lg rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          {/* Section Header */}
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#2969b0]/10">
              <svg
                className="h-5 w-5 text-[#2969b0]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Cambiar mi contraseña
              </h2>
              <p className="text-xs text-gray-500">
                Actualiza la contraseña de acceso al panel
              </p>
            </div>
          </div>

          {/* Success Message */}
          {successMessage && (
            <div
              className="mb-6 flex items-center gap-3 rounded-xl border border-green-100 bg-green-50 p-4 animate-in fade-in duration-300"
              role="status"
            >
              <svg
                className="h-5 w-5 shrink-0 text-green-600"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
              </svg>
              <p className="text-sm font-medium text-green-700">
                {successMessage}
              </p>
            </div>
          )}

          <PasswordChangeForm
            endpoint="/api/crm/change-password"
            onSuccess={handlePasswordChangeSuccess}
          />

          {/* Info Note */}
          <div className="mt-6 flex items-start gap-2.5 rounded-lg bg-amber-50 p-3">
            <svg
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
            </svg>
            <p className="text-xs text-amber-700">
              Aquí cambias la contraseña de tu propia cuenta. No existe un acceso aparte por contraseña
              maestra: el maestro entra por el inicio de sesión normal con su correo.
            </p>
          </div>
        </div>
    </>
  );
}
