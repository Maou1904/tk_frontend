# Voice-assisted retail sales

On the normal POS page, tap **แตะเพื่อพูด** and say a product, quantity and sales
unit, for example **ถ่านดำ 2 ถุง** or **ถ่านดำสองถุง**. The transcript is editable;
typing or using the keyboard's microphone also works. Separate multiple products
with **แล้วก็**, a comma or a newline (at most ten lines).

Review the matched inventory products, quantities and units, then tap
**เพิ่มลงบิล**. Matching uses product names regardless of the spoken unit, so
**น้ำเปล่าเซเว่น 1.5 ลิตร 2 ขวด** can match inventory using a different sales unit.
The review shows the inventory unit when it differs; the spoken count is added
in that inventory unit without pack/size conversion. Similar names, including
identical names with different units, require a selection. Counts are whole
numbers from 1 to 1,000. Checkout and payment use the existing workflow.

The local AI worker shared with gas orders uses the `pos-voice-schema.js` schema
for `/api/pos/voice/parse`. The backend and worker validate extracted fields
against the transcript. When the worker is offline, the bounded text parser
remains available. Speech recognition uses the browser's Thai speech service;
real microphone accuracy depends on the shop device and has not been established
by mocked browser tests.

When releasing this change, update the backend, frontend and local worker script,
then restart the worker using the existing gas-worker startup workflow. Older
workers advertise gas support only; POS falls back to the text parser until the
updated worker is connected. No database migration is needed. This change does
not itself restart the running worker or deploy the shop.

The reviewed cart endpoint uses inventory IDs, current SQL prices and exact SQL
units. It validates every line in one transaction before inserting anything, and
includes existing cart quantities in stock checks. It only changes the cart;
stock is deducted by the existing checkout.

Validation:

```powershell
# Frontend
npm.cmd run build
npm.cmd run lint
node --experimental-strip-types --test src/features/pos/pos.voice.test.mjs src/gasVoice.test.mjs
node scripts/test-pos-voice-browser.mjs

# Backend
node --test scripts/test-pos-voice-ai.cjs scripts/test-gas-voice-ai.cjs
node scripts/test-pos-voice-cart.cjs
node scripts/test-pos-voice-local.cjs
node scripts/test-gas-voice-worker-local.cjs
```

The cart test creates and removes a random local PostgreSQL database and refuses
remote hosts. The browser test mocks shop APIs and speech, defaults to a local
preview at port 5187, and accepts `POS_VOICE_TEST_URL`, `PLAYWRIGHT_MODULE` and
`POS_VOICE_ARTIFACT_DIR`. The local inference tests use Ollama at loopback only;
the worker integration test uses ephemeral keys and an isolated local relay.
