import { useRef, useState } from 'react';
import VoiceOrderInput from './VoiceOrderInput';
import { findVoiceProducts, normalizeVoiceUnit, parsePosVoice, validatePosVoiceDraft } from '../features/pos/pos.voice';
import type { PosVoiceDraft, PosVoiceLine, VoiceProduct } from '../features/pos/pos.voice';

interface Props {
  api: string;
  products: VoiceProduct[];
  cart: { id: string; quantity: number }[];
  active: boolean;
  onAdd: (items: { productId: number; quantity: number; unit: string }[]) => Promise<{ ok: boolean; message: string }>;
}
export default function PosVoiceInput({ api, products, cart, active, onAdd }: Props) {
  const [lines, setLines] = useState<PosVoiceLine[]>([]);
  const [selected, setSelected] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const addingRef = useRef(false);
  const [notice, setNotice] = useState('');
  const resolved = lines.map((line, i) => {
    const candidates = findVoiceProducts(line, products);
    const product = candidates.find(p => p.id === selected[i]) ?? (candidates.length === 1 ? candidates[0] : undefined);
    return { line, candidates, product };
  });
  const totals = new Map<number, number>();
  resolved.forEach(({ line, product }) => { if (product) totals.set(product.id, (totals.get(product.id) ?? 0) + line.quantity); });
  const enough = resolved.every(({ product }) => product && (totals.get(product.id) ?? 0) + (cart.find(p => p.id === String(product.id))?.quantity ?? 0) <= product.stock);
  function apply(text: string, interpreted?: PosVoiceDraft) {
    const draft = interpreted ?? parsePosVoice(text);
    setLines([]); setSelected({}); setNotice('');
    if (!validatePosVoiceDraft(draft) || draft.errors.length || !draft.items.length) return { ok: false, message: draft.errors?.join(' · ') || 'ยังแยกรายการไม่ได้ กรุณาระบุสินค้า จำนวน และหน่วย' };
    setLines(draft.items);
    return { ok: true, message: 'ตรวจสินค้า จำนวน และหน่วยด้านล่าง แล้วกดเพิ่มลงบิล' };
  }
  async function add() {
    if (addingRef.current || busy || !enough || !active) return;
    addingRef.current = true; setAdding(true); setNotice('');
    try {
      const result = await onAdd([...totals].map(([productId, quantity]) => ({ productId, quantity, unit: products.find(p => p.id === productId)!.unit })));
      setNotice(result.message);
      if (result.ok) { setLines([]); setSelected({}); }
    } finally { addingRef.current = false; setAdding(false); }
  }
  return <div className="pos-voice-input">
    <VoiceOrderInput api={api} endpoint="/api/pos/voice" label="พูดเพิ่มรายการสินค้า" example="ถ่านดำ 2 ถุง" applyLabel="แยกรายการ"
      active={active && !adding} onApply={apply} onBusyChange={setBusy} validateDraft={validatePosVoiceDraft}
      onTextChange={() => { setLines([]); setSelected({}); setNotice(''); }} />
    {lines.length > 0 && <div className="pos-voice-review" aria-label="ตรวจรายการจากเสียง">
      <strong>ตรวจรายการก่อนเพิ่มลงบิล</strong>
      {resolved.map(({ line, candidates, product }, i) => <div className="pos-voice-line" key={i}>
        <label><span>{line.name} · {line.quantity} {line.unit}</span>
          {candidates.length > 1 ? <select aria-label={`เลือกสินค้าสำหรับ ${line.name}`} value={selected[i] ?? ''} disabled={busy || adding}
            onChange={e => setSelected(previous => ({ ...previous, [i]: Number(e.target.value) }))}>
            <option value="">พบหลายสินค้า กรุณาเลือก</option>
            {candidates.map(p => <option key={p.id} value={p.id}>{p.name} · {p.unit} · ฿{p.price.toFixed(2)}</option>)}
          </select> : <span>{product ? `${product.name} · ฿${product.price.toFixed(2)} / ${product.unit}` : 'ไม่พบสินค้าที่ชื่อตรง ลองแก้ชื่อสินค้าให้ใกล้เคียงกับในร้าน'}</span>}
        </label>
        {product && <>
          {normalizeVoiceUnit(product.unit) !== normalizeVoiceUnit(line.unit) && <small>เพิ่ม {line.quantity} {product.unit} ตามหน่วยขายของร้าน · หน่วยที่พูด: {line.unit}</small>}
          <small>คงเหลือ {product.stock} {product.unit}</small>
        </>}
      </div>)}
      {!enough && resolved.every(r => r.product) && <p role="status">สินค้าไม่พอเมื่อรวมกับรายการในบิล กรุณาแก้จำนวน</p>}
      <div className="pos-voice-review-actions">
        <button type="button" className="primary-action" disabled={busy || adding || !enough || !active} onClick={() => void add()}>{adding ? 'กำลังเพิ่ม…' : 'เพิ่มลงบิล'}</button>
        <button type="button" className="secondary-action" disabled={adding} onClick={() => { setLines([]); setSelected({}); }}>ยกเลิกรายการเสียง</button>
      </div>
    </div>}
    {notice && <p role="status">{notice}</p>}
  </div>;
}
