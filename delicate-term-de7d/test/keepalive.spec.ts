import { env, fetchMock, createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import worker from '../src/index';

beforeAll(() => {
	fetchMock.activate();
	fetchMock.disableNetConnect();
});

afterEach(() => fetchMock.assertNoPendingInterceptors());

const SUPABASE_URL = 'https://keepalive-test.supabase.co';

const controller: ScheduledController = {
	scheduledTime: Date.now(),
	cron: '17 4 * * *',
	type: 'scheduled',
	noRetry: () => {},
};

describe('scheduled keepalive', () => {
	it('reads one issue slug from Supabase and resolves', async () => {
		fetchMock
			.get(SUPABASE_URL)
			.intercept({ method: 'GET', path: (path) => path.startsWith('/rest/v1/issues') })
			.reply(200, [{ slug: 'issue-1' }]);

		const testEnv = { ...env, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key' };
		const ctx = createExecutionContext();
		await expect(worker.scheduled(controller, testEnv, ctx)).resolves.toBeUndefined();
		await waitOnExecutionContext(ctx);
	});

	it('rejects when Supabase returns an error', async () => {
		fetchMock
			.get(SUPABASE_URL)
			.intercept({ method: 'GET', path: (path) => path.startsWith('/rest/v1/issues') })
			.reply(500, { message: 'internal error', code: 'XX000' });

		const testEnv = { ...env, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key' };
		const ctx = createExecutionContext();
		await expect(worker.scheduled(controller, testEnv, ctx)).rejects.toThrow();
		await waitOnExecutionContext(ctx);
	});
});
