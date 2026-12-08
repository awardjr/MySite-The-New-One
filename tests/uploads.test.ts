import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { uploadDir } = await vi.hoisted(async () => {
	const { mkdtempSync } = await import('node:fs');
	const { tmpdir } = await import('node:os');
	const { join } = await import('node:path');
	const dir = mkdtempSync(join(tmpdir(), 'mysite-uploads-test-'));
	process.env.UPLOAD_DIR = dir;
	return { uploadDir: dir };
});

import { outcome } from './route-helpers';
import { resolveUploadPath } from '#lib/server/uploadPath.js';
import { saveUploadedImage } from '#lib/server/uploads.js';
import { POST as uploadEndpoint } from '../src/routes/admin/upload/+server';
import { GET as serveUpload } from '../src/routes/uploads/[...path]/+server';

const BASE = path.resolve('/srv/uploads');
const MAX_SIZE = 5 * 1024 * 1024;
const picture = (width: number, height: number) =>
	sharp({ create: { width, height, channels: 3, background: 'red' } });
const PNG_BYTES = new Uint8Array(await picture(4, 4).png().toBuffer());
const NOT_AN_IMAGE = new Uint8Array([1, 2, 3, 4]);

const image = (name = 'photo.png', type = 'image/png', content: BlobPart = PNG_BYTES) =>
	new File([content], name, { type });
const storedPath = (publicPath: string) => path.join(uploadDir, path.basename(publicPath));

beforeEach(() => {
	fs.rmSync(uploadDir, { recursive: true, force: true });
	fs.mkdirSync(uploadDir, { recursive: true });
});

afterEach(() => {
	vi.restoreAllMocks();
});

afterAll(() => {
	fs.rmSync(uploadDir, { recursive: true, force: true });
});

describe('resolveUploadPath', () => {
	it('resolves an allowed image inside the upload dir to its path and type', () => {
		for (const [file, contentType] of [
			['123-abc.webp', 'image/webp'],
			['a.jpg', 'image/jpeg'],
			['a.JPEG', 'image/jpeg'],
			['a.png', 'image/png'],
			['a.gif', 'image/gif'],
			['a.svg', 'image/svg+xml'],
			['nested/a.png', 'image/png']
		]) {
			expect(resolveUploadPath(file, BASE), file).toEqual({
				filePath: path.join(BASE, file),
				contentType
			});
		}
	});

	it('rejects non-images and paths that leave or are the upload dir', () => {
		for (const file of [
			'test.sqlite3',
			'page.html',
			'noextension',
			'a.png.exe',
			'.png',
			'../data/test.sqlite3',
			'../secret.png',
			'a/../../secret.png',
			'..',
			'.',
			'a/..',
			'../uploads-private/a.png',
			'/etc/passwd.png',
			'',
			'a.png\0.txt'
		]) {
			expect(resolveUploadPath(file, BASE), JSON.stringify(file)).toBeNull();
		}
	});
});

describe('saveUploadedImage', () => {
	it('stores a still image as WebP under a fresh generated name, ignoring the client name', async () => {
		const publicPath = await saveUploadedImage(image('../../evil.html'));

		expect(publicPath).toMatch(/^\/uploads\/\d+-[0-9a-f]{12}-4\.webp$/);
		expect((await sharp(storedPath(publicPath)).metadata()).format).toBe('webp');
		expect(await saveUploadedImage(image('../../evil.html'))).not.toBe(publicPath);
	});

	it('converts an animated image to animated WebP, keeping every frame', async () => {
		const frame = (background: string) =>
			sharp({ create: { width: 4, height: 4, channels: 3, background } })
				.png()
				.toBuffer();
		const frames = await Promise.all([frame('red'), frame('blue')]);
		const animated = new Uint8Array(
			await sharp(frames, { join: { animated: true } })
				.gif()
				.toBuffer()
		);

		const publicPath = await saveUploadedImage(image('a.gif', 'image/gif', animated));

		expect(path.extname(publicPath)).toBe('.webp');
		expect(await sharp(storedPath(publicPath), { animated: true }).metadata()).toMatchObject({
			format: 'webp',
			pages: 2
		});
	});

	it('refuses empty, unsupported or unreadable files, saving nothing', async () => {
		const refused: [File, string][] = [
			[image('a.png', 'image/png', ''), 'No file was uploaded.'],
			[image('a.png', 'text/html'), 'Unsupported file type'],
			[image('a.png', 'application/pdf'), 'Unsupported file type'],
			[image('a.png', 'image/bmp'), 'Unsupported file type'],
			[image('a.png', ''), 'Unsupported file type'],
			[image('a.png', 'image/png', NOT_AN_IMAGE), 'could not be read as an image'],
			[image('a.svg', 'image/svg+xml', '<p>not a drawing</p>'), 'could not be read as an SVG']
		];

		for (const [file, error] of refused) {
			await expect(saveUploadedImage(file), error).rejects.toThrow(error);
		}
		expect(fs.readdirSync(uploadDir)).toEqual([]);
	});

	it('accepts exactly 5 MB and rejects one byte more', async () => {
		const atLimit = image('a.png', 'image/png', new Uint8Array(MAX_SIZE));
		const overLimit = image('a.png', 'image/png', new Uint8Array(MAX_SIZE + 1));

		await expect(saveUploadedImage(atLimit)).rejects.toThrow('could not be read');
		await expect(saveUploadedImage(overLimit)).rejects.toThrow('too large');
	});

	describe('SVG sanitizing', () => {
		const saveSvg = async (svg: string) =>
			fs.readFileSync(
				storedPath(await saveUploadedImage(image('a.svg', 'image/svg+xml', svg))),
				'utf8'
			);

		it('keeps drawing markup and case-sensitive names, adding the SVG namespace', async () => {
			const svg =
				'<svg viewBox="0 0 10 10">' +
				'<defs><clipPath id="c"><rect width="1" height="1"></rect></clipPath>' +
				'<linearGradient id="g" gradientUnits="userSpaceOnUse"></linearGradient></defs>' +
				'<text x="1">Hi\u00a0there</text></svg>';

			expect(await saveSvg(svg)).toBe(
				'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">' +
					'<defs><clipPath id="c"><rect width="1" height="1"/></clipPath>' +
					'<linearGradient id="g" gradientUnits="userSpaceOnUse"/></defs>' +
					'<text x="1">Hi\u00a0there</text></svg>'
			);
		});

		it('removes style elements', async () => {
			expect(await saveSvg('<svg><style>*{fill:url(https://x.test)}</style></svg>')).not.toMatch(
				/style|x\.test/i
			);
		});
	});
});

describe('POST /admin/upload', () => {
	const post = (fields: Record<string, string | File>) => {
		const body = new FormData();
		for (const [name, value] of Object.entries(fields)) body.set(name, value);
		const request = new Request('https://example.test/admin/upload', { method: 'POST', body });
		return uploadEndpoint({ request } as never) as Promise<Response>;
	};

	it('returns the public path of the saved image', async () => {
		const response = await post({ file: image() });

		expect(response.status).toBe(200);
		const { path: publicPath } = (await response.json()) as { path: string };
		expect(fs.existsSync(storedPath(publicPath))).toBe(true);
	});

	it('answers 400 with the reason when no file is sent or the file is refused', async () => {
		const missing = await post({ file: 'not a file' });
		expect(missing.status).toBe(400);
		expect(await missing.json()).toEqual({ error: 'No file was uploaded.' });

		const refused = await post({ file: image('a.txt', 'text/plain') });
		expect(refused.status).toBe(400);
		expect(((await refused.json()) as { error: string }).error).toMatch(/Unsupported file type/);
	});

	it('hides internal failure details', async () => {
		vi.spyOn(fsPromises, 'writeFile').mockRejectedValue(new Error('EACCES: /secret/path'));

		const response = await post({ file: image() });

		expect(response.status).toBe(500);
		expect(await response.json()).toEqual({ error: 'Upload failed.' });
	});
});

describe('GET /uploads/*', () => {
	const get = (file: string, headers: Record<string, string> = {}) =>
		outcome<Response>(() =>
			serveUpload({
				params: { path: file },
				request: new Request(`https://example.test/uploads/${file}`, { headers })
			} as never)
		);
	const responseFor = async (file: string, headers?: Record<string, string>) =>
		(await get(file, headers)).data;

	beforeEach(() => {
		fs.writeFileSync(path.join(uploadDir, 'a.png'), PNG_BYTES);
		fs.writeFileSync(path.join(uploadDir, 'a.svg'), '<svg></svg>');
	});

	it('streams files with safe caching headers, sandboxing SVGs so they cannot run in the site origin', async () => {
		const response = await responseFor('a.png');

		expect(response.status).toBe(200);
		expect(new Uint8Array(await response.arrayBuffer())).toEqual(PNG_BYTES);
		expect(response.headers.get('Content-Type')).toBe('image/png');
		expect(response.headers.get('Content-Length')).toBe(String(PNG_BYTES.length));
		expect(response.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
		expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
		expect(response.headers.get('Content-Security-Policy')).toBeNull();

		const csp = (await responseFor('a.svg')).headers.get('Content-Security-Policy');

		expect(csp).toContain("default-src 'none'");
		expect(csp).toContain('sandbox');
	});

	it('returns 404 for missing files, disallowed files and directories', async () => {
		fs.writeFileSync(path.join(uploadDir, 'notes.txt'), 'private');
		fs.mkdirSync(path.join(uploadDir, 'folder.png'));

		for (const file of ['missing.png', 'notes.txt', 'folder.png']) {
			expect(await get(file), file).toMatchObject({ kind: 'error', status: 404 });
		}
	});

	it('answers 304 when the cached copy is current', async () => {
		const etag = (await responseFor('a.png')).headers.get('ETag') as string;
		const response = await responseFor('a.png', { 'If-None-Match': etag });

		expect(response.status).toBe(304);
		expect(await response.text()).toBe('');
	});
});
