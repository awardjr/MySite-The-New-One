// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, expect, it, vi } from 'vitest';
import PageMeta from '#lib/components/PageMeta.svelte';

const { page } = vi.hoisted(() => ({
	page: {
		url: new URL('https://example.com/blog'),
		data: { siteName: 'Site', origin: 'https://example.com', shareImage: '' }
	}
}));
vi.mock('$app/state', () => ({ page }));

let mounted: Record<string, unknown> | undefined;

afterEach(async () => {
	if (mounted) await unmount(mounted);
	mounted = undefined;
	document.title = '';
});

function shareImage(sitePhoto: string, image?: string): string | null | undefined {
	page.data.shareImage = sitePhoto;
	mounted = mount(PageMeta, { target: document.body, props: { title: 'Posts', image } });
	flushSync();
	return document.head.querySelector('meta[property="og:image"]')?.getAttribute('content');
}

it.each(['https://', 'http://a b.jpg', '//'])('leaves out the malformed site photo %s', (photo) => {
	expect(shareImage(photo)).toBeUndefined();
	expect(document.title).toBe('Posts - Site');
});

it('falls back to the site photo when the page image is malformed', () => {
	expect(shareImage('/uploads/me.webp', 'https://')).toBe('https://example.com/uploads/me.webp');
});

it('prefers a valid page image', () => {
	expect(shareImage('/uploads/me.webp', 'https://cdn.test/post.webp')).toBe(
		'https://cdn.test/post.webp'
	);
});

it('skips an svg page image', () => {
	expect(shareImage('/uploads/me.webp', '/uploads/post.svg')).toBe(
		'https://example.com/uploads/me.webp'
	);
});
