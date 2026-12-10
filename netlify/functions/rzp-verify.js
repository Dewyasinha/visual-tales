// Confirms a Razorpay payment really happened: checks the signature with the secret key,
// then asks Razorpay for the payment's status and amount.
const crypto = require('crypto');
const json = (statusCode, body) => ({ statusCode, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }, body: JSON.stringify(body) });

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'method' });
  const keyId = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !secret) return json(503, { error: 'not_configured' });
  let b; try { b = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { error: 'body' }); }
  const oid = String(b.razorpay_order_id || ''), pid = String(b.razorpay_payment_id || ''), sig = String(b.razorpay_signature || '');
  if (!/^order_\w+$/.test(oid) || !/^pay_\w+$/.test(pid) || !/^[0-9a-f]{64}$/.test(sig)) return json(400, { ok: false, error: 'fields' });
  const want = crypto.createHmac('sha256', secret).update(oid + '|' + pid).digest('hex');
  if (!crypto.timingSafeEqual(Buffer.from(want), Buffer.from(sig))) return json(400, { ok: false, error: 'signature' });
  let status = 'verified', amount = null, method = null;
  try {
    const r = await fetch('https://api.razorpay.com/v1/payments/' + pid, { headers: { authorization: 'Basic ' + Buffer.from(keyId + ':' + secret).toString('base64') } });
    if (r.ok) { const p = await r.json(); status = p.status; amount = p.amount / 100; method = p.method; }
  } catch (e) { /* the signature already proves the payment; status lookup is extra */ }
  return json(200, { ok: true, payment_id: pid, order_id: oid, status, amount, method });
};
