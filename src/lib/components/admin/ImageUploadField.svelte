<script lang="ts">
	import { tick } from 'svelte';
	import FormRow from './FormRow.svelte';
	import { UPLOAD_IMAGE_TYPES } from '#lib/imageTypes.js';
	import { uploadImage } from '#lib/uploadImage.js';

	let {
		value = $bindable(''),
		label = 'Image',
		placeholder = '/uploads/my-image.jpg (uploaded) or a full URL',
		id,
		name
	}: {
		value: string;
		label?: string | null;
		placeholder?: string;
		id?: string;
		name?: string;
	} = $props();

	let uploading = $state(false);
	let error = $state('');
	let urlInput: HTMLInputElement | undefined = $state();
	let fileInput: HTMLInputElement | undefined = $state();

	async function handleFileChange(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;

		uploading = true;
		error = '';
		try {
			value = await uploadImage(file);
			await tick();
			urlInput?.dispatchEvent(new Event('change', { bubbles: true }));
		} catch (err) {
			error = err instanceof Error ? err.message : 'Upload failed.';
		} finally {
			uploading = false;
			if (fileInput) fileInput.value = '';
		}
	}
</script>

<FormRow {id} {label}>
	<input
		bind:this={urlInput}
		{id}
		{name}
		bind:value
		{placeholder}
		aria-label={label ? undefined : 'Image URL or path'}
		class="input text-base"
	/>

	<div class="flex flex-wrap items-center gap-3">
		<input
			bind:this={fileInput}
			type="file"
			aria-label={label ? `Upload ${label.toLowerCase()}` : 'Upload image'}
			accept={Object.keys(UPLOAD_IMAGE_TYPES).join(',')}
			onchange={handleFileChange}
			class="max-w-full text-base text-form-muted file:mr-3 file:rounded-lg file:border-0 file:bg-file-button file:px-3 file:py-1.5 file:text-base file:font-medium file:text-file-button-text hover:file:bg-file-button-hover"
		/>
		{#if uploading}
			<span role="status" class="text-base text-form-hint">Uploading…</span>
		{/if}
	</div>

	{#if error}
		<p role="alert" class="text-base text-error">{error}</p>
	{/if}

	{#if value}
		<img
			src={value}
			alt="Preview"
			class="mt-1 h-20 w-20 rounded-lg border border-form-border object-cover"
		/>
	{/if}
</FormRow>
