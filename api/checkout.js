// Creates a Stripe Checkout session for a package deposit (30%) or an invoice payment.
// Needs the STRIPE_SECRET_KEY environment variable in Vercel.

const PACKAGES = {
  wph: ['Wedding photography', 1800],
  wvid: ['Wedding film', 1500],
  wboth: ['Wedding photo + film bundle', 2500],
  eng: ['Engagement session', 250],
  soc: ['Social content for brands', 250],
  com: ['Short commercial', 500],
  bday: ['Birthdays, showers & gender reveals', 225],
  dinner: ['Private dinners & small events', 200],
  evid: ['Event highlight film', 300],
  head: ['Headshots', 150],
  solo: ['Solo or graduation portraits', 150],
  fam: ['Couples or family', 175],
  mat: ['Maternity', 195],
  newb: ['Newborn', 225],
  spph: ['Game day photos', 225],
  sphl: ['Sports highlight reel', 300]
};
const DEPOSIT = 0.3;

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  const key = (process.env.STRIPE_SECRET_KEY || '').trim();
  if (!key) return res.status(503).json({ error: 'Online checkout is being set up.' });

  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }

  const origin = `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
  const p = new URLSearchParams();
  p.append('mode', 'payment');
  p.append('line_items[0][quantity]', '1');
  p.append('line_items[0][price_data][currency]', 'usd');
  p.append('cancel_url', `${origin}/#pay`);

  if (body.pkg) {
    const pk = PACKAGES[body.pkg];
    if (!pk) return res.status(400).json({ error: 'Unknown package.' });
    const [name, price] = pk;
    const deposit = Math.round(price * DEPOSIT * 100);
    p.append('line_items[0][price_data][unit_amount]', String(deposit));
    p.append('line_items[0][price_data][product_data][name]', `Lexishots deposit: ${name}`);
    p.append('line_items[0][price_data][product_data][description]', `30% deposit to book your date. Package total $${price}.`);
    p.append('metadata[type]', 'deposit');
    p.append('metadata[package]', name);
    p.append('success_url', `${origin}/?paid=deposit`);
  } else {
    const amount = Math.round(Number(body.amount));
    if (!Number.isFinite(amount) || amount < 100 || amount > 2000000) return res.status(400).json({ error: 'Enter a valid amount.' });
    const inv = String(body.invoice || '').slice(0, 60);
    const nm = String(body.name || '').slice(0, 100);
    p.append('line_items[0][price_data][unit_amount]', String(amount));
    p.append('line_items[0][price_data][product_data][name]', `Lexishots invoice${inv ? ' ' + inv : ''}`);
    p.append('metadata[type]', 'invoice');
    if (inv) p.append('metadata[invoice]', inv);
    if (nm) p.append('metadata[name]', nm);
    p.append('success_url', `${origin}/?paid=invoice`);
  }

  try {
    const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: p.toString()
    });
    const d = await r.json();
    if (!r.ok) {
      console.error('Stripe error', r.status, d && d.error && d.error.type, d && d.error && d.error.code, d && d.error && d.error.message, 'key prefix:', key.slice(0, 8));
      return res.status(502).json({ error: 'Checkout could not start.' });
    }
    return res.status(200).json({ url: d.url });
  } catch {
    return res.status(502).json({ error: 'Checkout could not start.' });
  }
};
