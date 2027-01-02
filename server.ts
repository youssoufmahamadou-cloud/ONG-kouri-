import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import nodemailer from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const TRACKING_CODE_RE = /^KR-[0-9]{4}-[A-Z0-9]{6}$/;
const ALLOWED_TYPES = new Set(['emploi', 'stage', 'benevolat']);
const ALLOWED_EXTENSIONS = new Set(['.pdf', '.doc', '.docx']);
const ALLOWED_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/octet-stream',
]);
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

// Simple in-memory rate limit: max 6 submissions per IP every 15 minutes
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_REQUESTS = 6;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const existing = rateBuckets.get(ip);
  if (!existing || now > existing.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (existing.count >= RATE_MAX_REQUESTS) {
    return false;
  }
  existing.count += 1;
  return true;
}

// Periodically prune expired entries to keep memory bounded
setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of rateBuckets.entries()) {
    if (now > bucket.resetAt) {
      rateBuckets.delete(key);
    }
  }
}, RATE_WINDOW_MS).unref();

function cleanHeader(value: string, maxLen: number): string {
  return value.replace(/[\r\n\0]+/g, ' ').trim().slice(0, maxLen);
}

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').trim().slice(0, maxLen);
}

function sanitizeFilename(raw: string): string {
  const base = path.basename(raw || 'piece-jointe').replace(/[^\w.\- ()À-ÿ]/g, '_');
  return base.slice(0, 120) || 'piece-jointe';
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isValidOptionalHttpUrl(u: string): boolean {
  if (!u) return true;
  try {
    const parsed = new URL(u);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function getSmtpConfig() {
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.SMTP_PORT || 465);
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? process.env.SMTP_SECURE === 'true'
      : port === 465;
  const adminEmail = (process.env.ADMIN_EMAIL || 'youssoufmahamadou@gmail.com').trim();
  return { user, pass, host, port, secure, adminEmail };
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 4,
    fields: 20,
    fieldSize: 32 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIMES.has(file.mimetype)) {
      cb(new Error('Format de fichier non autorisé (PDF ou Word uniquement).'));
      return;
    }
    cb(null, true);
  },
});

const uploadFields = upload.fields([
  { name: 'cv', maxCount: 1 },
  { name: 'letter', maxCount: 1 },
  { name: 'diploma', maxCount: 1 },
  { name: 'certificates', maxCount: 1 },
]);

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

const SAFE_METERED_APP_RE = /^[a-zA-Z0-9-]+$/;
const DEFAULT_STUN_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

function cleanMeteredAppName(raw: unknown): string {
  return String(raw || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .replace(/\.metered\.live$/i, '')
    .trim();
}

app.get('/api/turn-credentials', async (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'private, max-age=300');
  const appName = cleanMeteredAppName(process.env.METERED_APP_NAME);
  const apiKey = (process.env.METERED_API_KEY || '').trim();

  if (!appName && !apiKey) {
    res.status(200).json({ iceServers: DEFAULT_STUN_SERVERS, relay: false, reason: 'missing_both' });
    return;
  }
  if (!appName) {
    res.status(200).json({ iceServers: DEFAULT_STUN_SERVERS, relay: false, reason: 'missing_app_name' });
    return;
  }
  if (!apiKey) {
    res.status(200).json({ iceServers: DEFAULT_STUN_SERVERS, relay: false, reason: 'missing_api_key' });
    return;
  }
  if (!SAFE_METERED_APP_RE.test(appName)) {
    res.status(200).json({ iceServers: DEFAULT_STUN_SERVERS, relay: false, reason: 'invalid_app_name' });
    return;
  }

  try {
    const endpoint = `https://${appName}.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(
      apiKey
    )}`;
    const upstream = await fetch(endpoint, { method: 'GET' });
    if (!upstream.ok) {
      res.status(200).json({
        iceServers: DEFAULT_STUN_SERVERS,
        relay: false,
        reason: `upstream_${upstream.status}`,
      });
      return;
    }
    const data = await upstream.json();
    if (!Array.isArray(data) || data.length === 0) {
      res.status(200).json({ iceServers: DEFAULT_STUN_SERVERS, relay: false, reason: 'empty_upstream' });
      return;
    }
    res.status(200).json({
      iceServers: [...DEFAULT_STUN_SERVERS, ...data],
      relay: true,
    });
  } catch {
    res.status(200).json({ iceServers: DEFAULT_STUN_SERVERS, relay: false, reason: 'network_error' });
  }
});

app.post('/api/send-candidature', (req: Request, res: Response) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(clientIp)) {
    res.status(429).json({
      sent: false,
      error: 'Trop de demandes envoyées. Veuillez réessayer dans quelques minutes.',
    });
    return;
  }

  uploadFields(req, res, async (uploadErr: unknown) => {
    if (uploadErr) {
      const msg =
        uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE'
          ? 'Un fichier dépasse la limite maximale de 5 Mo.'
          : 'Erreur lors de la lecture des fichiers joints.';
      res.status(400).json({ sent: false, error: msg });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;

    // Honeypot anti-bot
    if (cleanText(body.website, 100) !== '') {
      res.status(200).json({ sent: false, ignored: true });
      return;
    }

    const trackingCode = cleanText(body.trackingCode, 20).toUpperCase();
    const offerTitle = cleanText(body.offerTitle, 140) || 'Candidature spontanée';
    const type = cleanText(body.type, 20);
    const lastName = cleanText(body.lastName, 80);
    const firstName = cleanText(body.firstName, 80);
    const phone = cleanText(body.phone, 30);
    const email = cleanText(body.email, 120);
    const location = cleanText(body.location, 120);
    const message = cleanText(body.message, 2000);
    const fileLink = cleanText(body.fileLink, 400);
    const consentement = body.consentement === 'true';

    if (
      !TRACKING_CODE_RE.test(trackingCode) ||
      !ALLOWED_TYPES.has(type) ||
      lastName.length < 2 ||
      firstName.length < 2 ||
      phone.length < 6 ||
      location.length < 2 ||
      message.length < 10 ||
      !consentement ||
      !isValidOptionalHttpUrl(fileLink)
    ) {
      res.status(400).json({
        sent: false,
        error: 'Informations de candidature invalides.',
      });
      return;
    }

    const smtp = getSmtpConfig();
    if (!smtp.user || !smtp.pass) {
      // Server mail credentials not yet configured in Secrets panel
      res.status(200).json({ sent: false, configured: false });
      return;
    }

    const filesMap = (req.files || {}) as Record<string, Express.Multer.File[]>;
    const fieldLabels: Record<string, string> = {
      cv: 'CV',
      letter:
        type === 'emploi'
          ? 'Lettre_de_motivation'
          : type === 'stage'
            ? 'Demande_de_stage'
            : 'Demande_de_benevolat',
      diploma: 'Diplome',
      certificates: 'Attestations',
    };

    const attachments: Array<{
      filename: string;
      content: Buffer;
      contentType: string;
    }> = [];

    for (const field of ['cv', 'letter', 'diploma', 'certificates']) {
      if (type !== 'emploi' && (field === 'diploma' || field === 'certificates')) {
        continue;
      }
      const list = filesMap[field];
      const file = list && list[0];
      if (!file) continue;
      attachments.push({
        filename: `${trackingCode}_${fieldLabels[field]}_${sanitizeFilename(file.originalname)}`,
        content: file.buffer,
        contentType: file.mimetype || 'application/octet-stream',
      });
    }

    const typeLabel =
      type === 'emploi'
        ? 'Emploi'
        : type === 'stage'
          ? 'Stage'
          : 'Bénévolat';

    const safeReplyTo =
      email && /^[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+$/.test(email)
        ? cleanHeader(email, 120)
        : undefined;

    const subject = cleanHeader(
      `[ONG Kouri] Candidature ${trackingCode} — ${firstName} ${lastName} (${typeLabel})`,
      180
    );

    const lines = [
      'Nouvelle candidature reçue depuis l’application ONG Kouri',
      '--------------------------------------------------------',
      `Numéro de suivi : ${trackingCode}`,
      `Type            : ${typeLabel}`,
      `Offre           : ${offerTitle}`,
      `Nom             : ${lastName}`,
      `Prénom          : ${firstName}`,
      `Téléphone       : ${phone}`,
      `E-mail          : ${email || 'Non renseigné'}`,
      `Localité        : ${location}`,
      `Lien fichiers   : ${fileLink || 'Aucun'}`,
      `Pièces jointes  : ${
        attachments.length > 0
          ? attachments.map((a) => a.filename).join(', ')
          : 'Aucune pièce jointe'
      }`,
      '',
      'Message / motivations :',
      message,
    ];

    const textBody = lines.join('\n');
    const htmlBody = `<div style="font-family:sans-serif;color:#141414;line-height:1.5">
      <h2 style="color:#257a1b;margin:0 0 12px">Nouvelle candidature — ${escapeHtml(trackingCode)}</h2>
      <p style="margin:4px 0"><strong>Type :</strong> ${escapeHtml(typeLabel)}</p>
      <p style="margin:4px 0"><strong>Offre :</strong> ${escapeHtml(offerTitle)}</p>
      <p style="margin:4px 0"><strong>Candidat :</strong> ${escapeHtml(firstName)} ${escapeHtml(lastName)}</p>
      <p style="margin:4px 0"><strong>Téléphone :</strong> ${escapeHtml(phone)}</p>
      <p style="margin:4px 0"><strong>E-mail :</strong> ${escapeHtml(email || 'Non renseigné')}</p>
      <p style="margin:4px 0"><strong>Localité :</strong> ${escapeHtml(location)}</p>
      <p style="margin:4px 0"><strong>Lien fichiers :</strong> ${escapeHtml(fileLink || 'Aucun')}</p>
      <p style="margin:4px 0"><strong>Pièces jointes (${attachments.length}) :</strong> ${escapeHtml(
        attachments.length > 0 ? attachments.map((a) => a.filename).join(', ') : 'Aucune'
      )}</p>
      <hr style="border:none;border-top:1px solid #dde2dd;margin:16px 0" />
      <p style="margin:0 0 6px"><strong>Message / motivations :</strong></p>
      <p style="margin:0;white-space:pre-line">${escapeHtml(message)}</p>
    </div>`;

    try {
      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: {
          user: smtp.user,
          pass: smtp.pass,
        },
      });

      await transporter.sendMail({
        from: `"ONG Kouri — Candidatures" <${cleanHeader(smtp.user, 120)}>`,
        to: cleanHeader(smtp.adminEmail, 120),
        replyTo: safeReplyTo,
        subject,
        text: textBody,
        html: htmlBody,
        attachments,
      });

      res.status(200).json({ sent: true });
    } catch (mailError) {
      const code =
        mailError && typeof mailError === 'object' && 'code' in mailError
          ? String((mailError as { code?: unknown }).code || '')
          : '';
      console.error('[send-candidature] Email delivery failed', code);
      res.status(502).json({
        sent: false,
        error: 'L’envoi automatique par e-mail a échoué temporairement.',
      });
    }
  });
});

// Unknown API route handler
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found' });
});

// Global error handler for non-multipart Express errors
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[server]', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(
        express.static(distDir, {
          setHeaders: (res, filePath) => {
            if (filePath.endsWith('.webmanifest')) {
              res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            } else if (filePath.endsWith('sw.js')) {
              res.setHeader('Cache-Control', 'no-cache');
            }
          },
        })
      );
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ONG Kouri server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
