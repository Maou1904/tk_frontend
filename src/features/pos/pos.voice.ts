export interface PosVoiceLine { name: string; quantity: number; unit: string }
export interface PosVoiceDraft { items: PosVoiceLine[]; errors: string[]; notes: string[] }
export interface VoiceProduct { id: number; name: string; barcode: string; price: number; stock: number; unit: string }

const digits: Record<string, number> = { ศูนย์: 0, หนึ่ง: 1, เอ็ด: 1, สอง: 2, ยี่: 2, สาม: 3, สี่: 4, ห้า: 5, หก: 6, เจ็ด: 7, แปด: 8, เก้า: 9 };
const digit = '(?:ศูนย์|หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า)';
const tens = `(?:(?:${digit}|ยี่)?สิบ(?:${digit}|เอ็ด)?|${digit}|เอ็ด)`;
const count = `(?:[0-9]+(?:[.,][0-9]+)?|${digit}ร้อย(?:${tens})?|${tens})`;
export function voiceNumber(value: string): number {
  if (/^\d{1,3}(?:,\d{3})+$/.test(value)) return Number(value.replace(/,/g, ''));
  if (/^\d+(?:[.,]\d+)?$/.test(value)) return Number(value.replace(',', '.'));
  if (value in digits) return digits[value];
  if (value.includes('ร้อย')) { const [h, rest] = value.split('ร้อย'); return digits[h] * 100 + (rest ? voiceNumber(rest) : 0); }
  const [t, u] = value.split('สิบ');
  return (t ? digits[t] : 1) * 10 + (u ? digits[u] : 0);
}
export function normalizeVoiceText(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/[๐-๙]/g, d => String(d.charCodeAt(0) - 3664)).replace(/[\s:;ๆ]/g, '');
}
export function normalizeVoiceUnit(unit: string) {
  const value = normalizeVoiceText(unit).replace(/\./g, '');
  const aliases: Record<string, string> = { piece: 'ชิ้น', pieces: 'ชิ้น', bag: 'ถุง', bags: 'ถุง', bottle: 'ขวด', pack: 'แพ็ค', แพ็ก: 'แพ็ค', แพค: 'แพ็ค', kg: 'กก', กิโล: 'กก', กิโลกรัม: 'กก', กล่อง: 'กล่อง' };
  return aliases[value] ?? value;
}
export function parsePosVoice(text: string): PosVoiceDraft {
  const draft: PosVoiceDraft = { items: [], errors: [], notes: [] };
  if (!text.trim() || text.length > 1000) return { ...draft, errors: ['พูดหรือพิมพ์ชื่อสินค้า จำนวน และหน่วย เช่น ถ่านดำ 2 ถุง'] };
  if (/ไม่เอา|ไม่ใช่|ยกเลิก|เปลี่ยนเป็น|ลดราคา|ส่วนลด/.test(text)) return { ...draft, errors: ['กรุณาบอกเฉพาะรายการที่ต้องการเพิ่ม เช่น ถ่านดำ 2 ถุง'] };
  const parts = text.normalize('NFC').replace(/[๐-๙]/g, d => String(d.charCodeAt(0) - 3664))
    .split(/\n|[,，](?!\d)|แล้วก็|แล้วเอา|\s+และ\s+|\s+กับ\s+/).filter(part => part.trim());
  if (parts.length > 10) return { ...draft, errors: ['เพิ่มได้ครั้งละไม่เกิน 10 รายการ'] };
  for (const part of parts) {
    const clean = part.trim().replace(/^(?:เอ่อ\s*|ขอ\s*|เอา\s*|เพิ่ม\s*|ขาย\s*)+/u, '')
      .replace(/(?:\s*(?:นะครับ|นะคะ|ครับ|ค่ะ|ด้วย|หน่อย))+$/u, '').trim();
    let line: PosVoiceLine | undefined;
    for (const match of clean.matchAll(new RegExp(count, 'gu'))) {
      const start = match.index;
      if (start > 0 && /[\d.\-−]/.test(clean[start - 1])) continue;
      const name = clean.slice(0, start).replace(/(?:จำนวน|อย่างละ)\s*$/u, '').trim();
      const unit = clean.slice(start + match[0].length).trim();
      if (name && unit && unit.length <= 30 && /^[\p{L}\p{M}.]+$/u.test(unit)) {
        line = { name, quantity: voiceNumber(match[0]), unit };
      }
    }
    if (!line) draft.errors.push(`แยก “${part.trim()}” ไม่ครบ กรุณาระบุชื่อสินค้า จำนวน และหน่วย`);
    else if (!Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > 1000) draft.errors.push('จำนวนต้องเป็นจำนวนเต็ม 1–1,000 ตามหน่วยขายของร้าน');
    else draft.items.push(line);
  }
  return draft;
}
export function findVoiceProducts(line: PosVoiceLine, products: VoiceProduct[]) {
  const name = normalizeVoiceText(line.name);
  const available = products.filter(p => p.price > 0 && normalizeVoiceUnit(p.unit) === normalizeVoiceUnit(line.unit));
  const exact = available.filter(p => normalizeVoiceText(p.name) === name || normalizeVoiceText(p.barcode) === name);
  return exact.length ? exact : available.filter(p => normalizeVoiceText(p.name).includes(name));
}

export function validatePosVoiceDraft(draft: PosVoiceDraft) {
  return draft && Array.isArray(draft.items) && draft.items.length <= 10 && Array.isArray(draft.errors) && Array.isArray(draft.notes)
    && draft.errors.every(e => typeof e === 'string')
    && draft.items.every(l => l && typeof l.name === 'string' && l.name.trim() && typeof l.unit === 'string' && l.unit.trim()
      && Number.isSafeInteger(l.quantity) && l.quantity > 0 && l.quantity <= 1000);
}
