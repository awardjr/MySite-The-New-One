import {
	readContent,
	updateSection,
	getHeadlineForPage,
	type PressItem
} from '#lib/server/content.js';
import { saveListAction } from '#lib/server/listAction.js';
import { z } from 'zod';
import { textField } from '#lib/server/forms.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	return { items: readContent().press, ...getHeadlineForPage('press') };
};

export const actions: Actions = {
	save: saveListAction('items', {
		page: 'press',
		row: z.object({
			outlet: textField,
			title: textField,
			summary: textField,
			href: textField,
			date: textField
		}) satisfies z.ZodType<PressItem>,
		keep: (item) => item.title,
		skipReason: 'without a title',
		save: (items) => updateSection('press', items)
	})
};
