import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#lib/server/db.js', async () => {
	const { migratedTestDb } = await import('./test-db');
	return { db: await migratedTestDb() };
});

import { getTestDb } from './test-db';
import {
	createPost,
	deletePost,
	getHeadlineForPage,
	readContent,
	saveHeadlineForPage,
	updatePost,
	updateSection
} from '#lib/server/content.js';

const testDb = getTestDb();

const emptyHome = {
	name: '',
	tagline: '',
	photoSrc: '',
	introParagraphs: [],
	featuredPosts: [],
	featuredWorks: []
};
const press = (title: string) => ({ outlet: 'O', title, summary: 's', href: '/h', date: '' });
const work = (title: string, id = '') => ({
	id,
	title,
	description: '',
	image: '',
	link: '',
	platforms: []
});
const fields = (title: string) => ({
	title,
	date: '2026-01-01',
	image: '',
	preview: '',
	content: `<p>${title}</p>`,
	draft: false
});
const post = (slug: string) => ({ slug, ...fields(slug) });
const slugs = () => readContent().blog.map((p) => p.slug);
const postId = (slug: string) =>
	(testDb.prepare('SELECT id FROM posts WHERE slug = ?').get(slug) as { id: number }).id;

beforeEach(() => {
	testDb.exec(`
		DELETE FROM home;
		DELETE FROM links WHERE id IS NOT NULL;
		DELETE FROM works WHERE id IS NOT NULL;
		DELETE FROM press WHERE id IS NOT NULL;
		DELETE FROM pinball_machines WHERE id IS NOT NULL;
		DELETE FROM posts WHERE slug IS NOT NULL;
		DELETE FROM page_headlines WHERE page IS NOT NULL;
	`);
	updateSection('contact', []);
});

describe('readContent', () => {
	it('returns defaults for every section when the database is empty', () => {
		expect(readContent()).toEqual({
			home: emptyHome,
			contact: [],
			works: [],
			press: [],
			pinball: [],
			blog: [],
			pageHeadlines: []
		});
	});

	it('falls back to empty lists when stored JSON is corrupt', () => {
		updateSection('home', { ...emptyHome, introParagraphs: ['Hello'] });
		updateSection('works', [work('W')]);
		updateSection('pinball', [{ name: 'M', image: '', highScore: '', modeScores: [] }]);
		testDb.exec(`
			UPDATE home SET intro_paragraphs = 'corrupt', featured_posts = '{}';
			UPDATE works SET platforms = 'corrupt';
			UPDATE pinball_machines SET mode_scores = '"text"';
		`);
		saveHeadlineForPage('any', '', '');

		const content = readContent();
		expect(content.home.introParagraphs).toEqual([]);
		expect(content.home.featuredPosts).toEqual([]);
		expect(content.works[0].platforms).toEqual([]);
		expect(content.pinball[0].modeScores).toEqual([]);
	});
});

describe('content cache', () => {
	const insertBehindTheCache = () =>
		testDb.prepare("INSERT INTO press (title, summary, href) VALUES ('Direct', '', '')").run();

	it('serves cached content until the next write of any kind', () => {
		createPost(post('existing'));
		const writes: [string, () => unknown][] = [
			['updateSection', () => updateSection('contact', [])],
			['saveHeadlineForPage', () => saveHeadlineForPage('blog', 'Blog', '')],
			['createPost', () => createPost(post('new'))],
			['updatePost', () => updatePost('existing', fields('Changed'))],
			['deletePost', () => deletePost('existing')]
		];

		for (const [index, [name, write]] of writes.entries()) {
			readContent();
			insertBehindTheCache();
			expect(readContent().press, name).toHaveLength(index);
			write();
			expect(readContent().press, name).toHaveLength(index + 1);
		}
	});
});

describe('updateSection', () => {
	it('round-trips every field of every section', () => {
		const home = {
			name: 'Ada',
			tagline: 'Engineer',
			photoSrc: '/photo.jpg',
			introParagraphs: ['Hello', 'World'],
			featuredPosts: ['a'],
			featuredWorks: ['1', '2']
		};
		const links = [{ label: 'Mail', href: 'mailto:a@b.c', icon: 'at', description: 'Write' }];
		const items = [{ outlet: 'V', title: 'T', summary: 'S', href: '/a', date: '2024-01-01' }];
		const machines = [
			{
				name: 'Machine',
				image: '/m.jpg',
				highScore: '1,000,000',
				modeScores: [{ mode: 'Castle', score: '500' }]
			}
		];
		const posts = [
			{ ...post('draft-post'), image: '/i.png', preview: 'p', draft: true },
			{ ...post('live-post'), draft: false }
		];
		const workItem = {
			title: 'W',
			description: 'D',
			image: '/w.png',
			link: '/x',
			platforms: ['PC', 'Mac']
		};

		updateSection('home', home);
		updateSection('contact', links);
		updateSection('press', items);
		updateSection('pinball', machines);
		for (const blogPost of posts) createPost(blogPost);
		updateSection('works', [{ id: '', ...workItem }]);

		const content = readContent();
		expect(content.home).toEqual(home);
		expect(content.contact).toEqual(links);
		expect(content.press).toEqual(items);
		expect(content.pinball).toEqual(machines);
		expect(content.blog).toEqual(posts);
		expect(content.works[0]).toMatchObject(workItem);
	});

	it('only changes the target section', () => {
		updateSection('press', [press('Kept')]);
		createPost(post('kept'));
		saveHeadlineForPage('blog', 'Kept', '');

		updateSection('home', { ...emptyHome, name: 'Ada' });

		const content = readContent();
		expect(content.home.name).toBe('Ada');
		expect(content.press.map((item) => item.title)).toEqual(['Kept']);
		expect(slugs()).toEqual(['kept']);
		expect(getHeadlineForPage('blog').headline).toBe('Kept');
	});

	it('replaces a section with the submitted rows in order, or empties it', () => {
		updateSection('press', [press('Old'), press('Older')]);
		updateSection('press', [press('B'), press('A')]);
		expect(readContent().press.map((item) => item.title)).toEqual(['B', 'A']);

		updateSection('press', []);
		expect(readContent().press).toEqual([]);
	});

	it('keeps the previous rows when saving fails partway through', () => {
		updateSection('press', [press('Kept')]);
		const invalid = { ...press('Bad'), title: null } as unknown as ReturnType<typeof press>;

		expect(() => updateSection('press', [press('New'), invalid])).toThrow();

		saveHeadlineForPage('any', '', '');
		expect(readContent().press.map((item) => item.title)).toEqual(['Kept']);
	});

	it('keeps work ids stable and gives new, duplicate or invalid rows fresh ids', () => {
		updateSection('works', [work('A'), work('B')]);
		const [a, b] = readContent().works;
		const invalid = ['abc', '0', '-3', '1.5', 'Infinity'];

		updateSection('works', [
			work('New'),
			work('B renamed', b.id),
			work('A', a.id),
			work('Dup', a.id),
			...invalid.map((id) => work('Invalid', id))
		]);

		const items = readContent().works;
		expect(items.slice(0, 4).map((item) => item.title)).toEqual(['New', 'B renamed', 'A', 'Dup']);
		expect(items[1].id).toBe(b.id);
		expect(items[2].id).toBe(a.id);
		expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
		for (const { id } of items) {
			expect(Number.isInteger(Number(id)) && Number(id) > 0, id).toBe(true);
		}
	});
});

describe('page headlines', () => {
	it('saves one page without touching the others', () => {
		saveHeadlineForPage('works', 'My Works', 'Things I made');
		saveHeadlineForPage('press', 'Press', 'In the news');
		saveHeadlineForPage('works', 'Works', '');

		expect(getHeadlineForPage('works')).toEqual({ headline: 'Works', subtitle: '' });
		expect(getHeadlineForPage('press')).toEqual({ headline: 'Press', subtitle: 'In the news' });
		expect(testDb.prepare('SELECT COUNT(*) AS n FROM page_headlines').get()).toEqual({ n: 2 });
	});
});

describe('blog posts', () => {
	it('updates one post in place, keeping its id, position and the other posts', () => {
		createPost(post('first'));
		createPost(post('second'));
		const idBefore = postId('first');

		expect(updatePost('first', { ...fields('Renamed'), draft: true })).toBe(true);

		const [first, second] = readContent().blog;
		expect(first).toMatchObject({ slug: 'first', title: 'Renamed', draft: true });
		expect(second).toMatchObject({ slug: 'second', title: 'second', draft: false });
		expect(postId('first')).toBe(idBefore);
	});
});
