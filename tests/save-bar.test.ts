// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, expect, it, vi } from 'vitest';
import Home from '../src/routes/admin/(app)/home/+page.svelte';
import Works from '../src/routes/admin/(app)/works/+page.svelte';
import { markSaved } from '#lib/unsavedChanges.js';
import { uploadImage } from '#lib/uploadImage.js';

vi.mock('$app/forms', () => ({ enhance: () => {} }));
vi.mock('#lib/uploadImage.js', () => ({ uploadImage: vi.fn() }));

const layout = {
	origin: 'https://example.com',
	siteName: '',
	shareImage: '',
	sections: { blog: true, press: true, works: true, pinball: true, contact: true }
};
const work = { id: '1', title: 'A', description: '', image: '', link: '', platforms: [] };

let mounted: Record<string, unknown> | undefined;

afterEach(async () => {
	if (mounted) await unmount(mounted);
	mounted = undefined;
	document.body.innerHTML = '';
});

function openWorks(form: { success: boolean; notice: string | undefined } | null = null) {
	mounted = mount(Works, {
		target: document.body,
		props: {
			data: { ...layout, headline: 'Works', subtitle: '', items: [work] },
			params: {},
			form
		}
	});
	flushSync();
}

function openHome() {
	mounted = mount(Home, {
		target: document.body,
		props: {
			data: {
				...layout,
				headline: 'Hi',
				home: {
					name: 'Me',
					tagline: '',
					photoSrc: '',
					introParagraphs: [],
					featuredPosts: [],
					featuredWorks: []
				},
				posts: [],
				works: [{ id: '1', title: 'A', image: '' }]
			},
			params: {},
			form: null
		}
	});
	flushSync();
}

const bar = () => document.querySelector('[data-save-bar]')!;
const shows = (text: string) => vi.waitFor(() => expect(bar().textContent).toContain(text));
const hides = (text: string) => vi.waitFor(() => expect(bar().textContent).not.toContain(text));

function type(selector: string, value: string) {
	const input = document.querySelector<HTMLInputElement>(selector)!;
	input.value = value;
	input.dispatchEvent(new Event('input', { bubbles: true }));
}

it('has one save button that submits the headline with the rest of the page', () => {
	openWorks();
	const buttons = document.querySelectorAll('button[type="submit"]');
	expect(buttons).toHaveLength(1);
	const submitted = new FormData(buttons[0].closest('form')!);
	expect([...submitted.keys()].sort()).toEqual(['headline', 'items', 'subtitle']);
});

it('notes unsaved edits until they are undone', async () => {
	openWorks();
	expect(bar().textContent).not.toContain('Unsaved changes');
	type('#headline', 'New');
	await shows('Unsaved changes');
	type('#headline', 'Works');
	await hides('Unsaved changes');
	type('[placeholder="Title"]', 'B');
	await shows('Unsaved changes');
	type('[placeholder="Title"]', 'A');
	await hides('Unsaved changes');
});

it('notes an added row, then clears once the form is saved', async () => {
	openWorks();
	document.querySelector<HTMLButtonElement>('.btn-add')!.click();
	await shows('Unsaved changes');
	const form = bar().closest('form')!;
	markSaved(form, new FormData(form));
	await hides('Unsaved changes');
});

it('replaces the saved message when something changes', async () => {
	openWorks({ success: true, notice: 'Saved. Skipped 1 row without a title.' });
	await shows('Skipped 1 row');
	type('#headline', 'New');
	await shows('Unsaved changes');
});

it('notes an uploaded photo and a changed featured item', async () => {
	vi.mocked(uploadImage).mockResolvedValue('/uploads/a.png');
	openHome();
	const file = document.querySelector<HTMLInputElement>('[type="file"]')!;
	Object.defineProperty(file, 'files', { value: [new File(['x'], 'a.png')] });
	file.dispatchEvent(new Event('change', { bubbles: true }));
	await shows('Unsaved changes');
	type('#photoSrc', '');
	await hides('Unsaved changes');

	document.querySelector<HTMLButtonElement>('[aria-controls="featuredWorks-options"]')!.click();
	flushSync();
	document.querySelector<HTMLInputElement>('#featuredWorks-options input')!.click();
	await shows('Unsaved changes');
});
