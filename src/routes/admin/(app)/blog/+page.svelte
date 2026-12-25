<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import { enhance } from '$app/forms';
	import AdminHeading from '#lib/components/admin/AdminHeading.svelte';
	import FormStatus from '#lib/components/admin/FormStatus.svelte';
	import SubmitButton from '#lib/components/admin/SubmitButton.svelte';
	import HeadlineFields from '#lib/components/admin/HeadlineFields.svelte';
	import SaveBar from '#lib/components/admin/SaveBar.svelte';
	import { pendingForm } from '#lib/pendingForm.svelte.js';
	import { trackChanges } from '#lib/unsavedChanges.js';
	import type { PageProps } from './$types';
	import { resolve } from '$app/paths';

	let { data, form }: PageProps = $props();

	const saveForm = pendingForm({ reset: false });
	const deletingSlugs = new SvelteSet<string>();
</script>

<AdminHeading title="Blog Posts">
	Edit the page headline, subtitle, and posts shown on the public blog.
</AdminHeading>

<form
	method="POST"
	action="?/saveHeadline"
	class="mt-4"
	use:enhance={saveForm.submit}
	use:trackChanges
>
	<HeadlineFields headline={data.headline} subtitle={data.subtitle} headlinePlaceholder="Blog" />
	<SaveBar pending={saveForm.pending} saved={form?.headlineSuccess} />
</form>

<div class="mt-6 flex items-center justify-between">
	<div>
		<h2 class="text-lg font-semibold text-heading">Posts</h2>
		<p class="text-base text-muted">Create, edit, or remove posts.</p>
	</div>
	<a href={resolve('admin/blog/new')} class="btn-primary shrink-0"> New Post </a>
</div>

<FormStatus error={form?.error} class="mt-4" />

<div class="mt-6 space-y-3">
	{#each data.posts as post (post.slug)}
		<div
			class="flex flex-col gap-2 rounded-lg border border-form-border p-4 sm:flex-row sm:items-center sm:justify-between"
		>
			<div class="min-w-0">
				<p class="flex items-center gap-2 truncate font-semibold text-heading">
					{post.title}
					{#if post.draft}
						<span
							class="shrink-0 rounded-full bg-secondary-hover px-2 py-0.5 text-base font-medium text-form-hint"
						>
							Draft
						</span>
					{/if}
				</p>
				<p class="text-base text-subtle">{post.date} · /{post.slug}</p>
			</div>
			<div class="flex shrink-0 items-center gap-2">
				<a
					href={resolve('/blog/[slug]', { slug: post.slug })}
					target="_blank"
					rel="noopener noreferrer"
					class="btn-secondary px-3 py-1.5"
				>
					Preview<span class="sr-only"> {post.title} (opens in a new tab)</span>
				</a>
				<a
					href={resolve('/admin/(app)/blog/[slug]', { slug: post.slug })}
					class="btn-secondary px-3 py-1.5"
				>
					Edit<span class="sr-only"> {post.title}</span>
				</a>
				<form
					method="POST"
					action="?/delete"
					use:enhance={({ cancel }) => {
						if (!confirm(`Delete "${post.title}"? This cannot be undone.`)) {
							cancel();
							return;
						}
						const { slug } = post;
						deletingSlugs.add(slug);
						return async ({ update }) => {
							await update();
							deletingSlugs.delete(slug);
						};
					}}
				>
					<input type="hidden" name="slug" value={post.slug} />
					<SubmitButton
						pending={deletingSlugs.has(post.slug)}
						label="Delete"
						pendingLabel="Deleting…"
						class="btn-remove"
					/>
				</form>
			</div>
		</div>
	{:else}
		<p class="text-base text-subtle">No posts yet. Create your first one!</p>
	{/each}
</div>
