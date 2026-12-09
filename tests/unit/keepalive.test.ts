import { test, expect, vi } from 'vitest';
test('keepalive pings /api/health every 10 min only on Render', async () => {
  vi.useFakeTimers();
  const f = vi.fn().mockResolvedValue(new Response('ok'));
  vi.stubGlobal('fetch', f);
  process.env.NEXT_RUNTIME = 'nodejs';
  const { register } = await import('../../src/instrumentation');
  await register(); vi.advanceTimersByTime(30 * 60 * 1000); expect(f).not.toHaveBeenCalled();
  process.env.RENDER_EXTERNAL_URL = 'https://narj-ev360-ai.onrender.com';
  await register(); await register();
  vi.advanceTimersByTime(30 * 60 * 1000);
  expect(f).toHaveBeenCalledTimes(3);
  expect(f.mock.calls[0][0]).toBe('https://narj-ev360-ai.onrender.com/api/health');
});
