import Busboy from 'busboy';
import crypto from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import { put } from '@vercel/blob';

const MAX_BYTES = 4 * 1024 * 1024; // batas body fungsi Vercel ~4.5 MB
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);

// Tentukan tipe file dari ISI (magic bytes), bukan dari nama/ekstensi yang bisa dipalsukan.
function sniff(b) {
  const s = (a, z) => b.toString('latin1', a, z);
  if (s(0, 5) === '%PDF-') return { ext: 'pdf', mime: 'application/pdf' };
  if (b[0] === 0x89 && s(1, 4) === 'PNG') return { ext: 'png', mime: 'image/png' };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (s(0, 4) === 'RIFF' && s(8, 12) === 'WEBP') return { ext: 'webp', mime: 'image/webp' };
  try {
    if (!b.includes(0)) { new TextDecoder('utf-8', { fatal: true }).decode(b); return { ext: 'txt', mime: 'text/plain' }; }
  } catch { /* bukan UTF-8 */ }
  return null;
}

function parse(req) {
  return new Promise((resolve, reject) => {
    const bb = Busboy({ headers: req.headers, limits: { fileSize: MAX_BYTES, files: 1, fields: 8, fieldSize: 10_000, parts: 10 } });
    const fields = {};
    let file = null;
    bb.on('field', (k, v) => { fields[k] = v; });
    bb.on('file', (_k, stream, info) => {
      const chunks = [];
      let truncated = false;
      stream.on('data', c => chunks.push(c));
      stream.on('limit', () => { truncated = true; });
      stream.on('end', () => { if (info.filename) file = { buffer: Buffer.concat(chunks), name: info.filename, truncated }; });
    });
    bb.on('error', reject);
    bb.on('close', () => resolve({ fields, file }));
    req.pipe(bb);
  });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method tidak diizinkan.' });

  // Perlindungan CSRF: hanya terima request dari origin yang sama.
  try {
    if (new URL(req.headers.origin || '').host !== req.headers.host) throw 0;
  } catch { return res.status(403).json({ error: 'Permintaan ditolak.' }); }

  if (!/^multipart\/form-data/i.test(req.headers['content-type'] || '')) return res.status(415).json({ error: 'Format request tidak didukung.' });

  try {
    const { fields, file } = await parse(req);
    if (fields.website) return res.status(200).json({ ok: true }); // honeypot: bot dibuat merasa berhasil

    const name = clean(fields.name, 100), email = clean(fields.email, 254);
    const subject = clean(fields.subject, 150), message = clean(fields.message, 3000);
    if (!name || !subject || message.length < 10 || !EMAIL_RE.test(email)) return res.status(400).json({ error: 'Data belum lengkap atau format email salah.' });

    let kind = null;
    if (file) {
      if (file.truncated) return res.status(413).json({ error: 'File melebihi batas 4 MB.' });
      kind = sniff(file.buffer);
      if (!kind || file.buffer.length === 0) return res.status(415).json({ error: 'Isi file tidak sesuai. Hanya TXT, PDF, JPG, PNG, WEBP.' });
    }

    const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    const ipHash = crypto.createHash('sha256').update(ip + (process.env.IP_SALT || '')).digest('hex');
    const sql = neon(process.env.DATABASE_URL);

    const [{ count }] = await sql`SELECT count(*)::int AS count FROM messages WHERE ip_hash = ${ipHash} AND created_at > now() - interval '1 hour'`;
    if (count >= 5) return res.status(429).json({ error: 'Terlalu banyak pesan. Coba lagi dalam satu jam.' });

    let fileUrl = null;
    if (file) {
      const blob = await put(`uploads/${crypto.randomUUID()}.${kind.ext}`, file.buffer, { access: 'public', contentType: kind.mime });
      fileUrl = blob.url;
    }

    await sql`INSERT INTO messages (name, email, subject, message, file_url, file_name, file_type, file_size, ip_hash)
              VALUES (${name}, ${email}, ${subject}, ${message}, ${fileUrl}, ${file ? clean(file.name, 120) : null}, ${kind?.mime ?? null}, ${file?.buffer.length ?? null}, ${ipHash})`;

    return res.status(201).json({ ok: true });
  } catch (err) {
    console.error('contact error:', err);
    return res.status(500).json({ error: 'Terjadi kesalahan di server. Coba lagi nanti.' });
  }
}
