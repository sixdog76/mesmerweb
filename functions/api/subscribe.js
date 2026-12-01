const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GUIDE_PATH = '/First_Descent_Free_Guide.pdf';

function json(data, status = 200) {
  return Response.json(data, {status, headers: {'Cache-Control': 'no-store'}});
}

export async function onRequestPost({request, env}) {
  const isForm = request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded');
  let email;
  try {
    const value = isForm ? (await request.formData()).get('email') : (await request.json())?.email;
    email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  } catch {
    return json({ok: false, error: 'Invalid request body.'}, 400);
  }
  if (email.length > 254 || !EMAIL_RE.test(email)) {
    return json({ok: false, error: 'Please enter a valid email address.'}, 400);
  }
  try {
    await env.GUIDE_DB.prepare(
      'INSERT INTO guide_signups (email) VALUES (?) ON CONFLICT(email) DO NOTHING'
    ).bind(email).run();
  } catch {
    console.error('[guide-signup] Database write failed');
    return json({ok: false, error: 'Could not save your signup. Please try again.'}, 503);
  }
  if (isForm) return Response.redirect(new URL(GUIDE_PATH, request.url).href, 303);
  return json({ok: true, download: GUIDE_PATH});
}
