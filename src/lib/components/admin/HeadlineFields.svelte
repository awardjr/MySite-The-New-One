<script lang="ts">
	import { untrack } from 'svelte';
	import FormRow from '#lib/components/admin/FormRow.svelte';

	let {
		headline: savedHeadline,
		subtitle: savedSubtitle,
		headlineLabel = 'Page headline',
		headlinePlaceholder = '',
		hint
	}: {
		headline: string;
		subtitle?: string;
		headlineLabel?: string;
		headlinePlaceholder?: string;
		hint?: string;
	} = $props();

	const hasSubtitle = untrack(() => savedSubtitle !== undefined);
	let headline = $state(untrack(() => savedHeadline));
	let subtitle = $state(untrack(() => savedSubtitle ?? ''));
</script>

<div class="space-y-3 rounded-xl border border-form-border p-4">
	<FormRow id="headline" label={headlineLabel} {hint}>
		<input
			id="headline"
			name="headline"
			bind:value={headline}
			placeholder={headlinePlaceholder}
			aria-describedby={hint ? 'headline-hint' : undefined}
			class="input"
		/>
	</FormRow>

	{#if hasSubtitle}
		<FormRow id="subtitle" label="Page subtitle">
			<input
				id="subtitle"
				name="subtitle"
				bind:value={subtitle}
				placeholder="Short description"
				class="input"
			/>
		</FormRow>
	{/if}
</div>
