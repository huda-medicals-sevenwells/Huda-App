import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT) || 3000;
const OWNER_EMAIL = 'hudamedicals.sevenwells@gmail.com';
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const UPLOAD_DIR = path.resolve(process.cwd(), 'data', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

interface FirebaseAppletConfig {
  projectId: string;
}

const firebaseConfig: FirebaseAppletConfig = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8'),
) as FirebaseAppletConfig;

const PROJECT_ID = firebaseConfig.projectId;
const EXPECTED_ISSUER = `https://securetoken.google.com/${PROJECT_ID}`;

const FILE_ID_PATTERN =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

const ALLOWED_TYPES = new Map<string, string>([
  ['application/pdf', '.pdf'],
  ['image/png', '.png'],
  ['image/jpeg', '.jpg'],
  ['image/webp', '.webp'],
  [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.docx',
  ],
  ['text/plain', '.txt'],
]);

const EXT_TO_MIME = new Map<string, string>([
  ['.pdf', 'application/pdf'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  [
    '.docx',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
  ['.txt', 'text/plain'],
]);

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface FileMeta {
  fileId: string;
  ownerUid: string;
  originalName: string;
  contentType: string;
  size: number;
  createdAt: number;
}

interface AuthedRequest extends Request {
  verifiedUser?: VerifiedUser;
}

let cachedCerts: Record<string, string> = {};
let cachedCertsExpiry = 0;

async function getGoogleCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < cachedCertsExpiry && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }

  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new Error('Could not fetch Google auth certificates.');
  }

  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

  cachedCerts = (await res.json()) as Record<string, string>;
  cachedCertsExpiry = now + Math.max(60, maxAgeSec) * 1000;
  return cachedCerts;
}

function decodeBase64Url(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(
    normalized.length + ((4 - (normalized.length % 4)) % 4),
    '=',
  );
  return Buffer.from(padded, 'base64');
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedUser> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed auth token.');
  }

  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
  };

  if (header.alg !== 'RS256' || typeof header.kid !== 'string') {
    throw new Error('Unsupported token header.');
  }

  const certs = await getGoogleCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Unknown signing key.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signature = decodeBase64Url(sigB64);
  if (!verifier.verify(cert, signature)) {
    throw new Error('Invalid token signature.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== PROJECT_ID ||
    payload.iss !== EXPECTED_ISSUER ||
    typeof payload.sub !== 'string' ||
    payload.sub.length === 0 ||
    payload.sub.length > 128 ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300 ||
    (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + 300)
  ) {
    throw new Error('Token claims invalid or expired.');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : '',
    emailVerified: payload.email_verified === true,
  };
}

async function requireVerifiedAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  try {
    const user = await verifyFirebaseIdToken(token);
    if (!user.emailVerified) {
      res.status(403).json({ error: 'Verified email account required.' });
      return;
    }
    req.verifiedUser = user;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
  }
}

function resolveUploadPath(fileName: string): string {
  const resolved = path.resolve(UPLOAD_DIR, fileName);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
    throw new Error('Invalid file path.');
  }
  return resolved;
}

function sanitizeDownloadName(raw: string): string {
  const cleaned = raw.replace(/[^\w.\- ()]/g, '_').trim().slice(0, 120);
  return cleaned || 'document';
}

function detectAllowedContentType(
  declaredType: string,
  originalName: string,
): string | null {
  const cleanMime = declaredType.split(';')[0].trim().toLowerCase();
  if (ALLOWED_TYPES.has(cleanMime)) {
    return cleanMime;
  }
  const ext = path.extname(originalName).toLowerCase();
  return EXT_TO_MIME.get(ext) || null;
}

function isOwnerAdmin(user: VerifiedUser): boolean {
  return user.emailVerified && user.email.toLowerCase() === OWNER_EMAIL.toLowerCase();
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Upload a print document directly inside the app (verified signed-in users only)
  app.post(
    '/api/files',
    requireVerifiedAuth,
    express.raw({ type: () => true, limit: MAX_UPLOAD_BYTES }),
    (req: AuthedRequest, res: Response) => {
      const user = req.verifiedUser;
      if (!user) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const rawBody = req.body;
      if (!Buffer.isBuffer(rawBody) || rawBody.length === 0) {
        res.status(400).json({ error: 'No file data received.' });
        return;
      }

      const rawName = String(req.headers['x-file-name'] || 'document.pdf');
      let decodedName = rawName;
      try {
        decodedName = decodeURIComponent(rawName);
      } catch {
        decodedName = rawName;
      }
      const safeName = sanitizeDownloadName(decodedName);
      const declaredType = String(
        req.headers['x-file-type'] || req.headers['content-type'] || '',
      );
      const contentType = detectAllowedContentType(declaredType, safeName);

      if (!contentType) {
        res.status(415).json({
          error: 'Unsupported file type. Upload PDF, PNG, JPG, WEBP, DOCX, or TXT.',
        });
        return;
      }

      const fileId = crypto.randomUUID();
      const meta: FileMeta = {
        fileId,
        ownerUid: user.uid,
        originalName: safeName,
        contentType,
        size: rawBody.length,
        createdAt: Date.now(),
      };

      const binPath = resolveUploadPath(`${fileId}.bin`);
      const metaPath = resolveUploadPath(`${fileId}.meta.json`);
      fs.writeFileSync(binPath, rawBody);
      fs.writeFileSync(metaPath, JSON.stringify(meta));

      res.status(201).json({
        fileId,
        fileName: safeName,
        contentType,
        sizeKb: Math.max(1, Math.round(rawBody.length / 1024)),
      });
    },
  );

  // Download or preview an uploaded document (uploader or shop owner only)
  app.get(
    '/api/files/:fileId',
    requireVerifiedAuth,
    (req: AuthedRequest, res: Response) => {
      const user = req.verifiedUser;
      const fileId = String(req.params.fileId || '');
      if (!user || !FILE_ID_PATTERN.test(fileId)) {
        res.status(400).json({ error: 'Invalid file identifier.' });
        return;
      }

      const metaPath = resolveUploadPath(`${fileId}.meta.json`);
      const binPath = resolveUploadPath(`${fileId}.bin`);
      if (!fs.existsSync(metaPath) || !fs.existsSync(binPath)) {
        res.status(404).json({ error: 'File not found or expired.' });
        return;
      }

      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as FileMeta;
      if (meta.ownerUid !== user.uid && !isOwnerAdmin(user)) {
        res.status(403).json({ error: 'Not authorized to access this file.' });
        return;
      }

      const isDownload = req.query.download === '1';
      const dispositionType = isDownload ? 'attachment' : 'inline';
      const safeName = sanitizeDownloadName(meta.originalName);

      res.setHeader('Content-Type', meta.contentType);
      res.setHeader(
        'Content-Disposition',
        `${dispositionType}; filename="${safeName}"`,
      );
      res.setHeader('Cache-Control', 'private, max-age=300');
      res.sendFile(binPath);
    },
  );

  // Delete an uploaded document (uploader or shop owner only)
  app.delete(
    '/api/files/:fileId',
    requireVerifiedAuth,
    (req: AuthedRequest, res: Response) => {
      const user = req.verifiedUser;
      const fileId = String(req.params.fileId || '');
      if (!user || !FILE_ID_PATTERN.test(fileId)) {
        res.status(400).json({ error: 'Invalid file identifier.' });
        return;
      }

      const metaPath = resolveUploadPath(`${fileId}.meta.json`);
      const binPath = resolveUploadPath(`${fileId}.bin`);
      if (!fs.existsSync(metaPath)) {
        res.status(204).end();
        return;
      }

      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as FileMeta;
      if (meta.ownerUid !== user.uid && !isOwnerAdmin(user)) {
        res.status(403).json({ error: 'Not authorized to delete this file.' });
        return;
      }

      fs.rmSync(metaPath, { force: true });
      fs.rmSync(binPath, { force: true });
      res.status(204).end();
    },
  );

  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (
      typeof err === 'object' &&
      err !== null &&
      'type' in err &&
      (err as { type?: string }).type === 'entity.too.large'
    ) {
      res.status(413).json({ error: 'File exceeds the 15 MB upload limit.' });
      return;
    }
    res.status(500).json({ error: 'Unable to process file request.' });
  });

  // Prevent stale HTML/JSON caching inside nested preview iframes
  app.use((req: Request, res: Response, next: NextFunction) => {
    const reqPath = (req.path || '').toLowerCase();
    if (
      reqPath === '/' ||
      reqPath.endsWith('.html') ||
      (!path.extname(reqPath) && !reqPath.startsWith('/api/') && !reqPath.startsWith('/@'))
    ) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    } else if (
      (reqPath.startsWith('/medical/') && reqPath.endsWith('.json')) ||
      reqPath === '/sw.js' ||
      reqPath === '/manifest.json' ||
      reqPath === '/og-image.jpg' ||
      reqPath === '/huda-badge.png'
    ) {
      res.setHeader('Cache-Control', 'no-cache');
    }
    next();
  });

  const resolvePublicOrigin = (req: Request): string => {
    const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    if (/^https?:\/\/[^/\s]+$/i.test(configured)) {
      return configured;
    }
    const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
      .split(',')[0]
      .trim();
    const proto = rawProto === 'http' ? 'http' : 'https';
    const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim();
    if (/^[a-z0-9.-]+(:\d{1,5})?$/i.test(rawHost)) {
      return `${proto}://${rawHost}`;
    }
    return '';
  };

  const escapeHtmlAttr = (val: string): string =>
    val.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const injectSocialMeta = (html: string, req: Request): string => {
    const origin = resolvePublicOrigin(req);
    if (!origin) return html;
    const rawPath = (req.path || '/').split('?')[0];
    const safePath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
    const absImage = escapeHtmlAttr(`${origin}/og-image.jpg`);
    const absUrl = escapeHtmlAttr(`${origin}${safePath}`);
    return html
      .replace(/content="\/og-image\.jpg"/g, `content="${absImage}"`)
      .replace(
        /<\/head>/i,
        `    <meta property="og:url" content="${absUrl}" />\n    <link rel="canonical" href="${absUrl}" />\n  </head>`,
      );
  };

  // Google Play Store TWA (Trusted Web Activity) Digital Asset Links verification
  app.get('/.well-known/assetlinks.json', (_req: Request, res: Response) => {
    const pkg = (process.env.TWA_PACKAGE_NAME || '').trim();
    const rawFingerprints = (process.env.TWA_SHA256_FINGERPRINTS || '').trim();
    const fingerprints = rawFingerprints
      .split(',')
      .map((s) => s.trim())
      .filter((s) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/i.test(s));

    res.setHeader('Cache-Control', 'no-cache');
    if (!pkg || !/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(pkg) || fingerprints.length === 0) {
      res.json([]);
      return;
    }

    res.json([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: pkg,
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ]);
  });

  // Search & Google AdsBot crawler rules
  app.get('/robots.txt', (req: Request, res: Response) => {
    const origin = resolvePublicOrigin(req);
    const lines = [
      'User-agent: *',
      'Allow: /',
      'Disallow: /api/',
      ...(origin ? [`Sitemap: ${origin}/sitemap.xml`] : []),
    ];
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('text/plain').send(`${lines.join('\n')}\n`);
  });

  // Dynamic XML sitemap for Google Search & Google Ads landing pages
  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const origin = resolvePublicOrigin(req);
    if (!origin) {
      res.status(404).type('text/plain').send('Origin unavailable');
      return;
    }
    const routes = [
      '/',
      '/pharmacy',
      '/lab',
      '/grocery',
      '/food',
      '/parcel',
      '/cab',
      '/print',
      '/partner',
      '/medical/privacy.html',
    ];
    const urls = routes
      .map((p) => `  <url><loc>${escapeHtmlAttr(`${origin}${p}`)}</loc></url>`)
      .join('\n');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('application/xml').send(xml);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    const distIndexHtml = fs.readFileSync(path.resolve(distDir, 'index.html'), 'utf8');
    app.use(express.static(distDir, { index: false, etag: true, lastModified: true }));
    app.get('*', (req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.type('html').send(injectSocialMeta(distIndexHtml, req));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api/') || path.extname(req.path)) {
        next();
        return;
      }
      try {
        const rawHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.type('html').send(injectSocialMeta(transformed, req));
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Huda Medicals PrintDesk server running on port ${PORT}`);
  });
}

void startServer();
