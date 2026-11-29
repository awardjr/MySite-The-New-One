import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import nodemailer from 'nodemailer';
import { getEmailTransporter, sendEmail, sendPasswordResetEmail } from '#lib/server/email.js';

const SMTP_VARIABLES = [
	'SMTP_HOST',
	'SMTP_SERVICE',
	'SMTP_PORT',
	'SMTP_USER',
	'SMTP_PASS',
	'SMTP_FROM',
	'SMTP_SECURE',
	'SMTP_REQUIRE_TLS',
	'SMTP_IGNORE_TLS'
];
const message = { to: 'recipient@ideabutt.com', subject: 'Hello', text: 'Plain text' };

type SentMail = { from: string; to: string; subject: string; text: string; html?: string };
type SendMail = (mail: SentMail) => Promise<unknown>;

function fakeTransport(sendMail = vi.fn<SendMail>().mockResolvedValue({ messageId: '123' })) {
	const createTransport = vi.spyOn(nodemailer, 'createTransport').mockReturnValue({
		sendMail
	} as unknown as ReturnType<typeof nodemailer.createTransport>);
	return { createTransport, sendMail };
}

function transportConfig(): unknown {
	const { createTransport } = fakeTransport();
	getEmailTransporter();
	return createTransport.mock.lastCall?.[0];
}

beforeEach(() => {
	for (const name of SMTP_VARIABLES) vi.stubEnv(name, '');
});

afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
});

describe('SMTP configuration', () => {
	it('is off without a host or service, and blank values count as unset', () => {
		vi.stubEnv('SMTP_USER', 'mailer@ideabutt.com');
		expect(getEmailTransporter()).toBeNull();
	});

	it('uses all the settings given for a host', () => {
		vi.stubEnv('SMTP_HOST', 'smtp.ideabutt.com');
		vi.stubEnv('SMTP_PORT', '2525');
		vi.stubEnv('SMTP_USER', 'mailer@ideabutt.com');
		vi.stubEnv('SMTP_PASS', 'secret123');
		vi.stubEnv('SMTP_SECURE', 'true');

		expect(transportConfig()).toEqual({
			host: 'smtp.ideabutt.com',
			port: 2525,
			secure: true,
			auth: { user: 'mailer@ideabutt.com', pass: 'secret123' }
		});
	});

	it('defaults to port 587 with STARTTLS, using implicit TLS on 465 unless told otherwise', () => {
		vi.stubEnv('SMTP_HOST', 'smtp.ideabutt.com');
		expect(transportConfig()).toEqual({ host: 'smtp.ideabutt.com', port: 587, secure: false });

		for (const [port, secure, expected] of [
			['not-a-port', '', { port: 587, secure: false }],
			['465', '', { port: 465, secure: true }],
			['465', 'false', { port: 465, secure: false }]
		] as const) {
			vi.stubEnv('SMTP_PORT', port);
			vi.stubEnv('SMTP_SECURE', secure);
			expect(transportConfig(), `port ${port}, secure ${secure}`).toMatchObject(expected);
		}
	});

	it('prefers a named service over a host', () => {
		vi.stubEnv('SMTP_SERVICE', 'gmail');
		vi.stubEnv('SMTP_HOST', 'smtp.ideabutt.com');

		expect(transportConfig()).toEqual({ service: 'gmail' });
	});

	it('turns the TLS flags on only for "true" or "1"', () => {
		vi.stubEnv('SMTP_HOST', 'smtp.ideabutt.com');

		for (const [value, expected] of [
			['true', true],
			['1', true],
			['false', false],
			['yes', false]
		] as const) {
			vi.stubEnv('SMTP_REQUIRE_TLS', value);
			vi.stubEnv('SMTP_IGNORE_TLS', value);
			expect(transportConfig(), value).toMatchObject({ requireTLS: expected, ignoreTLS: expected });
		}
	});
});

describe('sendEmail', () => {
	it('logs the message instead of sending when SMTP is not configured', async () => {
		const log = vi.spyOn(console, 'info').mockImplementation(() => {});
		const { createTransport } = fakeTransport();

		expect(await sendEmail(message)).toBe(true);

		expect(createTransport).not.toHaveBeenCalled();
		const output = log.mock.calls[0][0] as string;
		expect(output).toContain('[EMAIL DISPATCH (LOCAL / NO SMTP)]');
		expect(output).toContain('To: recipient@ideabutt.com');
		expect(output).toContain('Plain text');
	});

	it('sends through the transport from SMTP_FROM, else SMTP_USER, else a placeholder', async () => {
		vi.stubEnv('SMTP_HOST', 'smtp.ideabutt.com');
		const { sendMail } = fakeTransport();

		expect(await sendEmail({ ...message, html: '<p>HTML text</p>' })).toBe(true);
		expect(sendMail).toHaveBeenLastCalledWith({
			from: 'noreply@localhost',
			...message,
			html: '<p>HTML text</p>'
		});

		vi.stubEnv('SMTP_USER', 'mailer@ideabutt.com');
		await sendEmail(message);
		expect(sendMail.mock.lastCall?.[0].from).toBe('mailer@ideabutt.com');

		vi.stubEnv('SMTP_FROM', 'Site Admin <noreply@ideabutt.com>');
		await sendEmail(message);
		expect(sendMail.mock.lastCall?.[0].from).toBe('Site Admin <noreply@ideabutt.com>');
	});

	it('reports a delivery failure without throwing', async () => {
		vi.stubEnv('SMTP_HOST', 'smtp.ideabutt.com');
		fakeTransport(vi.fn<SendMail>().mockRejectedValue(new Error('Connection timed out')));
		const logged = vi.spyOn(console, 'error').mockImplementation(() => {});

		expect(await sendEmail(message)).toBe(false);

		expect(logged).toHaveBeenCalledWith(
			expect.stringContaining('Failed to send email to recipient@ideabutt.com'),
			expect.any(Error)
		);
	});
});

describe('sendPasswordResetEmail', () => {
	it('puts the reset link in both the text and HTML bodies', async () => {
		vi.stubEnv('SMTP_HOST', 'smtp.ideabutt.com');
		const { sendMail } = fakeTransport();
		const link = 'https://ideabutt.com/admin/reset?token=test-token-123';

		expect(await sendPasswordResetEmail('admin@ideabutt.com', link)).toBe(true);

		const sent = sendMail.mock.calls[0][0];
		expect(sent.to).toBe('admin@ideabutt.com');
		expect(sent.subject).toBe('Password Reset Request');
		expect(sent.text).toContain(link);
		expect(sent.html).toContain(`href="${link}"`);
	});
});
