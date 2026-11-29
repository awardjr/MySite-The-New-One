import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#lib/server/db.js', async () => {
	const { migratedTestDb } = await import('./test-db');
	return { db: await migratedTestDb() };
});
vi.mock('#lib/server/email.js', () => ({ sendPasswordResetEmail: vi.fn(async () => true) }));
vi.mock('$app/env', () => ({ dev: false, browser: false, building: false }));

import { fakeCookies, uniqueAddress } from './route-helpers';
import { authHeaders, seedAdmin } from './auth-helpers';
import { getTestDb } from './test-db';
import {
	createAdmin,
	generateRecoveryKey,
	hashSecret,
	loginAttempts,
	normalizeRecoveryKey,
	requestEmailPasswordReset,
	verifySecret
} from '#lib/server/auth.js';
import { sendPasswordResetEmail } from '#lib/server/email.js';

const testDb = getTestDb();
const PASSWORD = 'supersecret123';

beforeEach(async () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date('2026-01-15T12:00:10Z'));
	await seedAdmin('Admin', 'admin@ideabutt.com', PASSWORD);
});

afterEach(() => {
	vi.useRealTimers();
});

describe('password hashing', () => {
	it('treats missing or malformed hashes as a mismatch', async () => {
		for (const stored of [null, undefined, '', 'not-a-hash']) {
			expect(await verifySecret('hunter22', stored), String(stored)).toBe(false);
		}
		expect(await verifySecret('', await hashSecret('x'))).toBe(false);
	});
});

describe('recovery keys', () => {
	it('generates distinct grouped keys and normalizes what people type', () => {
		const key = generateRecoveryKey();

		expect(key).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
		expect(generateRecoveryKey()).not.toBe(key);
		expect(normalizeRecoveryKey(' ab12-cd34 ef56_gh78 ')).toBe('AB12CD34EF56GH78');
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
		expect(await createAdmin('second', 'second@ideabutt.com', PASSWORD)).toBeNull();
		expect(() =>
			testDb
				.prepare(
					`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('x', 'x', 'x@ideabutt.com', 0, '', '')`
				)
				.run()
		).toThrow(/Only one admin account/);
	});
});

describe('stored secrets', () => {
	const columnValues = (table: string) =>
		JSON.stringify(testDb.prepare(`SELECT * FROM "${table}"`).all());

	it('keeps reset tokens only as hashes', async () => {
		authHeaders(fakeCookies());
		await requestEmailPasswordReset('admin');
		const link = vi.mocked(sendPasswordResetEmail).mock.calls.at(-1)?.[1] ?? '';
		const token = new URL(link).searchParams.get('token') ?? '';

		expect(token).toHaveLength(24);
		expect(columnValues('verification')).not.toContain(token);
	});
});
