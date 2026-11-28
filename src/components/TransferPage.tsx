import { useId } from 'react';
import ActionKeypad from './ActionKeypad';
import CashShortcuts from './CashShortcuts';
import { baht, bahtInput } from '../shared/money';
import { dateTime } from '../storeOperations';
import type { CompletionDetails } from './TransactionCompletion';
import type { TransferService } from '../features/transfers/transfer.types';
import { useTransferPage } from '../features/transfers/useTransferPage';

type Props = { api: string; sessionId: string; isOwner: boolean; isShopOpen: boolean; service?: TransferService; onComplete?: (notice: CompletionDetails) => void };
const banks = ['กสิกรไทย', 'ไทยพาณิชย์', 'กรุงไทย', 'กรุงเทพ', 'กรุงศรี', 'ออมสิน', 'ธ.ก.ส.', 'ทหารไทยธนชาต', 'พร้อมเพย์', 'อื่น ๆ'];
const logos = ['KBANK', 'SCB', 'KTB', 'BBL', 'BAY', 'GSB', 'BAAC', 'TTB', 'PromptPay'];

export default function TransferPage({ api, sessionId, isOwner, isShopOpen, service = 'TRANSFER', onComplete }: Props) {
  const formId = useId();
  const { electricity, principalLabel, data, loading, error, form, amountField, setAmountField,
    setReplaceAmount, review, setReview, busy, notice, failure, cancel, setCancel, reason, setReason,
    principalInput, refresh, feeValue, principal, fee, cash, subtotal, rounding, due, difference,
    update, enterKey, save, cancelTransfer } = useTransferPage({ api, sessionId, isShopOpen, service, onComplete });

  return (
    <div className="operation-page transfer-page">
      {(failure || error) && <div className="operation-feedback error" role="alert">{failure || error}</div>}
      {notice && <div className="operation-feedback success" role="status">{notice}</div>}
      <div className="transfer-workspace">
        <section className="panel operation-panel">
          <div className="operation-heading">
            <span className="material-symbols-outlined" aria-hidden="true">{electricity ? 'bolt' : 'account_balance'}</span>
            <div><h2>{electricity ? 'บันทึกรับจ่ายค่าไฟ' : 'บันทึกรับเงินสดเพื่อโอน'}</h2><p>{electricity ? 'จ่ายค่าไฟผ่านช่องทางของร้าน แล้วบันทึกยอดค่าไฟและค่าบริการที่นี่' : 'โอนผ่านแอปธนาคาร แล้วบันทึกรายการที่นี่'}</p></div>
          </div>
          {!isShopOpen && <p className="operation-feedback">เปิดร้านก่อนบันทึกรายการ</p>}
          <form id={formId} onSubmit={save}>
            <fieldset disabled={!isShopOpen || busy || !data} className="operation-fields">
              {!review ? <>
              <div className="operation-form-grid">
                <label className="field"><span>{electricity ? 'ยอดค่าไฟ (บาท)' : 'ยอดที่ลูกค้าต้องการโอน (บาท)'}</span><input ref={principalInput} onFocus={() => {setAmountField('principal');setReplaceAmount(true);}} required inputMode="decimal" placeholder="0.00" value={form.principal} onChange={(event) => update('principal', event.target.value)} /></label>
                <label className="field"><span>ค่าบริการ (บาท)</span><input onFocus={() => {setAmountField('fee');setReplaceAmount(true);}} required inputMode="decimal" value={feeValue} onChange={(event) => update('fee', event.target.value)} /></label>
              </div>
              {!electricity && <div className="touch-options bank-options">{banks.map((bank,index) => <button type="button" aria-pressed={form.bank === bank} key={bank} onClick={() => update('bank', bank)}>{logos[index] && <img src={'/banks/'+logos[index]+'.png'} alt=""/>}{bank}</button>)}</div>}
              {electricity && <label className="field"><span>เลขผู้ใช้ไฟ / เลขอ้างอิง (ถ้ามี)</span><input maxLength={100} value={form.reference} onChange={event => update('reference', event.target.value)} /></label>}
              <label className="field"><span>หมายเหตุ</span><input maxLength={250} value={form.note} onChange={(event) => update('note', event.target.value)} /></label>
              </> : <>
              {electricity && <dl className="electricity-rounding-summary" aria-label="สรุปยอดจ่ายค่าไฟ">
                <div><dt>ค่าไฟตามบิล</dt><dd>{baht(principal ?? 0)}</dd></div>
                <div><dt>ค่าบริการ</dt><dd>{baht(fee ?? 0)}</dd></div>
                <div><dt>รวมก่อนปัดเศษ</dt><dd>{baht(subtotal ?? 0)}</dd></div>
                <div><dt>ปัดขึ้นเป็นบาทเต็ม</dt><dd>+{baht(rounding)}</dd></div>
              </dl>}
              <div className="fee-ticket"><span>{electricity ? 'ค่าไฟพร้อมค่าบริการ' : form.bank} · ยอดที่ต้องรับจริง</span><strong>{baht(due ?? 0)}</strong></div>
              <label className="field"><span>เงินสดที่รับจริง (บาท)</span><input required inputMode="decimal" placeholder="0.00" value={form.cash} onChange={(event) => update('cash', event.target.value)} /></label>
              <CashShortcuts due={due} value={cash} onSelect={amount => update('cash', bahtInput(amount))} />
              <div className="operation-actions"><button type="button" className="secondary-action" onClick={() => setReview(false)}>ย้อนกลับ</button></div></>}


            </fieldset>
          </form>
        </section>
        <div className="operation-stack">
          <section className="panel cash-dial">
            <h2>{review ? 'เงินสดที่รับ' : amountField === 'fee' ? 'ค่าบริการ' : principalLabel}</h2>
            <output>{(review ? form.cash : amountField === 'fee' ? feeValue : form.principal) || '0'} บาท</output>
            <ActionKeypad className="counter-keys" formId={formId} disabled={!data || !isShopOpen || busy}
              actionLabel={busy ? 'กำลังบันทึก…' : review ? 'รับเงิน' : 'สรุปรายการ'}
              actionDisabled={!principal || fee === null || (!electricity && !form.bank) || (review && (difference === null || difference < 0))}
              onDigit={enterKey} onDelete={() => enterKey('ลบ')} onClear={() => enterKey('ล้าง')} />
            {review && difference !== null && <p aria-live="polite">{difference < 0 ? 'เงินสดยังขาด' : 'เงินทอน'} <b>{baht(Math.abs(difference))}</b></p>}
          </section>
        </div>
      </div>
      <section className="panel operation-panel">
        <div className="operation-title-row"><div><h2>{electricity ? 'รายการจ่ายค่าไฟรอบนี้' : 'รายการรับโอนรอบนี้'}</h2><p>{data ? `${data.totals.count} รายการสำเร็จ · แสดงล่าสุดสูงสุด 100 รายการ` : ''}</p></div><button className="secondary-action" type="button" onClick={refresh} disabled={loading}>รีเฟรช</button></div>
        {data && <div className="operation-metrics">
          {([[electricity ? 'ยอดค่าไฟ' : 'ยอดที่โอน', data.totals.principal], [electricity ? 'ค่าบริการรวมปัดเศษ' : 'ค่าบริการ', data.totals.fee], ['เงินสดรับ', data.totals.cash], ['เงินทอน', data.totals.change]] as const).map(([label, value]) => <div key={label}><span>{label}</span><strong>{baht(value)}</strong></div>)}
        </div>}
        {cancel && <form className="operation-feedback operation-stack" onSubmit={cancelTransfer}>
          <strong>ยกเลิกบันทึกรายการ {baht(cancel.principal)}</strong><p>{electricity ? 'ตรวจสอบการจ่ายค่าไฟก่อน การยกเลิกนี้มีผลกับบันทึกของร้าน' : 'ตรวจสอบธุรกรรมในแอปธนาคารก่อน การยกเลิกนี้มีผลกับบันทึกของร้าน'}</p>
          <label className="field"><span>เหตุผล</span><input required maxLength={250} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
          <div className="operation-actions"><button className="secondary-action" type="button" onClick={() => { setCancel(undefined); setReason(''); }} disabled={busy}>กลับ</button><button className="danger-action" type="submit" disabled={busy || !reason.trim()}>ยืนยันยกเลิก</button></div>
        </form>}
        {data?.records.length ? <div className="operation-table"><table>
          <thead><tr><th>เวลา / ผู้บันทึก</th><th>{electricity ? 'เลขผู้ใช้ไฟ / อ้างอิง' : 'ธนาคาร / อ้างอิง'}</th><th>{principalLabel}</th><th>{electricity ? 'ค่าบริการรวมปัดเศษ' : 'ค่าบริการ'}</th><th>รับสด</th><th>ทอน</th><th>สถานะ</th></tr></thead>
          <tbody>{data.records.map((row) => <tr key={row.id}>
            <td>{dateTime(row.createdAt)}<small>{row.staff}</small></td>
            <td>{electricity ? row.reference || '—' : row.bank || '—'}<small>{!electricity && row.reference}{!electricity && row.reference && row.note ? ' · ' : ''}{row.note}</small></td>
            <td>{baht(row.principal)}</td><td>{baht(row.fee)}{Boolean(row.rounding) && <small>ค่าบริการ {baht(row.fee - row.rounding!)} · ปัดเศษ {baht(row.rounding!)}</small>}</td><td>{baht(row.cashReceived)}</td><td>{baht(row.change)}</td>
            <td>{row.cancelledAt ? <><span className="badge danger">ยกเลิกแล้ว</span><small>{row.cancelReason}</small></> : isOwner && isShopOpen ? <button type="button" className="text-action" disabled={busy} onClick={() => { setCancel(row); setReason(''); }}>ยกเลิกบันทึก</button> : <span className="badge success">บันทึกแล้ว</span>}</td>
          </tr>)}</tbody>
        </table></div> : <p className="operation-empty">{loading ? 'กำลังโหลดรายการ…' : electricity ? 'ยังไม่มีรายการจ่ายค่าไฟในรอบนี้' : 'ยังไม่มีรายการรับโอนในรอบนี้'}</p>}
      </section>
    </div>
  );
}
