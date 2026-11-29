import { describe, expect, it, vi } from 'vitest';
import type { ActionResult } from '$app/forms';
import { pendingForm } from '#lib/pendingForm.svelte.js';

const success: ActionResult = { type: 'success', status: 200, location: '/admin' };

function startSubmit(form: ReturnType<typeof pendingForm>) {
	const update = vi.fn(async () => undefined);
	const finish = form.submit({} as never) as unknown as (input: unknown) => Promise<void>;
	return { update, finish: () => finish({ result: success, update }) };
}

describe('pendingForm', () => {
	it('is pending from the first submit until every overlapping submission has finished', async () => {
		const form = pendingForm();
		expect(form.pending).toBe(false);

		const first = startSubmit(form);
		const second = startSubmit(form);
		expect(form.pending).toBe(true);

		await second.finish();
		expect(form.pending).toBe(true);

		await first.finish();
		expect(form.pending).toBe(false);
	});

	it('passes the reset option and the refreshAll answer on to update', async () => {
		const defaults = startSubmit(pendingForm());
		await defaults.finish();
		expect(defaults.update).toHaveBeenCalledWith({ reset: true, refreshAll: undefined });

		const refreshAll = vi.fn(() => false);
		const custom = startSubmit(pendingForm({ reset: false, refreshAll }));
		await custom.finish();
		expect(refreshAll).toHaveBeenCalledWith(success);
		expect(custom.update).toHaveBeenCalledWith({ reset: false, refreshAll: false });
	});
});
