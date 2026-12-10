// Creates a Razorpay order for a Visual Tales checkout.
// The price is worked out here, on the server, so a buyer can't change the amount.
// Needs Netlify environment variables RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.
const PRICE = Number(process.env.VT_PRICE || 500); // ₹ per 12-month pack, delivery included
const json = (statusCode, body) => ({ statusCode, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }, body: JSON.stringify(body) });

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'method' });
  const keyId = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !secret) return json(503, { error: 'not_configured' });
  let b; try { b = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { error: 'body' }); }
  const id = String(b.id || ''), qty = Math.trunc(Number(b.qty)), kind = b.kind === 'custom' ? 'custom' : 'classic';
  if (!/^VT27-[A-Z0-9]{1,10}$/.test(id) || !(qty >= 1 && qty <= 20)) return json(400, { error: 'order' });
  const amount = PRICE * qty * 100; // paise
  try {
    const r = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Basic ' + Buffer.from(keyId + ':' + secret).toString('base64') },
      body: JSON.stringify({ amount, currency: 'INR', receipt: id, notes: { order: id, kind, qty: String(qty) } }),
    });
    const o = await r.json();
    if (!r.ok || !o.id) return json(502, { error: 'razorpay', detail: (o.error && o.error.description) || r.status });
    return json(200, { key: keyId, order_id: o.id, amount: o.amount, currency: o.currency });
  } catch (e) { return json(502, { error: 'network' }); }
};
