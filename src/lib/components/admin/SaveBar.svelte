<script lang="ts">
	import type { Snippet } from 'svelte';
	import { isMarkedChanged } from '#lib/unsavedChanges.js';
	import FormStatus from './FormStatus.svelte';
	import SubmitButton from './SubmitButton.svelte';

	let {
		pending,
		error,
		saved,
		label,
		pendingLabel,
		children
	}: {
		pending: boolean;
		error?: string;
		saved?: boolean | string;
		label?: string;
		pendingLabel?: string;
		children?: Snippet;
	} = $props();

	let bar: HTMLDivElement | undefined = $state();
	let height = $state(0);
	let form = $derived(bar?.closest('form'));
	let changed = $derived(!!form && isMarkedChanged(form));

	$effect(() => {
		if (height) document.documentElement.style.setProperty('--save-bar-height', `${height}px`);
	});
</script>

<div
	bind:this={bar}
	bind:offsetHeight={height}
	data-save-bar
	class="fixed inset-x-0 bottom-0 z-40 border-t border-chrome-border bg-header lg:offset-scrollbar"
>
	<div
		class="mx-auto flex max-w-5xl items-center justify-between gap-3 px-safe-4 pt-3 pb-safe-3 sm:px-safe-6"
	>
		<div class="min-w-0 flex-1">
			{#if changed && !pending && !error}
				<p role="status" class="flex items-center gap-2 font-medium text-heading">
					<span aria-hidden="true" class="size-2.5 shrink-0 rounded-full bg-primary"></span>
					Unsaved changes
				</p>
			{:else}
				<FormStatus {error} saved={!pending && saved} />
			{/if}
		</div>
		<div class="flex shrink-0 items-center gap-2 sm:gap-3">
			{@render children?.()}
			<SubmitButton {pending} {label} {pendingLabel} />
		</div>
	</div>
</div>
