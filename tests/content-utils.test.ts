import { describe, expect, it } from 'vitest';
import { renderPostHtml, sanitizePostHtml } from '#lib/server/content/utils.js';

describe('sanitizePostHtml', () => {
	it('allows images from the web and data URIs, but not script URLs', () => {
		const data = 'data:image/png;base64,AAAA';
		expect(sanitizePostHtml(`<img src="${data}">`)).toContain(`src="${data}"`);
		expect(sanitizePostHtml('<img src="https://ideabutt.com/a.png">')).toContain(
			'src="https://ideabutt.com/a.png"'
		);
		expect(sanitizePostHtml('<img src="javascript:alert(1)">')).not.toContain('src=');
	});

	it('forces rel="noopener noreferrer" on new-tab links only, whatever the case of the target', () => {
		for (const target of ['_blank', '_BLANK']) {
			const clean = sanitizePostHtml(
				`<a href="https://ideabutt.com" target="${target}" rel="opener">x</a>`
			);
			expect(clean, target).toContain('rel="noopener noreferrer"');
			expect(clean, target).not.toContain('rel="opener"');
		}
		expect(sanitizePostHtml('<a href="https://ideabutt.com">click</a>')).not.toContain('rel=');
	});

	it('marks post images to load lazily, overriding the submitted values', () => {
		const clean = sanitizePostHtml('<img src="/a.png" loading="eager" decoding="sync">');
		expect(clean).toContain('loading="lazy"');
		expect(clean).toContain('decoding="async"');
		expect(clean).not.toContain('eager');
	});

	it('keeps the layout styles the editor emits', () => {
		for (const html of [
			'<p style="text-align:center">Hi</p>',
			'<p style="margin-left:40px">Hi</p>',
			'<figure class="image image_resized" style="width:50%"></figure>',
			'<ol style="list-style-type:lower-alpha"><li>a</li></ol>'
		]) {
			expect(sanitizePostHtml(html)).toBe(html);
		}
		expect(sanitizePostHtml('<img src="/a.png" style="aspect-ratio:16/9">')).toContain(
			'aspect-ratio:16/9'
		);
	});

	it('drops layout styles with unsafe values', () => {
		for (const style of [
			'width:expression(alert(1))',
			'width:calc(100vw)',
			'margin-left:-100px',
			'text-align:url(x)',
			'list-style-type:url(x)'
		]) {
			expect(sanitizePostHtml(`<p style="${style}">Hi</p>`), style).toBe('<p>Hi</p>');
		}
	});
});

describe('renderPostHtml', () => {
	const render = (url: string) =>
		renderPostHtml(sanitizePostHtml(`<oembed url="${url}"></oembed>`), 'ideabutt.com');

	it('turns each supported media link into its player', () => {
		for (const [url, src] of [
			[
				'https://www.youtube.com/watch?v=abc_-1&t=42',
				'https://www.youtube.com/embed/abc_-1?start=42'
			],
			['https://youtu.be/abc', 'https://www.youtube.com/embed/abc'],
			['https://www.youtube.com/shorts/abc', 'https://www.youtube.com/embed/abc'],
			['https://vimeo.com/123456', 'https://player.vimeo.com/video/123456'],
			['https://www.dailymotion.com/video/x8abc', 'https://www.dailymotion.com/embed/video/x8abc'],
			['https://open.spotify.com/track/abc', 'https://open.spotify.com/embed/track/abc'],
			[
				'https://www.twitch.tv/some_channel',
				'https://player.twitch.tv/?channel=some_channel&amp;parent=ideabutt.com&amp;autoplay=false'
			],
			[
				'https://www.twitch.tv/videos/123456',
				'https://player.twitch.tv/?video=123456&amp;parent=ideabutt.com&amp;autoplay=false'
			],
			[
				'https://www.twitch.tv/some_channel/clip/Funny-Clip_1',
				'https://clips.twitch.tv/embed?clip=Funny-Clip_1&amp;parent=ideabutt.com&amp;autoplay=false'
			],
			[
				'https://bsky.app/profile/did:plc:z72i7hdynmk6r22z27h6tvur/post/3n2ozugncr22j',
				'https://embed.bsky.app/embed/did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.post/3n2ozugncr22j?colorMode=system'
			],
			[
				'https://clips.twitch.tv/Funny-Clip_1',
				'https://clips.twitch.tv/embed?clip=Funny-Clip_1&amp;parent=ideabutt.com&amp;autoplay=false'
			]
		]) {
			const html = render(url);
			expect(html, url).toMatch(/^<iframe [^>]*><\/iframe>$/);
			expect(html, url).toContain(`src="${src}"`);
			expect(html, url).toContain('allowfullscreen=""');
		}
	});

	it('removes unsupported embeds', () => {
		for (const url of [
			'https://evil.test/video',
			'javascript:alert(1)',
			'https://www.youtube.com.evil.test/watch?v=a',
			'https://www.twitch.tv/directory/category/chess',
			'https://bsky.app/profile/bsky.app/post/3n2ozugncr22j'
		]) {
			expect(render(url), url).toBe('');
		}
	});

	it('leaves the rest of the post untouched', () => {
		const html =
			'<p>a &amp; b</p><figure class="media"><oembed url="https://vimeo.com/1"></oembed></figure>';
		expect(renderPostHtml(html, 'ideabutt.com')).toMatch(
			/^<p>a &amp; b<\/p><figure class="media"><iframe [^>]*><\/iframe><\/figure>$/
		);
	});
});
