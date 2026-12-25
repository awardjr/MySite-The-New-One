import {
	readContent,
	updateSection,
	getHeadlineForPage,
	type PinballMachine,
	type ModeScore
} from '#lib/server/content.js';
import { saveListAction } from '#lib/server/listAction.js';
import { z } from 'zod';
import { textField } from '#lib/server/forms.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	return { machines: readContent().pinball, ...getHeadlineForPage('pinball') };
};

const modeScore = z.object({ mode: textField, score: textField }) satisfies z.ZodType<ModeScore>;

export const actions: Actions = {
	save: saveListAction('machines', {
		page: 'pinball',
		row: z.object({
			name: textField,
			image: textField,
			highScore: textField,
			modeScores: z.array(modeScore).transform((scores) => scores.filter((score) => score.mode))
		}) satisfies z.ZodType<PinballMachine>,
		keep: (machine) => machine.name,
		skipReason: 'without a name',
		save: (machines) => updateSection('pinball', machines)
	})
};
