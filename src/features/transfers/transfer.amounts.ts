import { parseMoney } from '../../shared/money.ts';
import type { TransferForm, TransferPayment, TransferService } from './transfer.types';

// Pure rules: all amounts are integer satang, independent of React and HTTP.
export function calculateTransferAmounts(form: TransferForm, feeValue: string, service: TransferService) {
  const principal = parseMoney(form.principal);
  const fee = parseMoney(feeValue);
  const cash = parseMoney(form.cash);
  const subtotal = principal !== null && fee !== null ? principal + fee : null;
  const rounding = service === 'ELECTRICITY' && subtotal !== null ? (100 - subtotal % 100) % 100 : 0;
  const due = subtotal !== null ? subtotal + rounding : null;
  const difference = due !== null && cash !== null ? cash - due : null;
  return { principal, fee, cash, subtotal, rounding, due, difference };
}

export function transferPaymentBody(form: TransferForm, amounts: ReturnType<typeof calculateTransferAmounts>, service: TransferService): TransferPayment | null {
  const { principal, fee, cash, rounding, difference } = amounts;
  if (!principal || fee === null || cash === null || difference === null || difference < 0) return null;
  return { principal, fee: fee + rounding, ...(service === 'ELECTRICITY' ? { rounding } : {}),
    cashReceived: cash, bank: service === 'ELECTRICITY' ? '' : form.bank,
    reference: service === 'ELECTRICITY' ? form.reference : '', note: form.note };
}
