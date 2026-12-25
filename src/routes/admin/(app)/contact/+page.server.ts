import {
	readContent,
	updateSection,
	getHeadlineForPage,
	type ContactLink
} from '#lib/server/content.js';
import { saveListAction } from '#lib/server/listAction.js';
import { z } from 'zod';
import { textField } from '#lib/server/forms.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	return { links: readContent().contact, ...getHeadlineForPage('contact') };
};

export const actions: Actions = {
	save: saveListAction('links', {
		page: 'contact',
		row: z.object({
			label: textField,
			href: textField,
			icon: textField,
			description: textField
		}) satisfies z.ZodType<ContactLink>,
		keep: (link) => link.label && link.href,
		skipReason: 'without a label and a link',
		save: (links) => updateSection('contact', links)
	})
};
