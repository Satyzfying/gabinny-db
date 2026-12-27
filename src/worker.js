/**
 * Gabinny Quick-Ops & Customer Ordering — Cloudflare Worker Proxy
 * Secrets (set in Cloudflare Workers Dashboard -> Settings -> Variables and Secrets):
 *   - GAS_EXEC_URL : Google Apps Script Web App URL (ends with /exec)
 *   - API_TOKEN    : Secret token matching Script Properties API_TOKEN in Apps Script
 *   - ADMIN_PIN    : (Optional) Separate login PIN for /admin. Falls back to API_TOKEN if omitted.
 */

const SESSION_COOKIE = 'gabinny_sess';
const SESSION_TTL_SEC = 60 * 60 * 24 * 30; // 30 days
const MENU_CACHE_TTL_SEC = 300;
const GAS_TIMEOUT_MS = 15000;

function jsonRes(obj, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: Object.assign(
      {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
      extraHeaders
    ),
  });
}

function getCookies(request) {
  const out = {};
  const header = request.headers.get('Cookie') || '';
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  });
  return out;
}

function b64urlEncode(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function b64urlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function importHmacKey(secret) {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    'raw',
    enc.encode(String(secret)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

async function signSessionToken(secret) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC;
  const payload = b64urlEncode(new TextEncoder().encode(JSON.stringify({ role: 'admin', exp })));
  const key = await importHmacKey(secret);
  const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return payload + '.' + b64urlEncode(new Uint8Array(sigBuf));
}

async function verifySessionToken(token, secret) {
  if (!token || !secret) return false;
  const dot = token.indexOf('.');
  if (dot <= 0) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  try {
    const key = await importHmacKey(secret);
    const validSig = await crypto.subtle.verify(
      'HMAC',
      key,
      b64urlDecode(sig),
      new TextEncoder().encode(payload)
    );
    if (!validSig) return false;
    const data = JSON.parse(new TextDecoder().decode(b64urlDecode(payload)));
    if (!data || data.role !== 'admin') return false;
    return typeof data.exp === 'number' && data.exp > Math.floor(Date.now() / 1000);
  } catch (_) {
    return false;
  }
}

async function timingSafeEqualStr(a, b) {
  const enc = new TextEncoder();
  const ha = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(a || ''))));
  const hb = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(b || ''))));
  if (ha.length !== hb.length) return false;
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= ha[i] ^ hb[i];
  return diff === 0;
}

function buildCookieHeader(value, maxAge, isHttps) {
  const parts = [
    SESSION_COOKIE + '=' + encodeURIComponent(value),
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=' + maxAge,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function getAdminPin(env) {
  return String(env.ADMIN_PIN || env.API_TOKEN || '').trim();
}

function getSessionSecret(env) {
  return String(env.SESSION_SECRET || env.API_TOKEN || '').trim();
}

async function isAdminAuthenticated(request, env) {
  const secret = getSessionSecret(env);
  if (!secret) return false;
  const cookies = getCookies(request);
  return verifySessionToken(cookies[SESSION_COOKIE], secret);
}

async function callGasBackend(env, action, extra = {}) {
  const url = String(env.GAS_EXEC_URL || '').trim();
  const token = String(env.API_TOKEN || '').trim();
  if (!url || !token) {
    throw new Error('Coba lagi sebentar lagi.');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GAS_TIMEOUT_MS);
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ action, token }, extra)),
      redirect: 'follow',
      signal: controller.signal,
    });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new Error('Koneksi ke server lambat. Coba lagi sebentar.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new Error('Backend Sheets error HTTP ' + res.status);
  const rawText = await res.text();
  let data;
  try {
    data = JSON.parse(rawText);
  } catch (_) {
    throw new Error('Respons server tidak valid. Coba lagi sebentar.');
  }
  if (!data || !data.ok) throw new Error((data && data.error) || 'Permintaan ke Sheets gagal.');
  return data;
}

function isSameOriginPost(request, url) {
  if (request.method !== 'POST') return true;
  const origin = request.headers.get('Origin');
  return !origin || origin === url.origin;
}

function toNonNegInt(v) {
  const n = parseInt(v, 10);
  return Number.isNaN(n) || n < 0 ? 0 : n;
}

async function readJsonBody(request, maxBytes = 65536) {
  const text = await request.text();
  if (text.length > maxBytes) throw new Error('Ukuran data terlalu besar.');
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch (_) {
    throw new Error('Format JSON tidak valid.');
  }
}

function getMenuCacheKey(url) {
  return new Request(new URL('/__cache/api/menu', url.origin).toString(), { method: 'GET' });
}

async function handlePublicMenu(url, env, ctx) {
  const cache = caches.default;
  const cacheKey = getMenuCacheKey(url);
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  try {
    const data = await callGasBackend(env, 'get_public_config');
    const resp = new Response(JSON.stringify(data), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=0, s-maxage=' + MENU_CACHE_TTL_SEC + ', stale-while-revalidate=60',
        'X-Content-Type-Options': 'nosniff',
      },
    });
    if (ctx && ctx.waitUntil) {
      ctx.waitUntil(cache.put(cacheKey, resp.clone()));
    }
    return resp;
  } catch (err) {
    return jsonRes({ ok: false, error: err && err.message ? err.message : 'Gagal memuat menu.' }, 502);
  }
}

async function invalidateMenuCache(url) {
  try {
    await caches.default.delete(getMenuCacheKey(url));
  } catch (_) {}
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const isHttps = url.protocol === 'https:';

    // 1. API Routes
    if (path.startsWith('/api/')) {
      if (!isSameOriginPost(request, url)) {
        return jsonRes({ ok: false, error: 'Origin tidak diizinkan.' }, 403);
      }

      // --- Public Menu (Live from Sheets, 5m edge cache) ---
      if (path === '/api/menu' && request.method === 'GET') {
        return handlePublicMenu(url, env, ctx);
      }

      // --- Public Customer Order ---
      if (path === '/api/order' && request.method === 'POST') {
        try {
          const body = await readJsonBody(request, 16384);
          // Honeypot anti-bot check
          if (body && String(body.website || '').trim() !== '') {
            return jsonRes({ ok: false, error: 'Permintaan ditolak.' }, 400);
          }
          const nama = String(body.nama || '').trim();
          const wa = String(body.wa || '').trim();
          const waDigits = wa.replace(/\D+/g, '');
          const pembayaran = String(body.pembayaran || 'QRIS').trim();
          const fl = body.flavors || {};
          const totalPcs = toNonNegInt(fl.strawberry) + toNonNegInt(fl.keju) + toNonNegInt(fl.cookies_cream) + toNonNegInt(fl.coklat);
          if (nama.length < 2 || nama.length > 80) {
            return jsonRes({ ok: false, error: 'Nama wajib diisi (2-80 karakter).' }, 400);
          }
          if (waDigits.length < 9 || waDigits.length > 16) {
            return jsonRes({ ok: false, error: 'No. WhatsApp tidak valid.' }, 400);
          }
          if (!['QRIS', 'TF', 'Cash'].includes(pembayaran)) {
            return jsonRes({ ok: false, error: 'Metode bayar harus QRIS, TF, atau Cash.' }, 400);
          }
          if (totalPcs < 1 || totalPcs > 200) {
            return jsonRes({ ok: false, error: totalPcs < 1 ? 'Pilih minimal 1 pcs.' : 'Untuk pesanan >200 pcs silakan hubungi WhatsApp langsung.' }, 400);
          }
          const data = await callGasBackend(env, 'create_public_order', {
            request_id: String(body.request_id || '').trim(),
            nama,
            wa,
            flavors: fl,
            addons: body.addons || {},
            pembayaran,
            note: String(body.note || '').trim(),
          });
          return jsonRes(data, 200);
        } catch (err) {
          return jsonRes({ ok: false, error: err && err.message ? err.message : 'Gagal mengirim pesanan.' }, 400);
        }
      }

      // --- Admin Auth ---
      if (path === '/api/admin/me' && request.method === 'GET') {
        const authed = await isAdminAuthenticated(request, env);
        const configured = Boolean(env.GAS_EXEC_URL && env.API_TOKEN);
        return jsonRes({ ok: true, authenticated: authed, configured });
      }

      if (path === '/api/admin/login' && request.method === 'POST') {
        try {
          const expectedPin = getAdminPin(env);
          const sessionSecret = getSessionSecret(env);
          if (!expectedPin || !sessionSecret) {
            return jsonRes({
              ok: false,
              error: 'Server belum siap.',
            }, 503);
          }
          const body = await readJsonBody(request, 4096);
          const pin = String(body.pin || '').trim();
          if (!pin) return jsonRes({ ok: false, error: 'PIN wajib diisi.' }, 400);
          const ok = await timingSafeEqualStr(pin, expectedPin);
          if (!ok) return jsonRes({ ok: false, error: 'PIN salah.' }, 401);

          const token = await signSessionToken(sessionSecret);
          return jsonRes(
            { ok: true, authenticated: true },
            200,
            { 'Set-Cookie': buildCookieHeader(token, SESSION_TTL_SEC, isHttps) }
          );
        } catch (err) {
          return jsonRes({ ok: false, error: err && err.message ? err.message : 'Gagal login.' }, 400);
        }
      }

      if (path === '/api/admin/logout' && request.method === 'POST') {
        return jsonRes(
          { ok: true, authenticated: false },
          200,
          { 'Set-Cookie': buildCookieHeader('', 0, isHttps) }
        );
      }

      // --- Protected Admin API Routes ---
      if (path.startsWith('/api/admin/')) {
        const authed = await isAdminAuthenticated(request, env);
        if (!authed) return jsonRes({ ok: false, error: 'Silakan login admin terlebih dulu.' }, 401);

        try {
          if (path === '/api/admin/ping' && request.method === 'GET') {
            return jsonRes(await callGasBackend(env, 'ping'));
          }
          if (path === '/api/admin/bootstrap' && request.method === 'GET') {
            const batch = url.searchParams.get('batch') || '';
            return jsonRes(await callGasBackend(env, 'admin_bootstrap', batch ? { batch } : {}));
          }
          if (path === '/api/admin/settings' && request.method === 'GET') {
            return jsonRes(await callGasBackend(env, 'get_settings'));
          }
          if (path === '/api/admin/settings' && request.method === 'POST') {
            const body = await readJsonBody(request, 8192);
            const data = await callGasBackend(env, 'update_settings', body);
            await invalidateMenuCache(url);
            return jsonRes(data);
          }
          if (path === '/api/admin/orders' && request.method === 'GET') {
            const batch = url.searchParams.get('batch') || '';
            return jsonRes(await callGasBackend(env, 'list_orders', batch ? { batch } : {}));
          }
          if (path === '/api/admin/orders' && request.method === 'POST') {
            const body = await readJsonBody(request, 16384);
            return jsonRes(await callGasBackend(env, 'create_order', body));
          }
          if (path === '/api/admin/orders/mark-paid' && request.method === 'POST') {
            const body = await readJsonBody(request, 4096);
            return jsonRes(await callGasBackend(env, 'mark_order_paid', body));
          }
          if (path === '/api/admin/orders/delete' && request.method === 'POST') {
            const body = await readJsonBody(request, 4096);
            return jsonRes(await callGasBackend(env, 'delete_order', body));
          }
          if (path === '/api/admin/orders/update' && request.method === 'POST') {
            const body = await readJsonBody(request, 16384);
            try {
              return jsonRes(await callGasBackend(env, 'update_order', body));
            } catch (err) {
              const msg = err && err.message ? String(err.message) : '';
              if (!/action tidak dikenal/i.test(msg)) throw err;

              // Fallback tanpa perlu edit Code.gs: buat baris baru dulu (aman jika gagal), lalu hapus baris lama
              const oldRow = parseInt(body.row, 10);
              const expectedNama = String(body.expected_nama || '').trim();
              if (isNaN(oldRow) || oldRow < 2) {
                throw new Error('Baris pesanan tidak valid.');
              }

              const noteParts = [];
              const waRaw = String(body.wa || '').trim();
              if (waRaw) noteParts.push('[WA: ' + waRaw + ']');

              const ad = body.addons || {};
              const iceGelQty = Math.max(0, parseInt(ad.ice_gel, 10) || 0);
              const thermalBagQty = Math.max(0, parseInt(ad.thermal_bag, 10) || 0);
              const addonTags = [];
              if (iceGelQty > 0) addonTags.push('Ice Gel x' + iceGelQty);
              if (thermalBagQty > 0) addonTags.push('Thermal Bag x' + thermalBagQty);
              if (addonTags.length > 0) noteParts.push('[Add-on: ' + addonTags.join(', ') + ']');

              const cleanNote = String(body.note || '').trim();
              if (cleanNote && cleanNote !== '-') noteParts.push(cleanNote);
              const finalNote = noteParts.length > 0 ? noteParts.join(' ') : '-';

              const created = await callGasBackend(env, 'create_order', {
                request_id: 'upd-' + Date.now() + '-' + oldRow,
                batch: String(body.batch || '').trim(),
                tipe_order: String(body.tipe_order || 'PO').trim(),
                nama: String(body.nama || '').trim(),
                note: finalNote,
                pembayaran: String(body.pembayaran || 'QRIS').trim(),
                status: String(body.status || 'Belum Lunas').trim(),
                flavors: body.flavors || {},
                addons: { ice_gel: iceGelQty, thermal_bag: thermalBagQty },
                harga_custom: body.harga_custom,
                custom_free: false,
              });

              try {
                await callGasBackend(env, 'delete_order', {
                  row: oldRow,
                  expected_nama: expectedNama,
                });
              } catch (delErr) {
                throw new Error(
                  'Data baru tersimpan di baris ' + created.row +
                  ', tetapi gagal menghapus baris lama ' + oldRow +
                  ' (' + (delErr && delErr.message ? delErr.message : 'error') +
                  '). Hapus manual baris lama di Rekap.'
                );
              }

              return jsonRes(Object.assign({}, created, { fallback: true }));
            }
          }
          if (path === '/api/admin/belanja' && request.method === 'POST') {
            const body = await readJsonBody(request, 65536);
            return jsonRes(await callGasBackend(env, 'append_belanja', body));
          }
          return jsonRes({ ok: false, error: 'Endpoint admin tidak dikenal.' }, 404);
        } catch (err) {
          return jsonRes({ ok: false, error: err && err.message ? err.message : 'Permintaan gagal.' }, 502);
        }
      }

      return jsonRes({ ok: false, error: 'API endpoint tidak ditemukan.' }, 404);
    }

    // 2. Route / and /admin cleanly without trailing-slash redirect loops
    if (path === '/') {
      const homeUrl = new URL('/index.html', url.origin);
      return env.ASSETS.fetch(new Request(homeUrl.toString(), request));
    }

    if (path === '/admin' || path === '/admin/') {
      const adminUrl = new URL('/admin.html', url.origin);
      const assetRes = await env.ASSETS.fetch(new Request(adminUrl.toString(), request));
      const headers = new Headers(assetRes.headers);
      headers.set('X-Robots-Tag', 'noindex, nofollow');
      return new Response(assetRes.body, { status: assetRes.status, headers });
    }

    // 3. Static Assets fallback
    return env.ASSETS.fetch(request);
  },
};
