import 'server-only';
import type { AdminAlert } from '@/features/system/types';
import { bunnyAccountStats } from './bunnyStats';
import { prisma } from './db';
import { emailReady, sendEmail } from './email';
import { serverHealth } from './serverHealth';
import { openIncidents } from './uptime';

// What needs an admin's attention, for the Dashboard: bunny.net running out of credit (it pauses
// videos and PDFs at $0), anything the uptime monitor finds down right now, and the server's serious warnings. When Bunny is low, the admins
// (ADMIN_EMAILS) also get an email, at most once a day.

const usd = (n: number) => `$${n.toFixed(2)}`;

function bunnyAlert(a: Awaited<ReturnType<typeof bunnyAccountStats>>): AdminAlert | null {
  if (!a.configured || a.error || !a.lowBalance || a.balance == null) return null;
  const left = a.daysLeft != null ? ` (about ${a.daysLeft} day${a.daysLeft === 1 ? '' : 's'} at the current rate)` : '';
  return {
    level: a.balance < 1 || (a.daysLeft != null && a.daysLeft < 7) ? 'danger' : 'warn',
    message: `bunny.net credit is low: ${usd(a.balance)} left${left}. Videos and PDFs stop when it reaches $0. Top up, or turn on auto-recharge in bunny.net billing.`,
    href: '/admin/bunny',
  };
}

export async function adminAlerts(): Promise<AdminAlert[]> {
  const [bunny, health, down] = await Promise.all([bunnyAccountStats('30d'), serverHealth().catch(() => null), openIncidents().catch(() => [])]);
  const alerts: AdminAlert[] = [];
  for (const d of down) {
    const since = d.since.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' });
    alerts.push({ level: 'danger', message: `${d.name} is down since ${since}: ${d.cause}.`, href: '/admin/server' });
  }
  const low = bunnyAlert(bunny);
  if (low) alerts.push(low);
  for (const w of health?.warnings ?? []) if (w.level === 'danger') alerts.push({ level: 'danger', message: w.message, href: '/admin/server' });
  return alerts;
}

const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;
const EMAIL_EVERY_MS = 24 * 60 * 60 * 1000;
let lastCheck = 0;

/** After requests at most every 6 hours: emails the admins when Bunny's credit is low (once a day at most). */
export function checkBunnyBalanceSoon() {
  if (Date.now() - lastCheck < CHECK_EVERY_MS || !process.env.BUNNY_ACCOUNT_API_KEY || !emailReady()) return;
  lastCheck = Date.now();
  void (async () => {
    const alert = bunnyAlert(await bunnyAccountStats('30d'));
    if (!alert) return;
    // Once a day, even across restarts: the message log remembers the last one.
    const recent = await prisma.outboundMessage.count({ where: { kind: 'admin_alert', createdAt: { gte: new Date(Date.now() - EMAIL_EVERY_MS) } } });
    if (recent) return;
    const site = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
    const admins = (process.env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim()).filter(Boolean);
    for (const to of admins) {
      const subject = 'bunny.net credit is running low';
      const html = `<p style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1f2937">${alert.message}</p><p style="font-family:Arial,sans-serif"><a href="${site}/admin/bunny" style="color:#1d4ed8">Open the Bunny page</a> · <a href="https://dash.bunny.net/account/billing" style="color:#1d4ed8">Top up on bunny.net</a></p>`;
      const result = await sendEmail({ to, subject, html, text: `${alert.message}\n\n${site}/admin/bunny` });
      await prisma.outboundMessage.create({
        data: { channel: 'email', kind: 'admin_alert', to, subject, html, status: result.ok ? 'sent' : 'failed', error: result.ok ? null : result.error },
      });
    }
  })().catch((error) => console.error('bunny balance check failed', error));
}
