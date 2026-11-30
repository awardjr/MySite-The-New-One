// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte';
import { expect, it, vi } from 'vitest';
import Works from '../src/routes/admin/(app)/works/+page.svelte';
import { uploadImage } from '#lib/uploadImage.js';

vi.mock('$app/forms', () => ({ enhance: () => {} }));
vi.mock('#lib/uploadImage.js', () => ({ uploadImage: vi.fn() }));

it('applies a pending upload to the original work after unsaved rows move', async () => {
	const pending = Promise.withResolvers<string>();
	vi.mocked(uploadImage).mockReturnValue(pending.promise);
	const target = document.body;
	const page = mount(Works, {
		target,
		props: {
			data: {
				origin: 'https://example.com',
				siteName: '',
				shareImage: '',
				sections: { blog: true, press: true, works: true, pinball: true, contact: true },
				headline: '',
				subtitle: '',
				items: []
			},
			params: {},
			form: null
		}
	});
	try {
		const add = target.querySelector<HTMLButtonElement>('.btn-add')!;
		for (const title of ['A', 'B']) {
			add.click();
			flushSync();
			const input = [...target.querySelectorAll<HTMLInputElement>('[placeholder="Title"]')].at(-1)!;
			input.value = title;
			input.dispatchEvent(new Event('input', { bubbles: true }));
		}
		const file = new File(['image'], 'work.png', { type: 'image/png' });
		const input = target.querySelector<HTMLInputElement>('[type="file"]')!;
		Object.defineProperty(input, 'files', { value: [file] });
		input.dispatchEvent(new Event('change', { bubbles: true }));
		expect(uploadImage).toHaveBeenCalledWith(file);
		target.querySelector<HTMLButtonElement>('[data-move="down"]')!.click();
		flushSync();
		pending.resolve('/uploads/a.png');
		await vi.waitFor(() => expect(target.textContent).not.toContain('Uploading…'));
		const payload = target.querySelector<HTMLInputElement>('[name="items"]')!.value;
		expect(JSON.parse(payload)).toEqual([
			expect.objectContaining({ title: 'B', image: '' }),
			expect.objectContaining({ title: 'A', image: '/uploads/a.png' })
		]);
	} finally {
		await unmount(page);
	}
});

it('keeps focus in the list after removing a row', async () => {
	vi.spyOn(window, 'confirm').mockReturnValue(true);
	const target = document.body;
	const page = mount(Works, {
		target,
		props: {
			data: {
				origin: 'https://example.com',
				siteName: '',
				shareImage: '',
				sections: { blog: true, press: true, works: true, pinball: true, contact: true },
				headline: '',
				subtitle: '',
				items: ['A', 'B'].map((title) => ({
					id: title,
					title,
					description: '',
					image: '',
					link: '',
					platforms: []
				}))
			},
			params: {},
			form: null
		}
	});
	flushSync();
	const removeButtons = () => [...target.querySelectorAll<HTMLButtonElement>('[data-remove]')];
	try {
		expect(removeButtons().map((button) => button.getAttribute('aria-label'))).toEqual([
			'Remove "A"',
			'Remove "B"'
		]);
		removeButtons()[0].focus();
		removeButtons()[0].click();
		await vi.waitFor(() =>
			expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove "B"')
		);
		removeButtons()[0].click();
		await vi.waitFor(() => expect(document.activeElement).toBe(target.querySelector('.btn-add')));
	} finally {
		await unmount(page);
		vi.restoreAllMocks();
	}
});
