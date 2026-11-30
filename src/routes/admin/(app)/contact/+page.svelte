<script lang="ts">
	import type { Snippet } from 'svelte';
	import AdminHeading from '#lib/components/admin/AdminHeading.svelte';
	import ListEditor from '#lib/components/admin/ListEditor.svelte';
	import { iconOptions } from '#lib/icons.js';
	import type { ContactLink } from '#lib/server/content.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<AdminHeading title="Contact Links">
	Edit the headline, subtitle, and links shown on the contact page.
</AdminHeading>

<ListEditor
	field="links"
	items={data.links}
	headline={data.headline}
	subtitle={data.subtitle}
	headlinePlaceholder="Contact"
	{form}
	addLabel="+ Add Link"
	newItem={(): ContactLink => ({ label: '', href: 'https://', icon: 'link', description: '' })}
	itemName={(link: ContactLink) => link.label || 'this link'}
>
	{#snippet row(link: ContactLink, controls: Snippet)}
		<div
			class="grid grid-cols-1 gap-2 rounded-lg border border-form-border p-3 sm:grid-cols-[1fr_2fr_auto_auto] sm:items-center"
		>
			<input
				bind:value={link.label}
				aria-label="Label"
				placeholder="Label (e.g. LinkedIn)"
				class="input-compact"
			/>
			<input
				bind:value={link.href}
				aria-label="URL"
				placeholder="URL (e.g. https://... or mailto:you@example.com)"
				class="input-compact"
			/>
			<select bind:value={link.icon} aria-label="Icon" class="input-compact">
				{#each iconOptions as iconKey (iconKey)}
					<option value={iconKey}>{iconKey}</option>
				{/each}
			</select>
			{@render controls()}
			<textarea
				bind:value={link.description}
				aria-label="Description"
				placeholder="Description"
				rows="2"
				class="input-compact col-span-full"></textarea>
		</div>
	{/snippet}
</ListEditor>
