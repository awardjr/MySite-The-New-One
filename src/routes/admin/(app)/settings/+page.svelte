<script lang="ts">
	import { enhance } from '$app/forms';
	import { pendingForm } from '#lib/pendingForm.svelte.js';
	import AdminHeading from '#lib/components/admin/AdminHeading.svelte';
	import BackupCodesCard from '#lib/components/admin/BackupCodesCard.svelte';
	import FormStatus from '#lib/components/admin/FormStatus.svelte';
	import Field from '#lib/components/admin/Field.svelte';
	import NewPasswordFields from '#lib/components/admin/NewPasswordFields.svelte';
	import SubmitButton from '#lib/components/admin/SubmitButton.svelte';
	import SettingsSection from './SettingsSection.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const profileForm = pendingForm({ reset: false });
	const passwordForm = pendingForm({ reset: false });
	const twoFactorForm = pendingForm();
	const backupCodesForm = pendingForm();
</script>

{#snippet currentPassword(id: string, label = 'Current password', className = '')}
	<Field
		{id}
		name="currentPassword"
		{label}
		large
		type="password"
		required
		autocomplete="current-password"
		class={className}
	/>
{/snippet}

<AdminHeading title="Settings">
	Manage your admin profile, password, and two-factor authentication.
</AdminHeading>

<div class="mt-6 space-y-10">
	<SettingsSection title="Account Profile">
		{#snippet description()}
			Update your admin username and email address. You can sign in with either, so changes need
			your current password.
		{/snippet}

		<form
			method="POST"
			action="?/updateProfile"
			class="mt-6 space-y-5"
			use:enhance={profileForm.submit}
		>
			<div class="grid gap-5 sm:grid-cols-2">
				<Field
					id="username"
					label="Username"
					large
					required
					autocomplete="username"
					value={data.username}
				/>
				<Field
					id="email"
					label="Email address"
					large
					type="email"
					required
					autocomplete="email"
					value={data.email}
				/>
			</div>

			<div class="grid gap-5 sm:grid-cols-2">
				{@render currentPassword(
					'profileCurrentPassword',
					'Current password (required to change your profile)'
				)}
			</div>

			<div class="flex flex-wrap items-center gap-3">
				<SubmitButton pending={profileForm.pending} label="Save Profile" class="btn-primary-lg" />
				<FormStatus
					large
					error={form?.profileError}
					saved={form?.profileSuccess && 'Profile updated successfully.'}
				/>
			</div>
		</form>
	</SettingsSection>

	<SettingsSection title="Change Password">
		{#snippet description()}
			Update the password used to sign in to <code
				class="rounded bg-code px-1.5 py-0.5 font-mono text-base text-heading">/admin</code
			>.
		{/snippet}

		<form
			method="POST"
			action="?/changePassword"
			class="mt-6 space-y-5"
			use:enhance={passwordForm.submit}
		>
			{@render currentPassword('currentPassword')}
			<div class="grid gap-5 sm:grid-cols-2">
				<NewPasswordFields large />
			</div>

			<div class="flex flex-wrap items-center gap-3">
				<SubmitButton
					pending={passwordForm.pending}
					label="Update Password"
					pendingLabel="Updating…"
					class="btn-primary-lg"
				/>
				<FormStatus
					large
					error={form?.passwordError}
					saved={form?.passwordSuccess && 'Password updated successfully.'}
				/>
			</div>
		</form>
	</SettingsSection>

	<SettingsSection title="Two-Factor Authentication">
		{#snippet badge()}
			<span
				class="rounded-full bg-badge px-2.5 py-0.5 text-base font-semibold {data.twoFactorEnabled
					? 'text-success'
					: 'text-badge-text'}"
			>
				{data.twoFactorEnabled ? 'On' : 'Off'}
			</span>
		{/snippet}
		{#snippet description()}
			When on, signing in also needs a 6-digit code from an authenticator app such as Google
			Authenticator, 1Password or Authy. If you lose access to the app, you can sign in with one of
			your backup codes instead.
		{/snippet}
		{#if data.twoFactorEnabled}
			{#if form?.backupCodes}
				<BackupCodesCard codes={form.backupCodes} class="mt-6" />
			{:else if data.backupCodesLeft === 0}
				<p class="mt-6 text-base font-medium text-error">
					You have no backup codes left. Generate new ones below so you can still sign in if you
					lose your authenticator.
				</p>
			{/if}
			<form
				method="POST"
				action="?/disableTwoFactor"
				class="mt-6 space-y-5"
				use:enhance={twoFactorForm.submit}
			>
				<div class="grid gap-5 sm:grid-cols-2">
					{@render currentPassword('disableTwoFactorPassword')}
				</div>

				<div class="flex flex-wrap items-center gap-3">
					<SubmitButton
						pending={twoFactorForm.pending}
						label="Turn Off Two-Factor Authentication"
						pendingLabel="Turning off…"
						class="btn-secondary-lg"
					/>
					<FormStatus large error={form?.twoFactorError} saved={form?.twoFactorSuccess} />
				</div>
			</form>
		{:else if data.twoFactorSetup}
			<div class="mt-6 flex flex-col gap-6 sm:flex-row sm:items-start">
				<img
					src={data.twoFactorSetup.qrCode}
					alt="QR code for setting up two-factor authentication"
					width="200"
					height="200"
					class="h-50 w-50 shrink-0 rounded-lg bg-white"
				/>
				<div class="space-y-3">
					<p class="text-base text-copy">
						1. Scan this QR code with your authenticator app. If you can't scan it, enter this key
						manually:
					</p>
					<p
						class="rounded-lg bg-code px-3 py-2 font-mono text-base font-semibold tracking-widest break-all text-heading"
					>
						{data.twoFactorSetup.secret}
					</p>
					<p class="text-base text-copy">2. Enter the 6-digit code the app shows to finish.</p>
				</div>
			</div>

			<form
				method="POST"
				action="?/confirmTwoFactor"
				class="mt-6 space-y-5"
				use:enhance={twoFactorForm.submit}
			>
				<Field
					id="confirmTwoFactorCode"
					name="code"
					label="Authentication code"
					large
					required
					inputmode="numeric"
					autocomplete="one-time-code"
					pattern={String.raw`\s*([0-9]\s*){6}`}
					maxlength={32}
					class="max-w-xs font-mono tracking-widest"
				/>

				<div class="flex flex-wrap items-center gap-3">
					<SubmitButton
						pending={twoFactorForm.pending}
						label="Turn On Two-Factor Authentication"
						pendingLabel="Verifying…"
						class="btn-primary-lg"
					/>
					<button
						type="submit"
						formaction="?/cancelTwoFactor"
						formnovalidate
						disabled={twoFactorForm.pending}
						class="btn-secondary-lg"
					>
						Cancel
					</button>
					<FormStatus large error={form?.twoFactorError} />
				</div>
			</form>
		{:else}
			<form
				method="POST"
				action="?/startTwoFactor"
				class="mt-6 space-y-5"
				use:enhance={twoFactorForm.submit}
			>
				{@render currentPassword(
					'startTwoFactorPassword',
					'Current password (required to set up two-factor authentication)',
					'max-w-md'
				)}

				<div class="flex flex-wrap items-center gap-3">
					<SubmitButton
						pending={twoFactorForm.pending}
						label="Set Up Two-Factor Authentication"
						pendingLabel="Starting…"
						class="btn-primary-lg"
					/>
					<FormStatus large error={form?.twoFactorError} saved={form?.twoFactorSuccess} />
				</div>
			</form>
		{/if}
	</SettingsSection>

	{#if data.twoFactorEnabled}
		<SettingsSection title="Backup Codes">
			{#snippet description()}
				Backup codes let you sign in when you can't use your authenticator app. Each code works
				once. You have {data.backupCodesLeft} left. Generating new codes replaces all of them.
			{/snippet}

			{#if form?.regeneratedBackupCodes}
				<BackupCodesCard codes={form.regeneratedBackupCodes} class="mt-6" />
			{/if}

			<form
				method="POST"
				action="?/regenerateBackupCodes"
				class="mt-6 space-y-5"
				use:enhance={backupCodesForm.submit}
			>
				<div class="grid gap-5 sm:grid-cols-2">
					{@render currentPassword('backupCodesPassword')}
				</div>

				<div class="flex flex-wrap items-center gap-3">
					<SubmitButton
						pending={backupCodesForm.pending}
						label="Generate New Backup Codes"
						pendingLabel="Generating…"
						class="btn-secondary-lg"
					/>
					<FormStatus large error={form?.backupCodesError} />
				</div>
			</form>
		</SettingsSection>
	{/if}
</div>
