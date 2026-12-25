import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#lib/server/db.js', async () => {
	const { migratedTestDb } = await import('./test-db');
	return { db: await migratedTestDb() };
});
vi.mock('$app/env', () => ({ dev: false, browser: false, building: false }));

import { uniqueAddress } from './route-helpers';
import { seedAdmin } from './auth-helpers';
import { getTestDb } from './test-db';
import { createAdmin, hashSecret, loginAttempts, verifySecret } from '#lib/server/auth.js';

const testDb = getTestDb();
const PASSWORD = 'supersecret123';

beforeEach(async () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date('2026-01-15T12:00:10Z'));
	await seedAdmin('Admin', 'admin@ideabutt.com', PASSWORD);
});

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe('password hashing', () => {
	it('treats missing or malformed hashes as a mismatch', async () => {
		for (const stored of [null, undefined, '', 'not-a-hash']) {
			expect(await verifySecret('hunter22', stored), String(stored)).toBe(false);
		}
		expect(await verifySecret('', await hashSecret('x'))).toBe(false);
	});
});

describe('attempt limits', () => {
	it('counts only failed checks, not successes or errors, and stops checking once locked', async () => {
		const address = uniqueAddress();
		const broken = async () => {
			throw new Error('database unavailable');
		};
		for (let i = 0; i < 10; i++) {
			expect(await loginAttempts.guard(address, async () => true)).toBe(true);
			await expect(loginAttempts.guard(address, broken)).rejects.toThrow('database unavailable');
		}
		for (let i = 0; i < 5; i++) {
			expect(await loginAttempts.guard(address, async () => false)).toBe(false);
		}

		const check = vi.fn(async () => true);
		expect(await loginAttempts.guard(address, check)).toBe('locked');
		expect(check).not.toHaveBeenCalled();
	});
});

describe('admin account', () => {
	it('allows only one account, even when inserted directly', async () => {
		expect(await createAdmin('second', 'second@ideabutt.com', PASSWORD)).toBe(false);
		expect(() =>
			testDb
				.prepare(
					`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('x', 'x', 'x@ideabutt.com', 0, '', '')`
				)
				.run()
		).toThrow(/Only one admin account/);
	});
});
