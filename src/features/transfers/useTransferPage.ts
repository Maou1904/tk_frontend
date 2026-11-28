import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { baht, bahtInput } from '../../shared/money';
import { errorText, operationId } from '../../storeOperations';
import type { CompletionDetails } from '../../components/TransactionCompletion';
import { createTransferApi } from './transfer.api';
import { calculateTransferAmounts, transferPaymentBody } from './transfer.amounts';
import type { Transfer, TransferData, TransferForm, TransferService } from './transfer.types';

const emptyForm: TransferForm = { principal: '', fee: null, cash: '', bank: '', reference: '', note: '' };

type Props = { api: string; sessionId: string; isShopOpen: boolean; service: TransferService; onComplete?: (notice: CompletionDetails) => void };

function useTransferData(client: ReturnType<typeof createTransferApi>, revision: number) {
  const [result, setResult] = useState<{ path: string; revision: number; data?: TransferData; error?: string }>();
  useEffect(() => {
    const controller = new AbortController();
    client.load(controller.signal)
      .then(data => setResult({ path: client.path, revision, data }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setResult({ path: client.path, revision, error: errorText(error, 'โหลดข้อมูลไม่สำเร็จ') });
      });
    return () => controller.abort();
  }, [client, revision]);
  const current = result?.path === client.path ? result : undefined;
  return { data: current?.data, error: current?.error, loading: current?.revision !== revision };
}

export function useTransferPage({ api, sessionId, isShopOpen, service, onComplete }: Props) {
  const electricity = service === 'ELECTRICITY';
  const principalLabel = electricity ? 'ยอดค่าไฟ' : 'ยอดโอน';
  const client = useMemo(() => createTransferApi(api, sessionId, service), [api, sessionId, service]);
  const [revision, setRevision] = useState(0);
  const { data, loading, error } = useTransferData(client, revision);
  const [form, setForm] = useState(emptyForm);
  const [amountField, setAmountField] = useState<'principal' | 'fee'>('principal');
  const [replaceAmount, setReplaceAmount] = useState(false);
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const [cancel, setCancel] = useState<Transfer>();
  const [reason, setReason] = useState('');
  const pending = useRef<{ key: string; id: string } | null>(null);
  const principalInput = useRef<HTMLInputElement>(null);
  const refresh = () => setRevision((value) => value + 1);
  const feeValue = form.fee ?? (data ? bahtInput(data.defaultFee) : '');
  const amounts = calculateTransferAmounts(form, feeValue, service);
  const { principal, fee, cash, subtotal, rounding, due, difference } = amounts;

  function update(field: keyof typeof emptyForm, value: string) {
    setReplaceAmount(false);
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  function enterKey(key: string) {
    const field = review ? 'cash' : amountField;
    const value = (field === 'fee' ? feeValue : form[field]) || '';
    const next = key === 'ล้าง' ? '' : key === 'ลบ' ? value.slice(0,-1) : (replaceAmount ? '' : value) + key;
    if (!/^\d{0,9}(?:\.\d{0,2})?$/.test(next)) return;
    update(field, next === '.' ? '0.' : next);
    setReplaceAmount(false);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || !isShopOpen) return;
    if (!review) { if (principal && fee !== null && (electricity || form.bank)) setReview(true); return; }
    setNotice('');
    setFailure('');
    if (!principal || fee === null || cash === null || difference === null || difference < 0) {
      setFailure(`ตรวจ${principalLabel} ค่าบริการ และเงินสดรับอีกครั้ง`);
      return;
    }
    const body = transferPaymentBody(form, amounts, service);
    if (!body) return;
    const key = JSON.stringify(body);
    if (pending.current?.key !== key) pending.current = { key, id: operationId() };
    setBusy(true);
    try {
      await client.create({ ...body, id: pending.current.id });
      pending.current = null;
      setNotice(`บันทึกแล้ว · ${principalLabel} ${baht(principal)} · ทอน ${baht(difference)}`);
      onComplete?.({ title: 'ทำรายการสำเร็จ', detail: `${electricity ? 'จ่ายค่าไฟ' : 'รับโอนเงิน'} · ${baht(due!)}`, change: difference / 100 });
      setForm(emptyForm);
      setAmountField('principal'); setReplaceAmount(false);
      setReview(false);
      refresh();
    } catch (err) {
      setFailure(errorText(err));
    } finally {
      setBusy(false);
      requestAnimationFrame(() => principalInput.current?.focus());
    }
  }


  async function cancelTransfer(event: FormEvent) {
    event.preventDefault();
    if (!cancel || !reason.trim() || busy) return;
    setBusy(true);
    setNotice('');
    setFailure('');
    try {
      await client.cancel(cancel.id, reason);
      setCancel(undefined);
      setReason('');
      setNotice('ยกเลิกบันทึกรายการแล้ว');
      refresh();
    } catch (err) {
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return { electricity, principalLabel, data, loading, error, form, amountField, setAmountField,
    setReplaceAmount, review, setReview, busy, notice, failure, cancel, setCancel, reason, setReason,
    principalInput, refresh, feeValue, principal, fee, cash, subtotal, rounding, due, difference,
    update, enterKey, save, cancelTransfer };
}
