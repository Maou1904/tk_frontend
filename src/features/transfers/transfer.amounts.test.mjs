import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateTransferAmounts, transferPaymentBody } from './transfer.amounts.ts';

const form = (principal, cash = '200.00') => ({ principal, fee: null, cash, bank: 'กสิกรไทย', reference: 'METER', note: 'test' });

test('electricity collection keeps the original bill and fee while rounding the combined due', () => {
  for (const [principal, fee, due, rounding] of [
    ['123.45', '10.00', 13400, 55], ['100.00', '10.00', 11000, 0],
    ['100.01', '0', 10100, 99], ['100.99', '0', 10100, 1], ['123.45', '15.50', 13900, 5],
  ]) {
    const draft = form(principal), original = structuredClone(draft);
    const amounts = calculateTransferAmounts(draft, fee, 'ELECTRICITY');
    assert.equal(amounts.due, due);
    assert.equal(amounts.rounding, rounding);
    const payment = transferPaymentBody(draft, amounts, 'ELECTRICITY');
    assert.equal(payment.principal, amounts.principal);
    assert.equal(payment.fee - payment.rounding, amounts.fee);
    assert.equal(payment.cashReceived - amounts.difference, due);
    assert.equal(payment.bank, '');
    assert.equal(payment.reference, 'METER');
    assert.deepEqual(draft, original);
  }
});

test('money transfers retain satang, bank and their existing request contract', () => {
  const draft = form('123.45');
  const amounts = calculateTransferAmounts(draft, '10', 'TRANSFER');
  assert.equal(amounts.due, 13345);
  assert.equal(amounts.difference, 6655);
  assert.deepEqual(transferPaymentBody(draft, amounts, 'TRANSFER'), {
    principal: 12345, fee: 1000, cashReceived: 20000, bank: 'กสิกรไทย', reference: '', note: 'test',
  });
});

test('unrounded cash, zero principal and malformed amounts cannot become payment payloads', () => {
  for (const draft of [form('123.45', '133.45'), form('0'), form('123.456'), form('123.45', '')]) {
    assert.equal(transferPaymentBody(draft, calculateTransferAmounts(draft, '10', 'ELECTRICITY'), 'ELECTRICITY'), null);
  }
});
