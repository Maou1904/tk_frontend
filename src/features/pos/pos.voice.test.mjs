import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePosVoice, findVoiceProducts, normalizeVoiceText } from './pos.voice.ts';

test('Thai orders retain name, count, and unit including numbers within product names', () => {
  for (const [text, name, quantity, unit] of [
    ['ถ่านดำ 2 ถุง', 'ถ่านดำ', 2, 'ถุง'], ['ขอถ่านดำสองถุงครับ', 'ถ่านดำ', 2, 'ถุง'],
    ['ถ่านดำ ๑๒ ถุง', 'ถ่านดำ', 12, 'ถุง'], ['ถ่านดำ ยี่สิบสอง ถุง', 'ถ่านดำ', 22, 'ถุง'],
    ['น้ำ 1.5 ลิตร 3 ขวด', 'น้ำ 1.5 ลิตร', 3, 'ขวด'], ['ถ่านดำหนึ่งร้อยเอ็ดถุง', 'ถ่านดำ', 101, 'ถุง'],
    ['ถ่านดำ 1,000 ถุง', 'ถ่านดำ', 1000, 'ถุง'],
    ['น้ำเปล่าเซเว่น 1.5 ลิตร 2 ขวด', 'น้ำเปล่าเซเว่น 1.5 ลิตร', 2, 'ขวด'],
  ]) assert.deepEqual(parsePosVoice(text), { items: [{ name, quantity, unit }], errors: [], notes: [] });
  assert.equal(parsePosVoice('ถ่านดำ 2 ถุง แล้วก็น้ำ 3 ขวด').items.length, 2);
});
test('missing details, fractional or invalid counts and corrections cannot become cart lines', () => {
  for (const text of ['', 'ถ่านดำ', 'ถ่านดำ 2', 'ถ่านดำ 0 ถุง', 'ถ่านดำ -2 ถุง', 'ถ่านดำ 1.5 ถุง', 'ถ่านดำ 1001 ถุง', 'ไม่เอาถ่านดำ 2 ถุง']) {
    assert.ok(parsePosVoice(text).errors.length, text);
  }
});
test('product matches ignore spoken units while retaining exact names, sizes and ambiguity', () => {
  const products = [
    { id: 1, name: 'ถ่านดำ', unit: 'ถุง', price: 25, stock: 0, barcode: '101' },
    { id: 2, name: 'ถ่านดำใหญ่', unit: 'ถุง', price: 50, stock: 10, barcode: '102' },
    { id: 3, name: 'ถ่านดำ', unit: 'แพ็ค', price: 200, stock: 10, barcode: '103' },
    { id: 4, name: 'ถ่านอัด', unit: 'ถุง', price: 25, stock: 10, barcode: '104' },
    { id: 5, name: 'น้ำ 15 ลิตร', unit: 'ขวด', price: 25, stock: 10, barcode: '105' },
    { id: 6, name: 'น้ำเปล่า เซเว่น 1.5 ลิตร', unit: 'piece', price: 15, stock: 10, barcode: '106' },
  ];
  assert.deepEqual(findVoiceProducts({ name: 'ถ่านดำ', quantity: 2, unit: 'ถุง' }, products).map(p => p.id), [1, 3]);
  assert.deepEqual(findVoiceProducts({ name: 'ถ่าน', quantity: 2, unit: 'ถุง' }, products).map(p => p.id), [1, 2, 3, 4]);
  assert.deepEqual(findVoiceProducts({ name: 'ถ่านดำ', quantity: 2, unit: 'ขวด' }, products).map(p => p.id), [1, 3]);
  const water = parsePosVoice('น้ำเปล่าเซเว่น 1.5 ลิตร 2 ขวด').items[0];
  assert.deepEqual(findVoiceProducts(water, products).map(p => p.id), [6]);
  assert.equal(findVoiceProducts({ ...water, name: 'น้ำเปล่าเซเว่น 15 ลิตร' }, products).length, 0);
  assert.notEqual(normalizeVoiceText('น้ำ 1.5 ลิตร'), normalizeVoiceText('น้ำ 15 ลิตร'));
});
