import { JSDOM } from 'jsdom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#lib/server/db.js', async () => {
	const { migratedTestDb } = await import('./test-db');
	return { db: await migratedTestDb() };
});

import { loadPage, outcome, submit } from './route-helpers';
import { getTestDb } from './test-db';
import {
	createPost,
	getHeadlineForPage,
	readContent,
	saveHeadlineForPage,
	updateSection,
	type Post
} from '#lib/server/content.js';
import * as rootLayout from '../src/routes/+layout.server';
import * as homePage from '../src/routes/+page.server';
import * as blogPage from '../src/routes/blog/+page.server';
import * as pressPage from '../src/routes/press/+page.server';
import * as postPage from '../src/routes/blog/[slug]/+page.server';
import { GET as rss } from '../src/routes/blog/rss.xml/+server';
import { GET as sitemap } from '../src/routes/sitemap.xml/+server';
import { GET as robots } from '../src/routes/robots.txt/+server';
import * as adminHome from '../src/routes/admin/(app)/home/+page.server';
import * as adminWorks from '../src/routes/admin/(app)/works/+page.server';
import * as adminPress from '../src/routes/admin/(app)/press/+page.server';
import * as adminContact from '../src/routes/admin/(app)/contact/+page.server';
import * as adminPinball from '../src/routes/admin/(app)/pinball/+page.server';
import * as adminBlog from '../src/routes/admin/(app)/blog/+page.server';
import * as adminNewPost from '../src/routes/admin/(app)/blog/new/+page.server';
import * as adminEditPost from '../src/routes/admin/(app)/blog/[slug]/+page.server';

const testDb = getTestDb();

type HomeData = {
	featuredPosts: { slug: string; title: string; preview: string; date: string }[];
	featuredWorks: { title: string }[];
};
type PostData = { post: Post & { displayDate: string } };

const post = (slug: string, overrides: Partial<Parameters<typeof createPost>[0]> = {}) => ({
	slug,
	title: `Title ${slug}`,
	date: '2024-01-02',
	image: `/${slug}.png`,
	preview: `Preview ${slug}`,
	content: `<p>Body ${slug}</p>`,
	draft: false,
	...overrides
});
const emptyHome = {
	name: '',
	tagline: '',
	photoSrc: '',
	introParagraphs: [],
	featuredPosts: [],
	featuredWorks: []
};
const json = (value: unknown) => JSON.stringify(value);
const saveRows = (action: Parameters<typeof submit>[0], field: string, rows: unknown[]) =>
	submit(action, { fields: { [field]: json(rows) } });

beforeEach(() => {
	vi.stubEnv('ORIGIN', '');
	testDb.exec(`
		DELETE FROM links;
		DELETE FROM works;
		DELETE FROM press;
		DELETE FROM pinball_machines;
		DELETE FROM posts;
		DELETE FROM page_headlines;
	`);
	updateSection('home', emptyHome);
});

afterEach(() => {
	vi.unstubAllEnvs();
});

describe('main menu sections', () => {
	const sections = () =>
		(rootLayout.load as (event: { url: URL }) => { sections: Record<string, boolean> })({
			url: new URL('https://example.test/')
		}).sections;

	it('reports which sections have content, not counting draft posts', () => {
		expect(sections()).toEqual({
			blog: false,
			press: false,
			works: false,
			pinball: false,
			contact: false
		});

		updateSection('press', [{ outlet: 'Outlet', title: 'Title', summary: '', href: '', date: '' }]);
		createPost(post('hidden', { draft: true }));
		expect(sections()).toMatchObject({ press: true, works: false, blog: false });

		createPost(post('visible'));
		expect(sections().blog).toBe(true);
	});
});

describe('home page', () => {
	const work = (title: string, description = '') => ({
		id: '',
		title,
		description,
		image: '',
		link: '',
		platforms: []
	});

	it('shows featured items in the chosen order, skipping drafts and deleted items, without bodies', async () => {
		createPost(post('one'));
		createPost(post('two'));
		createPost(post('secret', { draft: true }));
		updateSection('works', [work('First'), work('Second')]);
		const [first, second] = readContent().works;
		updateSection('home', {
			...emptyHome,
			featuredPosts: ['two', 'secret', 'deleted', 'one'],
			featuredWorks: [second.id, '99999', first.id]
		});

		const { data } = await loadPage<HomeData>(homePage.load);

		expect(data.featuredPosts.map((p) => p.slug)).toEqual(['two', 'one']);
		expect(data.featuredPosts[0]).not.toHaveProperty('content');
		expect(data.featuredWorks.map((w) => w.title)).toEqual(['Second', 'First']);
	});

	it('shortens long card text only past its limit', async () => {
		createPost(post('exact', { title: 'a'.repeat(100), preview: 'b'.repeat(200) }));
		createPost(post('long', { title: 'a'.repeat(101), preview: `${'b'.repeat(199)} cc` }));
		updateSection('home', { ...emptyHome, featuredPosts: ['exact', 'long'] });

		const [exact, long] = (await loadPage<HomeData>(homePage.load)).data.featuredPosts;

		expect(exact.title).toBe('a'.repeat(100));
		expect(exact.preview).toBe('b'.repeat(200));
		expect(long.title).toBe(`${'a'.repeat(100)}…`);
		expect(long.preview).toBe(`${'b'.repeat(199)}…`);
	});
});

describe('public blog', () => {
	beforeEach(() => {
		createPost(post('published'));
		createPost(post('secret', { draft: true }));
	});

	it('lists published posts newest first, then most recently added, without their bodies', async () => {
		saveHeadlineForPage('blog', 'Writing', 'Notes');
		createPost(post('older', { date: '2023-12-31' }));
		createPost(post('newest', { date: '2024-03-01' }));
		createPost(post('same-day', { date: '2024-01-02' }));

		const { data } = await loadPage<{
			headline: string;
			subtitle: string;
			posts: { slug: string }[];
		}>(blogPage.load);

		expect(data).toMatchObject({ headline: 'Writing', subtitle: 'Notes' });
		expect(data.posts.map((p) => p.slug)).toEqual(['newest', 'same-day', 'published', 'older']);
		expect(data.posts[2]).toEqual({
			slug: 'published',
			title: 'Title published',
			date: 'January 2, 2024',
			image: '/published.png',
			preview: 'Preview published'
		});
	});

	it('serves published posts to everyone, drafts only to the admin, and 404s the rest', async () => {
		const load = (slug: string, isAdmin: boolean) =>
			loadPage<PostData>(postPage.load, { params: { slug }, locals: { isAdmin } });

		expect((await load('published', false)).data.post.title).toBe('Title published');
		expect(await load('secret', false)).toMatchObject({ kind: 'error', status: 404 });
		expect((await load('secret', true)).data.post.slug).toBe('secret');
		expect(await load('missing', true)).toMatchObject({ kind: 'error', status: 404 });
	});
});

describe('search engine files', () => {
	const request = { url: new URL('https://request.test/any') } as never;

	it('lists the home page, sections with content and published posts in the sitemap', async () => {
		vi.stubEnv('ORIGIN', 'https://configured.test');
		createPost(post('published'));
		createPost(post('undated', { date: 'soon' }));
		createPost(post('secret', { draft: true }));

		const response = await sitemap(request);
		const xml = await response.text();

		expect(response.headers.get('Content-Type')).toBe('application/xml; charset=utf-8');
		expect(xml).toContain('<url><loc>https://configured.test/</loc></url>');
		expect(xml).toContain('<url><loc>https://configured.test/blog</loc></url>');
		expect(xml).toContain('<url><loc>https://configured.test/privacy</loc></url>');
		expect(xml).toContain('<url><loc>https://configured.test/licenses</loc></url>');
		expect(xml).toContain(
			'<url><loc>https://configured.test/blog/published</loc><lastmod>2024-01-02</lastmod></url>'
		);
		expect(xml).toContain('<url><loc>https://configured.test/blog/undated</loc></url>');
		expect(xml).not.toContain('secret');
		expect(xml).not.toContain('/press');
	});

	it('keeps crawlers out of the admin area and points them at the sitemap', async () => {
		vi.stubEnv('ORIGIN', 'https://configured.test');

		const text = await (robots(request) as Response).text();

		expect(text).toContain('Disallow: /admin');
		expect(text).toContain('Sitemap: https://configured.test/sitemap.xml');
	});
});

describe('press page', () => {
	it('lists items newest first, with undated items last', async () => {
		const item = (title: string, date: string) => ({
			outlet: '',
			title,
			summary: '',
			href: '',
			date
		});
		updateSection('press', [
			item('Undated', ''),
			item('Older', '2023-12-31'),
			item('Newest', '2024-03-01')
		]);

		const { data } = await loadPage<{ items: { title: string; date: string }[] }>(pressPage.load);

		expect(data.items.map((i) => [i.title, i.date])).toEqual([
			['Newest', 'March 1, 2024'],
			['Older', 'December 31, 2023'],
			['Undated', '']
		]);
		expect(readContent().press[0].title).toBe('Undated');
	});
});

describe('RSS feed', () => {
	const feed = async (url = 'https://request.test/blog/rss.xml') => {
		const response = rss({ url: new URL(url) } as never) as Response;
		return { response, xml: await response.text() };
	};

	it('publishes non-draft posts as XML, linking from ORIGIN rather than the request host', async () => {
		vi.stubEnv('ORIGIN', 'https://configured.test/ignored');
		createPost(post('published'));
		createPost(post('secret', { draft: true }));

		const { response, xml } = await feed('https://attacker.test/blog/rss.xml');

		expect(response.headers.get('Content-Type')).toBe('application/xml; charset=utf-8');
		expect(xml).toContain('<link>https://configured.test/blog/published</link>');
		expect(xml).not.toContain('secret');
		expect(xml).not.toContain('attacker.test');
	});

	it('keeps CDATA terminators in titles and previews from breaking the feed', async () => {
		createPost(post('q', { title: 'a]]>b]]><evil/>', preview: 'x]]>y]]><evil/>' }));

		const { xml } = await feed();
		const doc = new JSDOM(xml, { contentType: 'text/xml' }).window.document;

		expect(doc.querySelector('parsererror')).toBeNull();
		expect(doc.querySelectorAll('evil')).toHaveLength(0);
		expect(doc.querySelector('item > title')?.textContent).toBe('a]] >b]] ><evil/>');
	});

	it('includes a pubDate only for parseable dates', async () => {
		createPost(post('dated', { date: '2024-01-02' }));
		createPost(post('undated', { date: 'someday' }));

		const { xml } = await feed();

		expect(xml.match(/<pubDate>/g)).toHaveLength(1);
		expect(xml).toContain('<pubDate>Tue, 02 Jan 2024 00:00:00 GMT</pubDate>');
		expect(xml).not.toContain('Invalid Date');
	});
});

describe('admin list editors', () => {
	const editors = [
		{ name: 'works', action: adminWorks.actions.save, field: 'items' },
		{ name: 'press', action: adminPress.actions.save, field: 'items' },
		{ name: 'contact', action: adminContact.actions.save, field: 'links' },
		{ name: 'pinball', action: adminPinball.actions.save, field: 'machines' }
	];

	it('rejects a malformed payload, leaving stored rows alone, but treats a missing one as empty', async () => {
		updateSection('press', [{ outlet: 'O', title: 'Kept', summary: '', href: '', date: '' }]);

		for (const { name, action, field } of editors) {
			const result = await submit(action, { fields: { [field]: 'not json' } });
			expect(result, name).toMatchObject({ kind: 'failure', status: 400 });
		}
		expect(readContent().press[0].title).toBe('Kept');

		for (const { name, action } of editors) {
			expect((await submit(action)).data, name).toEqual({ success: true });
		}
		expect(readContent().press).toEqual([]);
	});

	it('cleans works, dropping untitled rows and unsafe links', async () => {
		const { data } = await saveRows(adminWorks.actions.save, 'items', [
			{
				id: '',
				title: ' Game ',
				description: ' D ',
				image: ' /i.png ',
				link: 'javascript:alert(1)',
				platforms: [' PC ', '', 'Mac']
			},
			{ title: '   ' }
		]);
		expect(data.notice).toBe('Saved. Skipped 1 row without a title. Removed 1 unsafe link.');

		const items = readContent().works;
		expect(items).toHaveLength(1);
		expect(items[0]).toMatchObject({
			title: 'Game',
			description: 'D',
			image: '/i.png',
			link: '',
			platforms: ['PC', 'Mac']
		});

		const { id } = items[0];
		const saveAgain = await submit(adminWorks.actions.save, {
			fields: { items: json([{ id, title: 'Game' }]) }
		});
		expect(readContent().works[0].id).toBe(id);
		expect(saveAgain.data.notice).toBeUndefined();
	});

	it('cleans press items, dropping untitled rows and unsafe links', async () => {
		const { data } = await saveRows(adminPress.actions.save, 'items', [
			{ outlet: ' O ', title: ' T ', summary: ' S ', href: 'data:text/html,x', date: ' D ' },
			{ outlet: 'No title' }
		]);
		expect(data.notice).toBe('Saved. Skipped 1 row without a title. Removed 1 unsafe link.');

		expect(readContent().press).toEqual([
			{ outlet: 'O', title: 'T', summary: 'S', href: '', date: 'D' }
		]);
	});

	it('keeps only contact links with a label and a safe address', async () => {
		const { data } = await saveRows(adminContact.actions.save, 'links', [
			{ label: ' Mail ', href: ' mailto:me@ideabutt.com ', description: ' Hi ' },
			{ label: 'Unsafe', href: 'javascript:alert(1)' },
			{ label: '', href: 'https://ideabutt.com' }
		]);
		expect(data.notice).toBe('Saved. Skipped 2 rows without a label and a safe link.');

		expect(readContent().contact).toEqual([
			{ label: 'Mail', href: 'mailto:me@ideabutt.com', icon: 'link', description: 'Hi' }
		]);
	});

	it('cleans pinball machines and their mode scores', async () => {
		const { data } = await saveRows(adminPinball.actions.save, 'machines', [
			{
				name: ' Machine ',
				image: ' /m.png ',
				highScore: ' 100 ',
				modeScores: [{ mode: ' Multiball ', score: ' 5 ' }, { mode: ' ', score: '1' }, null]
			},
			{ name: 'No modes', modeScores: 'not a list' },
			{ name: '  ' }
		]);
		expect(data.notice).toBe('Saved. Skipped 1 row without a name.');

		expect(readContent().pinball).toEqual([
			{
				name: 'Machine',
				image: '/m.png',
				highScore: '100',
				modeScores: [{ mode: 'Multiball', score: '5' }]
			},
			{ name: 'No modes', image: '', highScore: '', modeScores: [] }
		]);
	});
});

describe('admin home editor', () => {
	it('requires a name and leaves the saved content alone', async () => {
		updateSection('home', { ...emptyHome, name: 'Saved' });

		expect(await submit(adminHome.actions.save, { fields: { name: '  ' } })).toMatchObject({
			kind: 'failure',
			status: 400
		});
		expect(readContent().home.name).toBe('Saved');
	});

	it('splits paragraphs on blank lines and saves the featured selections', async () => {
		await submit(adminHome.actions.save, {
			fields: {
				name: ' Ada ',
				tagline: ' Engineer ',
				photoSrc: ' /me.png ',
				introParagraphs: ' First\nstill first \n\n  \n\nSecond\n\n',
				featuredPosts: ['a', 'b'],
				featuredWorks: ['7']
			}
		});

		expect(readContent().home).toEqual({
			name: 'Ada',
			tagline: 'Engineer',
			photoSrc: '/me.png',
			introParagraphs: [expect.stringMatching(/^First\r?\nstill first$/), 'Second'],
			featuredPosts: ['a', 'b'],
			featuredWorks: ['7']
		});
	});
});

describe('page headline forms', () => {
	it('saves a trimmed headline and subtitle for its own page, with no subtitle on the home page', async () => {
		const result = await submit(adminWorks.actions.saveHeadline, {
			fields: { headline: ' Works ', subtitle: ' Made things ' }
		});
		await submit(adminHome.actions.saveHeadline, {
			fields: { headline: 'Hello', subtitle: 'Ignored' }
		});

		expect(result.data).toEqual({ headlineSuccess: true });
		expect(getHeadlineForPage('works')).toEqual({ headline: 'Works', subtitle: 'Made things' });
		expect(getHeadlineForPage('home')).toEqual({ headline: 'Hello', subtitle: '' });
		expect(getHeadlineForPage('press')).toEqual({ headline: '', subtitle: '' });
	});
});

describe('admin blog index', () => {
	it('lists published posts and drafts in order with only summary fields', async () => {
		createPost(post('published'));
		createPost(post('draft', { draft: true }));

		const { data } = await loadPage(adminBlog.load);
		expect(data.posts).toStrictEqual([
			{ slug: 'published', title: 'Title published', date: '2024-01-02', draft: false },
			{ slug: 'draft', title: 'Title draft', date: '2024-01-02', draft: true }
		]);
	});
});

describe('admin blog editor', () => {
	const slugs = () => readContent().blog.map((p) => p.slug);
	const create = (fields: Record<string, string>) =>
		submit(adminNewPost.actions.default, { fields });

	it('uses the database to reject a slug inserted after the content cache was read', () => {
		readContent();
		testDb
			.prepare(
				'INSERT INTO posts (slug, title, date, image, preview, content, draft, sort_order) VALUES (@slug, @title, @date, @image, @preview, @content, @draft, 0)'
			)
			.run({ ...post('taken', { title: 'Existing post' }), draft: 0 });

		expect(createPost(post('taken', { title: 'New post' }))).toBe(false);
		expect(readContent().blog).toMatchObject([{ slug: 'taken', title: 'Existing post' }]);
	});

	it('derives the slug from the slug field or the title', async () => {
		for (const [title, slug, expected] of [
			['Hello, World!', '', 'hello-world'],
			['Ignored title', ' My Custom/Slug ', 'my-custom-slug'],
			['iPhone & Mac', '', 'iphone-and-mac'],
			['New features', '', 'new-features']
		]) {
			expect(await create({ title, slug })).toMatchObject({
				kind: 'redirect',
				location: '/admin/blog'
			});
			expect(slugs().at(-1)).toBe(expected);
		}
	});

	it('stores sanitized content and the draft flag, defaulting missing fields', async () => {
		await create({ title: 'Post', content: '<p>Hi</p><script>alert(1)</script>', draft: 'on' });
		await create({ title: 'Plain' });

		const [first, second] = readContent().blog;
		expect(first).toMatchObject({ content: '<p>Hi</p>', draft: true });
		expect(second).toMatchObject({ date: '', image: '', preview: '', content: '', draft: false });
	});

	it('refuses unusable, taken and reserved slugs, keeping what was typed', async () => {
		createPost(post('taken'));

		const attempts: Record<string, string>[] = [
			{ title: '  ', slug: 'valid' },
			{ title: '!!!' },
			{ title: 'Valid', slug: '***' },
			{ title: 'Other', slug: 'TAKEN' },
			{ title: 'New!' },
			{ title: 'Other', slug: ' NEW ' }
		];

		for (const fields of attempts) {
			const result = await create({ ...fields, preview: 'typed preview' });

			expect(result, JSON.stringify(fields)).toMatchObject({ kind: 'failure', status: 400 });
			expect(result.data.preview).toBe('typed preview');
		}

		expect(slugs()).toEqual(['taken']);
		expect(readContent().blog[0].title).toBe('Title taken');
	});

	it('loads a post for editing, or 404s', async () => {
		createPost(post('one'));
		const load = (slug: string) => loadPage<PostData>(adminEditPost.load, { params: { slug } });

		expect((await load('one')).data.post.slug).toBe('one');
		expect(await load('missing')).toMatchObject({ kind: 'error', status: 404 });
	});

	it('updates a post, refusing a blank title or a missing post', async () => {
		createPost(post('one'));
		const update = (slug: string, fields: Record<string, string>) =>
			submit(adminEditPost.actions.update, { params: { slug }, fields });

		expect(await update('one', { title: ' ' })).toMatchObject({ kind: 'failure', status: 400 });
		expect(await update('gone', { title: 'Title' })).toMatchObject({ kind: 'error', status: 404 });
		expect(readContent().blog).toMatchObject([{ slug: 'one', title: 'Title one' }]);

		expect((await update('one', { title: ' New title ', draft: 'on' })).location).toBe(
			'/admin/blog'
		);
		expect(readContent().blog).toMatchObject([{ slug: 'one', title: 'New title', draft: true }]);
	});

	it('deletes from the edit page and from the list, which requires a slug', async () => {
		createPost(post('one'));
		createPost(post('two'));

		await outcome(() => adminEditPost.actions.delete({ params: { slug: 'one' } } as never));
		expect(slugs()).toEqual(['two']);

		expect((await submit(adminBlog.actions.delete)).status).toBe(400);
		expect(slugs()).toEqual(['two']);

		await submit(adminBlog.actions.delete, { fields: { slug: ' two ' } });
		expect(slugs()).toEqual([]);
	});
});
