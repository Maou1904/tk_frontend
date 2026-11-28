export type TransferService = 'TRANSFER' | 'ELECTRICITY';

export type Transfer = {
  serviceType?: 'TRANSFER' | 'ELECTRICITY';
  id: string;
  principal: number;
  fee: number;
  /** Included in fee; preserves the configured service fee as fee - rounding. */
  rounding?: number;
  cashReceived: number;
  change: number;
  bank: string;
  reference: string;
  note: string;
  staff: string;
  createdAt: string;
  cancelledAt: string | null;
  cancelReason: string | null;
};

export type TransferTotals = { records: number; count: number; principal: number; fee: number; rounding?: number; cash: number; change: number };
export type TransferData = { totals: TransferTotals; records: Transfer[]; defaultFee: number };
export type TransferForm = { principal: string; fee: string | null; cash: string; bank: string; reference: string; note: string };
export type TransferPayment = { principal: number; fee: number; rounding?: number; cashReceived: number; bank: string; reference: string; note: string };
