import { fail, redirect } from '@sveltejs/kit';
import { LOCKED_MESSAGE, requestPasswordReset, resetAttempts } from '#lib/server/auth.js';
import { text } from '#lib/server/forms.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (locals.isAdmin) {
		redirect(303, '/admin');
	}
};

export const actions: Actions = {
	default: async ({ request, getClientAddress }) => {
		const identifier = text(await request.formData(), 'identifier');

		if (!identifier) {
			return fail(400, { error: 'Please enter your username or email address.' });
		}
		if (!(await resetAttempts.take(getClientAddress()))) {
			return fail(429, { error: LOCKED_MESSAGE });
		}

		requestPasswordReset(identifier).catch((error) => {
			console.error('[PASSWORD RESET] Failed to create reset link:', error);
		});
		return { linkCreated: true };
	}
};
