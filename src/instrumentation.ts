// Runs once when the server process starts (Next.js instrumentation): starts the uptime monitor,
// which checks the site every minute (src/server/uptime.ts). Not during `next build`, and only in
// the Node.js runtime.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NEXT_PHASE === 'phase-production-build') return;
  const { startUptimeMonitor } = await import('./server/uptime');
  startUptimeMonitor();
}
