import {
	readContent,
	updateSection,
	getHeadlineForPage,
	type WorkItem
} from '#lib/server/content.js';
import { saveListAction } from '#lib/server/listAction.js';
import { z } from 'zod';
import { textField } from '#lib/server/forms.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	return { items: readContent().works, ...getHeadlineForPage('works') };
};

export const actions: Actions = {
	save: saveListAction('items', {
		page: 'works',
		row: z.object({
			id: textField,
			title: textField,
			description: textField,
			image: textField,
			link: textField,
			platforms: z.array(textField)
		}) satisfies z.ZodType<WorkItem>,
		keep: (item) => item.title,
		skipReason: 'without a title',
		save: (items) => updateSection('works', items)
	})
};
