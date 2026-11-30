// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, expect, it } from 'vitest';
import FeaturedPicker from '#lib/components/admin/FeaturedPicker.svelte';

let mounted: Record<string, unknown> | undefined;

afterEach(async () => {
	if (mounted) await unmount(mounted);
	mounted = undefined;
	document.body.innerHTML = '';
});

function openPicker(): HTMLButtonElement {
	mounted = mount(FeaturedPicker, {
		target: document.body,
		props: {
			label: 'Featured works',
			name: 'featuredWorks',
			options: [
				{ id: '1', title: 'First' },
				{ id: '2', title: 'Second' }
			],
			selected: ['1']
		}
	});
	flushSync();
	const trigger = document.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
	trigger.click();
	flushSync();
	return trigger;
}

function optionNamed(title: string): HTMLInputElement | undefined {
	return [...document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].find((input) =>
		input.labels?.[0]?.textContent.includes(title)
	);
}

function submittedIds(): string[] {
	return [...document.querySelectorAll<HTMLInputElement>('input[type="hidden"]')].map(
		(input) => input.value
	);
}

it('selects an option through its labelled checkbox', () => {
	openPicker();
	expect(optionNamed('First')?.checked).toBe(true);
	optionNamed('Second')?.click();
	flushSync();
	expect(submittedIds()).toEqual(['1', '2']);
});

it('names the picker button after its field', () => {
	const trigger = openPicker();
	const name = (trigger.getAttribute('aria-labelledby') ?? '')
		.split(' ')
		.map((id) => document.getElementById(id)?.textContent)
		.join(' ');
	expect(name).toBe('Featured works 1 selected');
});

it('returns focus to the button when Escape closes the list', () => {
	const trigger = openPicker();
	optionNamed('First')?.focus();
	window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
	flushSync();
	expect(trigger.getAttribute('aria-expanded')).toBe('false');
	expect(document.activeElement).toBe(trigger);
});

it('closes when focus moves outside', () => {
	const outside = document.createElement('button');
	document.body.append(outside);
	const trigger = openPicker();
	optionNamed('First')?.focus();
	outside.focus();
	flushSync();
	expect(trigger.getAttribute('aria-expanded')).toBe('false');
});
