/**
 * Esquema de pagos de las cotizaciones NUEVAS: 50 % de entrada + 50 % de saldo (acuerdo del rediseño V2).
 * Las cotizaciones históricas conservan su esquema 50/25/25 y nunca se recalculan: una cotización
 * en borrador que ya tiene tres cuotas sigue editándose con el esquema de tres.
 */
export interface PlanInstallment {
  paymentNumber: 1 | 2 | 3;
  amount: number;
  percentage: number;
  dueDate: string | null;
  createdById: string | null;
}

export interface PlanDates {
  firstPaymentDate: string | null;
  secondPaymentDate?: string | null;
  lastPaymentDate: string | null;
}

export function buildPaymentPlan(finalValue: number, dates: PlanDates, createdById: string | null, legacyThree = false): PlanInstallment[] {
  if (legacyThree) {
    const p1 = Math.round(finalValue * 0.5);
    const p2 = Math.round(finalValue * 0.25);
    return [
      { paymentNumber: 1, amount: p1, percentage: 50, dueDate: dates.firstPaymentDate, createdById },
      { paymentNumber: 2, amount: p2, percentage: 25, dueDate: dates.secondPaymentDate ?? null, createdById },
      { paymentNumber: 3, amount: finalValue - p1 - p2, percentage: 25, dueDate: dates.lastPaymentDate, createdById },
    ];
  }
  const entrada = Math.round(finalValue * 0.5);
  return [
    { paymentNumber: 1, amount: entrada, percentage: 50, dueDate: dates.firstPaymentDate, createdById },
    { paymentNumber: 2, amount: finalValue - entrada, percentage: 50, dueDate: dates.lastPaymentDate, createdById },
  ];
}
