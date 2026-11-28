const money = new Intl.NumberFormat('th-TH', { style: 'currency', currency: 'THB' });

export const baht = (satang: number) => money.format(satang / 100);
export const bahtInput = (satang: number) => (satang / 100).toFixed(2);

export function parseMoney(value: string) {
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

