// Looks up a Razorpay order's payments. Used as a backup when a buyer pays by QR on another phone
// and the payment window doesn't report back to the website.
const json = (statusCode, body) => ({ statusCode, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }, body: JSON.stringify(body) });
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'method' });
  const keyId = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !secret) return json(503, { error: 'not_configured' });
  let b; try { b = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { error: 'body' }); }
  const oid = String(b.order_id || '');
  if (!/^order_\w+$/.test(oid)) return json(400, { error: 'order' });
  try {
    const r = await fetch('https://api.razorpay.com/v1/orders/' + oid + '/payments', { headers: { authorization: 'Basic ' + Buffer.from(keyId + ':' + secret).toString('base64') } });
    const d = await r.json();
    if (!r.ok) return json(502, { error: 'razorpay' });
    const p = (d.items || []).find(x => x.status === 'captured' || x.status === 'authorized');
    return json(200, p ? { paid: true, payment_id: p.id, method: p.method, amount: p.amount / 100, status: p.status } : { paid: false });
  } catch (e) { return json(502, { error: 'network' }); }
};
