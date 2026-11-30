<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		id,
		label,
		hint,
		children
	}: { id?: string; label?: string | null; hint?: string; children: Snippet } = $props();
</script>

<div class="space-y-1">
	{#if label}
		<label for={id} class="text-base font-medium text-field-label">{label}</label>
	{/if}
	{@render children()}
	{#if hint}
		<p id={id && `${id}-hint`} class="text-base text-form-hint">{hint}</p>
	{/if}
</div>
