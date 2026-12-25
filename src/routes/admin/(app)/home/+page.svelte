<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { pendingForm } from '#lib/pendingForm.svelte.js';
	import { trackChanges } from '#lib/unsavedChanges.js';
	import AdminHeading from '#lib/components/admin/AdminHeading.svelte';
	import FormRow from '#lib/components/admin/FormRow.svelte';
	import SaveBar from '#lib/components/admin/SaveBar.svelte';
	import ImageUploadField from '#lib/components/admin/ImageUploadField.svelte';
	import FeaturedPicker from '#lib/components/admin/FeaturedPicker.svelte';
	import HeadlineFields from '#lib/components/admin/HeadlineFields.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let name = $state(untrack(() => data.home.name));
	let tagline = $state(untrack(() => data.home.tagline));
	let photoSrc = $state(untrack(() => data.home.photoSrc));
	let introParagraphs = $state(untrack(() => data.home.introParagraphs.join('\n\n')));

	let featuredPosts = $state(untrack(() => [...data.home.featuredPosts]));
	let featuredWorks = $state(untrack(() => [...data.home.featuredWorks]));

	const saveForm = pendingForm({ reset: false });
</script>

<AdminHeading title="Home Page">
	Edit the headline, photo, name, tagline, and intro text shown on the homepage.
</AdminHeading>

<form
	method="POST"
	action="?/save"
	class="mt-4 space-y-5"
	use:enhance={saveForm.submit}
	use:trackChanges
>
	<HeadlineFields
		headline={data.headline}
		headlineLabel="Homepage Greeting"
		headlinePlaceholder="Hi, I'm"
		hint="Shown before your name on the homepage."
	/>

	<FormRow
		id="name"
		label="Name"
		hint="This name is used any place we require name outside of custom content (for now)"
	>
		<input
			id="name"
			name="name"
			bind:value={name}
			required
			aria-describedby="name-hint"
			class="input"
		/>
	</FormRow>

	<FormRow id="tagline" label="Tagline">
		<input id="tagline" name="tagline" bind:value={tagline} class="input" />
	</FormRow>

	<FormRow hint="Leave empty to show no photo.">
		<ImageUploadField
			id="photoSrc"
			name="photoSrc"
			label="Photo"
			placeholder="/profile.jpg (put the file in static/, or upload below) or a full URL"
			bind:value={photoSrc}
		/>
	</FormRow>

	<FormRow id="introParagraphs" label="Intro text (separate paragraphs with a blank line)">
		<textarea
			id="introParagraphs"
			name="introParagraphs"
			bind:value={introParagraphs}
			rows="8"
			class="input font-mono text-base"></textarea>
	</FormRow>

	<FeaturedPicker
		label="Featured posts"
		name="featuredPosts"
		options={data.posts.map((p) => ({
			id: p.slug,
			title: p.title,
			image: p.image,
			note: p.draft ? ' (draft)' : ''
		}))}
		bind:selected={featuredPosts}
		emptyText="No posts yet."
	/>

	<FeaturedPicker
		label="Featured works"
		name="featuredWorks"
		options={data.works.map((w) => ({ id: w.id, title: w.title, image: w.image }))}
		bind:selected={featuredWorks}
		emptyText="No works yet."
	/>

	<SaveBar pending={saveForm.pending} error={form?.error} saved={form?.success} />
</form>
