import { afterEach, describe, expect, it, vi } from 'vitest';
import { siteOrigin } from '#lib/server/origin.js';

const requestUrl = new URL('https://request.test/admin/forgot-password');

afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
});

describe('siteOrigin', () => {
	it('prefers the origin of ORIGIN, falling back to the request when it is unset', () => {
		vi.stubEnv('ORIGIN', 'https://configured.test/some/path?x=1');
		expect(siteOrigin(requestUrl)).toBe('https://configured.test');

		vi.stubEnv('ORIGIN', '');
		expect(siteOrigin(requestUrl)).toBe('https://request.test');
	});

	it('logs an invalid ORIGIN and falls back to the request', () => {
		vi.stubEnv('ORIGIN', 'not a url');
		const logged = vi.spyOn(console, 'error').mockImplementation(() => {});

		expect(siteOrigin(requestUrl)).toBe('https://request.test');
		expect(logged).toHaveBeenCalledOnce();
	});
});
