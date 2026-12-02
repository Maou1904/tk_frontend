// All APIs and microphone input are mocked. No shop sale is written.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright');
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const base = process.env.POS_VOICE_TEST_URL || 'http://127.0.0.1:5187';
const artifacts = process.env.POS_VOICE_ARTIFACT_DIR;
if (artifacts) await mkdir(artifacts, { recursive: true });
const products = [
  { id: 1, name: 'ถ่านดำ', barcode: '101', price: 25, stock: 6, unit: 'ถุง' },
  { id: 2, name: 'ถ่านอัด', barcode: '102', price: 30, stock: 5, unit: 'ถุง' },
  { id: 3, name: 'น้ำ', barcode: '103', price: 10, stock: 5, unit: 'ขวด' },
  { id: 4, name: 'น้ำเปล่า เซเว่น 1.5 ลิตร', barcode: '104', price: 15, stock: 5, unit: 'ชิ้น' },
  { id: 5, name: 'ถ่านอัด', barcode: '105', price: 150, stock: 5, unit: 'แพ็ค' },
];
const errors = [], writes = [];
async function setup({ ai = false, failedAI = false, delayedAI = false, unsupported = false } = {}) {
  let cart = [], parses = 0;
  const context = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  await context.addInitScript(({ unsupported }) => {
    sessionStorage.setItem('tingkum.authSession.v1', JSON.stringify({ token: 'mock', expiresAt: '2099-01-01', user: { id: 1, username: 'qa', displayName: 'ทดสอบ', role: 'owner', active: true } }));
    class Recognition { start() { window.__recognition = this; } stop() { this.onend?.(); } abort() {} }
    Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: unsupported ? undefined : Recognition });
    Object.defineProperty(window, 'webkitSpeechRecognition', { configurable: true, value: undefined });
    window.__speak = (text, final = true) => { const r = window.__recognition; r.onresult?.({ results: [{ 0: { transcript: text }, isFinal: final }] }); r.onend?.(); };
  }, { unsupported });
  await context.route('**/api/**', async route => {
    const req = route.request(), pathname = new URL(req.url()).pathname;
    const reply = (data, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(data) });
    if (req.method() === 'OPTIONS') return reply({});
    if (pathname === '/api/products') return reply(products);
    if (pathname === '/api/pos/voice/status') return reply({ enabled: ai, provider: ai ? 'local' : 'rules' });
    if (pathname === '/api/pos/voice/parse') {
      parses++;
      if (delayedAI) await new Promise(resolve => setTimeout(resolve, 700));
      if (failedAI) return reply({ code: 'VOICE_AI_OFFLINE' }, 503);
      return reply({ source: 'local', draft: { items: [{ name: 'ถ่านดำ', quantity: 2, unit: 'ถุง' }], errors: [], notes: [] } });
    }
    if (req.method() !== 'GET') writes.push(pathname);
    if (pathname.endsWith('/cart/voice-items')) {
      for (const line of req.postDataJSON().items) {
        const p = products.find(p => p.id === line.productId);
        assert.equal(line.unit, p.unit, 'cart must use the selected inventory sales unit');
        const old = cart.find(l => l.id === String(p.id));
        if (old) old.quantity += line.quantity;
        else cart.push({ ...p, id: String(p.id), quantity: line.quantity, discount: 0, item_type: 'PRODUCT' });
      }
      return reply({ items: cart }, 201);
    }
    if (pathname.endsWith('/cart')) return reply({ items: pathname.includes('pos-sessions') ? cart : [] });
    if (/\/app-sessions\/[^/]+$/.test(pathname)) return reply({ session_id: decodeURIComponent(pathname.split('/').at(-1)), status: 'OPEN', previousClosedSession: null });
    if (pathname === '/api/store-settings') return reply({ defaultFee: 1000, gasDeliveryFee: 2000, topupAmount: 10000 });
    if (pathname.endsWith('/gas')) return reply({ items: [], jobs: [], pendingReturns: [] });
    return reply([]);
  });
  const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message));
  await page.goto(base);
  await page.getByRole('region', { name: 'พูดเพิ่มรายการสินค้า' }).waitFor();
  await page.locator('.gas-voice-parser-status').filter({ hasText: ai ? 'AI ในคอมพร้อม' : 'rules' }).waitFor();
  return { page, context, cart: () => cart, parses: () => parses };
}
async function type(page, text) {
  await page.getByLabel('ข้อความที่พูด · แก้ไขหรือพิมพ์เองได้').fill(text);
  await page.getByRole('button', { name: 'แยกรายการจากข้อความ' }).click();
}
try {
  const app = await setup(), { page } = app;
  await page.getByRole('button', { name: 'แตะเพื่อพูด' }).click();
  assert.equal(await page.evaluate(() => window.__recognition.lang), 'th-TH');
  await page.evaluate(() => window.__speak('ถ่านดำ 2 ถุง'));
  await page.getByLabel('ตรวจรายการจากเสียง').waitFor();
  assert.equal(app.cart().length, 0);
  await page.getByRole('button', { name: 'เพิ่มลงบิล', exact: true }).click();
  await page.getByText('เพิ่มลงบิลแล้ว', { exact: true }).waitFor();
  assert.equal(app.cart()[0].quantity, 2);
  await type(page, 'ถ่านดำสองถุง');
  await page.getByRole('button', { name: 'เพิ่มลงบิล', exact: true }).click();
  await page.getByText('เพิ่มลงบิลแล้ว', { exact: true }).waitFor();
  assert.equal(app.cart()[0].quantity, 4);
  await type(page, 'ถ่านดำ 3 ถุง');
  assert.equal(await page.getByRole('button', { name: 'เพิ่มลงบิล', exact: true }).isDisabled(), true);
  await type(page, 'ถ่านดำ 2 ขวด');
  assert.match(await page.getByLabel('ตรวจรายการจากเสียง').innerText(), /เพิ่ม 2 ถุง ตามหน่วยขายของร้าน/);
  assert.equal(await page.getByRole('button', { name: 'เพิ่มลงบิล', exact: true }).isDisabled(), false);
  await type(page, 'น้ำเปล่าเซเว่น 1.5 ลิตร 2 ขวด');
  assert.match(await page.getByLabel('ตรวจรายการจากเสียง').innerText(), /เพิ่ม 2 ชิ้น ตามหน่วยขายของร้าน/);
  await page.getByRole('button', { name: 'เพิ่มลงบิล', exact: true }).click();
  await page.getByText('เพิ่มลงบิลแล้ว', { exact: true }).waitFor();
  assert.equal(app.cart().find(l => l.id === '4').quantity, 2);
  await type(page, 'ถ่านขาว 1 ถุง');
  assert.match(await page.getByLabel('ตรวจรายการจากเสียง').innerText(), /ไม่พบสินค้า/);
  assert.equal(await page.getByRole('button', { name: 'เพิ่มลงบิล', exact: true }).isDisabled(), true);
  await type(page, 'ถ่านอัด 1 ถุง');
  assert.equal(await page.getByLabel('เลือกสินค้าสำหรับ ถ่านอัด').locator('option').count(), 3);
  assert.equal(await page.getByRole('button', { name: 'เพิ่มลงบิล', exact: true }).isDisabled(), true);
  await type(page, 'ถ่าน 1 ถุง');
  assert.equal(await page.getByRole('button', { name: 'เพิ่มลงบิล', exact: true }).isDisabled(), true);
  await page.getByLabel('เลือกสินค้าสำหรับ ถ่าน').selectOption('2');
  await page.getByRole('button', { name: 'เพิ่มลงบิล', exact: true }).click();
  await page.getByText('เพิ่มลงบิลแล้ว', { exact: true }).waitFor();
  assert.equal(app.cart().find(l => l.id === '2').quantity, 1);
  await type(page, 'ถ่านดำ 1 ถุง แล้วก็น้ำ 3 ขวด');
  assert.equal(await page.locator('.pos-voice-line').count(), 2);
  for (const width of [390, 768, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, `page overflow at ${width}`);
    if (artifacts) await page.screenshot({ path: `${artifacts}/pos-voice-${width}.png`, fullPage: true });
  }
  await page.getByLabel('ข้อความที่พูด · แก้ไขหรือพิมพ์เองได้').fill('ถ่านดำ');
  assert.equal(await page.getByLabel('ตรวจรายการจากเสียง').count(), 0);
  await page.getByRole('button', { name: 'แตะเพื่อพูด' }).click();
  await page.evaluate(() => window.__speak('ถ่านดำ 2 ถุง', false));
  assert.equal(await page.getByLabel('ตรวจรายการจากเสียง').count(), 0);
  await app.context.close();
  for (const failedAI of [false, true]) {
    const ai = await setup({ ai: true, failedAI });
    await type(ai.page, 'ถ่านดำ 2 ถุง');
    await ai.page.getByLabel('ตรวจรายการจากเสียง').waitFor();
    assert.equal(ai.parses(), 1);
    assert.match(await ai.page.locator('.gas-voice-feedback').innerText(), failedAI ? /แยกคำพื้นฐาน/ : /AI ในคอมช่วย/);
    if (failedAI) {
      await type(ai.page, 'น้ำเปล่าเซเว่น 1.5 ลิตร 2 ขวด');
      await ai.page.getByLabel('ตรวจรายการจากเสียง').waitFor();
      assert.match(await ai.page.getByLabel('ตรวจรายการจากเสียง').innerText(), /เพิ่ม 2 ชิ้น ตามหน่วยขายของร้าน/);
      assert.equal(await ai.page.getByRole('button', { name: 'เพิ่มลงบิล', exact: true }).isDisabled(), false);
    }
    assert.equal(ai.cart().length, 0); await ai.context.close();
  }
  const cancel = await setup({ ai: true, delayedAI: true });
  await type(cancel.page, 'ถ่านดำ 2 ถุง');
  await cancel.page.getByRole('button', { name: 'ยกเลิกการแยกข้อความ' }).click();
  await cancel.page.waitForTimeout(900);
  assert.equal(await cancel.page.getByLabel('ตรวจรายการจากเสียง').count(), 0);
  await cancel.context.close();
  const unsupported = await setup({ unsupported: true });
  assert.equal(await unsupported.page.getByRole('button', { name: 'แตะเพื่อพูด' }).isDisabled(), true);
  await type(unsupported.page, 'ถ่านดำ 2 ถุง'); await unsupported.page.getByLabel('ตรวจรายการจากเสียง').waitFor();
  await unsupported.context.close();
  assert.deepEqual(errors, []);
  assert.ok(writes.every(path => path.endsWith('/cart/voice-items')), JSON.stringify(writes));
  console.log('PASS: speech/text input, explicit review, quantity increments, unit/stock/ambiguity checks, multi-line review, AI/fallback/cancellation and 390/768/1024 layouts');
} finally { await browser.close(); }
