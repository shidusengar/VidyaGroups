export async function GET(request) {
  const cronSecret = process.env.CRON_SECRET || '';
  if (!cronSecret) {
    return Response.json(
      { ok: false, error: 'CRON_SECRET not configured.' },
      { status: 503 }
    );
  }

  const authHeader = request.headers.get('authorization') || '';
  if (authHeader !== `Bearer ${cronSecret}`) {
    return Response.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  }

  const todayISO = new Date().toISOString().slice(0, 10);
  const webhookUrl = String(process.env.REMINDER_WEBHOOK_URL || '').trim();
  const webhookToken = String(process.env.REMINDER_WEBHOOK_TOKEN || '').trim();

  if (!webhookUrl) {
    return Response.json({
      ok: true,
      dispatched: false,
      date: todayISO,
      reason: 'REMINDER_WEBHOOK_URL not set; dashboard auto-reminder queue remains active.',
    });
  }

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (webhookToken) {
      headers.Authorization = `Bearer ${webhookToken}`;
    }

    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        source: 'vercel-cron',
        date: todayISO,
        modules: ['library', 'hostel'],
      }),
    });

    if (!res.ok) {
      return Response.json(
        { ok: false, dispatched: false, status: res.status, date: todayISO },
        { status: 502 }
      );
    }

    return Response.json({
      ok: true,
      dispatched: true,
      date: todayISO,
      modules: ['library', 'hostel'],
    });
  } catch {
    return Response.json(
      { ok: false, dispatched: false, date: todayISO, error: 'Webhook dispatch failed.' },
      { status: 502 }
    );
  }
}
