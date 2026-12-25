import type { RequestEvent } from '@sveltejs/kit';
import { z } from 'zod';
import { raw } from './forms';
import { saveSubmittedHeadline } from './headlineAction';

interface ListActionOptions<T> {
	page: string;
	row: z.ZodType<T>;
	keep: (item: T) => unknown;
	skipReason: string;
	save: (items: T[]) => void;
}

export function saveListAction<T>(
	field: string,
	{ page, row, keep, skipReason, save }: ListActionOptions<T>
) {
	return async ({ request }: RequestEvent) => {
		const formData = await request.formData();
		const items = z.array(row).parse(JSON.parse(raw(formData, field)));
		const kept = items.filter(keep);
		save(kept);
		saveSubmittedHeadline(page, formData);

		const skipped = items.length - kept.length;
		return {
			success: true,
			notice: skipped
				? `Saved. Skipped ${skipped} ${skipped === 1 ? 'row' : 'rows'} ${skipReason}.`
				: undefined
		};
	};
}
