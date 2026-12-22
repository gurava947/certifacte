// Vercel serverless function: serves a crawler-friendly HTML page with Open
// Graph / Twitter Card meta tags for a certificate verification link, then
// redirects a human visitor straight into the real app at /?verify=<token>.
// Kept as a plain Vercel Node function (not part of the Vite/React bundle)
// because link-unfurling bots (WhatsApp/Telegram/Facebook/etc.) need a
// server-rendered <head> before any client-side JavaScript runs.

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderPage({ title, description, redirectUrl }) {
  const safeTitle = escapeHtml(title);
  const safeDescription = escapeHtml(description);
  const safeRedirect = escapeHtml(redirectUrl);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${safeTitle}</title>
<meta name="description" content="${safeDescription}" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${safeTitle}" />
<meta property="og:description" content="${safeDescription}" />
<meta property="og:url" content="${safeRedirect}" />
<meta name="twitter:card" content="summary" />
<meta name="twitter:title" content="${safeTitle}" />
<meta name="twitter:description" content="${safeDescription}" />
<meta http-equiv="refresh" content="0;url=${safeRedirect}" />
</head>
<body>
<p>Opening certificate&hellip; <a href="${safeRedirect}">Click here</a> if you are not redirected automatically.</p>
</body>
</html>`;
}

module.exports = async function handler(req, res) {
  const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  const origin = `https://${req.headers.host}`;
  const redirectUrl = token ? `${origin}/?verify=${encodeURIComponent(token)}` : origin;

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  let title = 'PS Certificate';
  let description = 'Public certificate verification';

  if (token && supabaseUrl && anonKey) {
    try {
      const response = await fetch(`${supabaseUrl}/rest/v1/rpc/verify_certificate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`
        },
        body: JSON.stringify({ token })
      });
      const data = await response.json();
      const record = Array.isArray(data) ? data[0] : null;
      if (record) {
        const name = record?.payload?.approvalCommentSubject?.name;
        const status = String(record.status || 'active').toUpperCase();
        description = [record.certificate_number, status, name].filter(Boolean).join(' • ');
      } else {
        description = 'This certificate link could not be found. It may have been revoked.';
      }
    } catch {
      // Keep the default description if the lookup fails; the redirect still works.
    }
  } else if (!token) {
    description = 'No verification token was provided.';
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(renderPage({ title, description, redirectUrl }));
};
