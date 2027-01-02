const SAFE_APP_NAME_RE = /^[a-zA-Z0-9-]+$/;

const DEFAULT_STUN_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, max-age=300');

  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const appName = String(process.env.METERED_APP_NAME || '')
    .trim()
    .replace(/\.metered\.live$/i, '');
  const apiKey = String(process.env.METERED_API_KEY || '').trim();

  if (!appName || !apiKey || !SAFE_APP_NAME_RE.test(appName)) {
    res.status(200).json({ iceServers: DEFAULT_STUN_SERVERS, relay: false });
    return;
  }

  try {
    const endpoint = `https://${appName}.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(
      apiKey
    )}`;
    const upstream = await fetch(endpoint, { method: 'GET' });
    if (!upstream.ok) {
      res.status(200).json({ iceServers: DEFAULT_STUN_SERVERS, relay: false });
      return;
    }
    const data = await upstream.json();
    if (!Array.isArray(data) || data.length === 0) {
      res.status(200).json({ iceServers: DEFAULT_STUN_SERVERS, relay: false });
      return;
    }
    res.status(200).json({
      iceServers: [...DEFAULT_STUN_SERVERS, ...data],
      relay: true,
    });
  } catch {
    res.status(200).json({ iceServers: DEFAULT_STUN_SERVERS, relay: false });
  }
}
