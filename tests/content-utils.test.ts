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

	it('keeps the layout markup the editor emits', () => {
		for (const html of [
			'<p style="text-align:center">Hi</p>',
			'<ol start="3" type="a"><li><p>a</p></li></ol>',
			'<div class="tableWrapper"><table style="min-width:75px"><colgroup><col style="width:120px" /><col style="min-width:25px" /></colgroup><tbody><tr><th colwidth="120"><p>a</p></th><td><p>b</p></td></tr></tbody></table></div>'
		]) {
			expect(sanitizePostHtml(html)).toBe(html);
		}
		expect(sanitizePostHtml('<img src="/a.png" width="320" height="240">')).toMatch(
			/width="320" height="240"/
		);
	});

	it('drops layout styles with unsafe values', () => {
		for (const style of [
			'width:expression(alert(1))',
			'width:calc(100vw)',
			'min-width:-100px',
			'margin-left:40px',
			'text-align:url(x)',
			'position:fixed'
		]) {
			expect(sanitizePostHtml(`<p style="${style}">Hi</p>`), style).toBe('<p>Hi</p>');
		}
	});
});

describe('sanitizePostHtml embeds', () => {
	const player = (src: string, wrapper = 'data-youtube-video') =>
		`<div ${wrapper}=""><iframe src="${src}" width="640" height="480" allowfullscreen="true" autoplay="false" onload="alert(1)"></iframe></div>`;

	it('keeps YouTube and Twitch players and fixes their attributes', () => {
		for (const [src, wrapper, title] of [
			['https://www.youtube.com/embed/abc_-1?start=42', 'data-youtube-video', 'YouTube video'],
			['https://www.youtube-nocookie.com/embed/abc', 'data-youtube-video', 'YouTube video'],
			[
				'https://player.twitch.tv/?channel=abc&parent=localhost',
				'data-twitch-video',
				'Twitch video'
			],
			[
				'https://clips.twitch.tv/embed?clip=Abc&parent=localhost',
				'data-twitch-video',
				'Twitch clip'
			]
		]) {
			const clean = sanitizePostHtml(player(src, wrapper));
			expect(clean, src).toMatch(new RegExp(`^<div ${wrapper}><iframe [^>]*></iframe></div>$`));
			expect(clean, src).toContain(`src="${src.replaceAll('&', '&amp;')}"`);
			expect(clean, src).toContain(`title="${title}"`);
			expect(clean, src).toContain('loading="lazy"');
			expect(clean, src).not.toContain('onload');
			expect(clean, src).not.toContain('autoplay');
		}
	});

	it('removes iframes from anywhere else', () => {
		for (const src of [
			'https://evil.test/embed/abc',
			'https://www.youtube.com.evil.test/embed/abc',
			'http://www.youtube.com/embed/abc',
			'javascript:alert(1)',
			'/embed/abc',
			'//evil.test/embed/abc'
		]) {
			expect(sanitizePostHtml(player(src)), src).toBe('<div data-youtube-video></div>');
		}
		expect(sanitizePostHtml('<iframe srcdoc="<script>alert(1)</script>"></iframe>')).toBe('');
	});

	it('stores HTML embeds escaped, so the raw HTML is never parsed as part of the post', () => {
		const raw =
			'<blockquote class="x">a & b</blockquote><script async src="https://e.test/a.js?x=1&amp;y=2"></script>';
		const escaped = raw.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
		const clean = sanitizePostHtml(
			`<div data-html-embed="${escaped}"></div><script>alert(1)</script>`
		);
		expect(clean).toBe(
			`<div data-html-embed="${raw.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')}"></div>`
		);
	});
});

describe('renderPostHtml', () => {
	it('expands HTML embeds back into the exact HTML that was pasted', () => {
		const raw =
			'<blockquote class="x">a & b &lt;3</blockquote><script>let s = "<\\/script>" + \'&amp;\';</script>';
		const stored = sanitizePostHtml(
			`<p>Before</p><div data-html-embed="${raw.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}"></div><p>After &amp; done</p>`
		);
		expect(renderPostHtml(stored, 'ideabutt.com')).toBe(
			`<p>Before</p><div data-html-embed>${raw}</div><p>After &amp; done</p>`
		);
	});

	it('points Twitch players at the host the post is served from', () => {
		const stored = sanitizePostHtml(
			'<div data-twitch-video=""><iframe src="https://player.twitch.tv/?video=123&parent=localhost&autoplay=false"></iframe></div>'
		);
		const html = renderPostHtml(stored, 'ideabutt.com');
		expect(html).toContain(
			'src="https://player.twitch.tv/?video=123&amp;parent=ideabutt.com&amp;autoplay=false"'
		);
		expect(html).not.toContain('localhost');
	});

	it('leaves posts without embeds or scrolling blocks untouched', () => {
		const stored = sanitizePostHtml('<p>a &amp; b</p><p>&lt;pre&gt;</p>');
		expect(renderPostHtml(stored, 'ideabutt.com')).toBe(stored);
	});

	it('lets the keyboard scroll code blocks and tables', () => {
		const stored = sanitizePostHtml(
			'<pre><code>x</code></pre><div class="tableWrapper"><table></table></div>'
		);
		expect(renderPostHtml(stored, 'ideabutt.com')).toBe(
			'<pre tabindex="0"><code>x</code></pre><div tabindex="0" class="tableWrapper"><table></table></div>'
		);
	});

	it('does not change code blocks inside an HTML embed', () => {
		const stored = '<div data-html-embed="&lt;pre&gt;x&lt;/pre&gt;"></div>';
		expect(renderPostHtml(stored, 'ideabutt.com')).toBe('<div data-html-embed><pre>x</pre></div>');
	});
});
