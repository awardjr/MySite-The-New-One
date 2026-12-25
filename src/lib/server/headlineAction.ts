import type { RequestEvent } from '@sveltejs/kit';
import { saveHeadlineForPage } from './content';
import { text } from './forms';

export function saveSubmittedHeadline(page: string, formData: FormData): void {
	if (!formData.has('headline')) return;
	saveHeadlineForPage(page, text(formData.get('headline')), text(formData.get('subtitle')));
}

export function saveHeadlineAction(page: string) {
	return async ({ request }: RequestEvent): Promise<{ headlineSuccess: true }> => {
		saveSubmittedHeadline(page, await request.formData());
		return { headlineSuccess: true };
	};
}
