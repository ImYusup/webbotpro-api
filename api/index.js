// api/paypal-token.js
import fetch from 'node-fetch';

const TOKEN_URL = 'https://api-m.paypal.com/v1/oauth2/token';
let cached = { token: null, expiry: 0 };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });

  try {
    const now = Math.floor(Date.now() / 1000);
    if (cached.token && cached.expiry > now + 5) {
      return res.status(200).json({ access_token: cached.token, cached: true });
    }

    const clientId = process.env.PAYPAL_CLIENT_ID;
    const secret = process.env.PAYPAL_CLIENT_SECRET;
    if (!clientId || !secret) return res.status(500).json({ error: 'missing_credentials' });

    const basic = Buffer.from(`${clientId}:${secret}`).toString('base64');

    const tokenRes = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: 'grant_type=client_credentials'
    });

    const text = await tokenRes.text();
    if (!tokenRes.ok) {
      console.error('paypal token error', tokenRes.status, text);
      return res.status(502).json({ error: 'token_fetch_failed' });
    }

    const json = JSON.parse(text);
    cached.token = json.access_token;
    cached.expiry = now + (json.expires_in || 3300);
    return res.status(200).json({ access_token: json.access_token });
  } catch (err) {
    console.error('paypal token exception', err);
    return res.status(500).json({ error: 'internal_error' });
  }
}
