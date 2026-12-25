<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { pendingForm } from '#lib/pendingForm.svelte.js';
	import Field from '#lib/components/admin/Field.svelte';
	import FormStatus from '#lib/components/admin/FormStatus.svelte';
	import SubmitButton from '#lib/components/admin/SubmitButton.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();

	const linkForm = pendingForm();
</script>

<svelte:head>
	<title>Reset Password - Admin</title>
</svelte:head>

<section class="mx-auto flex max-w-md flex-col justify-center py-16">
	<h1 class="text-2xl font-bold tracking-tight text-heading">Reset Password</h1>
	<p class="mt-1 text-base text-muted">Create a link for setting a new admin password.</p>

	<div class="mt-6 rounded-xl border border-form-border bg-page p-6 shadow-sm">
		<p class="text-base text-muted">
			Enter your admin username or email address to create a password reset link.
		</p>

		{#if form?.linkCreated}
			<div
				role="status"
				class="mt-4 rounded-lg border border-form-border bg-page p-4 text-base text-success"
			>
				If the username or email address matches our records, a password reset link has been
				created.
			</div>
		{:else}
			<form method="POST" class="mt-4 space-y-4" use:enhance={linkForm.submit}>
				<Field
					id="identifier"
					label="Username or Email"
					required
					autocomplete="username"
					placeholder="admin or admin@example.com"
				/>
				<FormStatus error={form?.error} />
				<SubmitButton
					pending={linkForm.pending}
					label="Create Reset Link"
					pendingLabel="Creating link…"
					class="btn-primary w-full"
				/>
			</form>
		{/if}
	</div>

	<a href={resolve('admin/login')} class="mx-auto mt-6 link-subtle"> ← Return to Login </a>
</section>
