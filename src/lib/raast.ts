/**
 * Raast P2P QR payload, ported from the EkCupChai page (pay.usamagulzar.com).
 * Raast's P2P QR uses its own tag scheme rather than the EMVCo merchant tags.
 */

export const CHAI_IBAN = 'PK06TMFB0000000076873699';

export const CHAI_MENU = [
  { amount: 100, label: 'چائے', note: 'گزارہ ہو جائے' },
  { amount: 200, label: 'خاص چائے', note: 'ملائی بھی، ادرک بھی' },
  { amount: 350, label: 'چائے اور سموسہ', note: 'پکّا جوڑ' },
  { amount: 500, label: 'رت جگا', note: 'ایک اور بگ والی راتیں' },
] as const;

export function normalizeAmount(v: string): string | null {
  const s = v.replace(/,/g, '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  if (parseFloat(s) <= 0) return null;
  const out = s.replace(/^0+(?=\d)/, '');
  return out.length > 10 ? null : out;
}

function crc16(str: string): string {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

// The code stays valid until the end of the next day.
function expiry(now = new Date()) {
  const d = new Date(now.getTime());
  d.setDate(d.getDate() + 1);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(d.getDate())}${two(d.getMonth() + 1)}${d.getFullYear()}2359`;
}

export function buildRaastPayload(amount: string, iban = CHAI_IBAN): string {
  const amt = normalizeAmount(amount) ?? '';
  let payload = '000202';
  payload += '0102' + (amt ? '12' : '11');
  payload += '020200';
  payload += '0424' + iban.toUpperCase().replace(/\s+/g, '');
  if (amt) {
    payload += '05' + String(amt.length).padStart(2, '0') + amt;
    payload += '0712' + expiry();
  }
  payload += '1004';
  return payload + crc16(payload);
}
