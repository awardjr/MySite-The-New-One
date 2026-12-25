import { SvelteSet } from 'svelte/reactivity';

type FormValues = [name: string, value: string][];

const savedValues = new Map<HTMLFormElement, FormValues>();
const changedForms = new SvelteSet<HTMLFormElement>();

function sortedByName(values: FormValues): FormValues {
	return values.sort(([a], [b]) => a.localeCompare(b));
}

function valuesOf(data: FormData): FormValues {
	return sortedByName(
		[...data.entries()].filter((entry): entry is [string, string] => typeof entry[1] === 'string')
	);
}

function refresh(form: HTMLFormElement): void {
	if (savedValues.has(form) && formHasChanges(form)) changedForms.add(form);
	else changedForms.delete(form);
}

export function trackChanges(form: HTMLFormElement) {
	const update = () => refresh(form);
	const observer = new MutationObserver(update);
	savedValues.set(form, valuesOf(new FormData(form)));
	form.addEventListener('input', update);
	form.addEventListener('change', update);
	observer.observe(form, { attributeFilter: ['value'], childList: true, subtree: true });
	return {
		destroy() {
			observer.disconnect();
			form.removeEventListener('input', update);
			form.removeEventListener('change', update);
			savedValues.delete(form);
			changedForms.delete(form);
		}
	};
}

export function markSaved(form: HTMLFormElement, submitted: FormData): void {
	if (!savedValues.has(form)) return;
	savedValues.set(form, valuesOf(submitted));
	refresh(form);
}

export function acceptCurrentValue(form: HTMLFormElement, field: string): void {
	const saved = savedValues.get(form);
	if (!saved) return;
	const others = saved.filter(([name]) => name !== field);
	const current = valuesOf(new FormData(form)).filter(([name]) => name === field);
	savedValues.set(form, sortedByName([...others, ...current]));
	refresh(form);
}

export function formHasChanges(form: HTMLFormElement): boolean {
	const current = JSON.stringify(valuesOf(new FormData(form)));
	return current !== JSON.stringify(savedValues.get(form));
}

export function isMarkedChanged(form: HTMLFormElement): boolean {
	return changedForms.has(form);
}

export function hasUnsavedChanges(): boolean {
	return [...savedValues.keys()].some(formHasChanges);
}
