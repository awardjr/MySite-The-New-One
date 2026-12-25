import type { RequestEvent } from '@sveltejs/kit';
import { saveHeadlineForPage, type HeadlineFields } from './content';
import { text } from './forms';

export function readHeadline(formData: FormData): HeadlineFields | undefined {
	if (!formData.has('headline')) return undefined;
	return { headline: text(formData.get('headline')), subtitle: text(formData.get('subtitle')) };
}

export function saveHeadlineAction(page: string) {
	return async ({ request }: RequestEvent): Promise<{ headlineSuccess: true }> => {
		const submitted = readHeadline(await request.formData());
		if (submitted) saveHeadlineForPage(page, submitted.headline, submitted.subtitle);
		return { headlineSuccess: true };
	};
}
