import { z } from 'zod';

export const textField = z.string().trim();

export function raw(formData: FormData, field: string): string {
	return String(formData.get(field) ?? '');
}

export function text(formData: FormData, field: string): string {
	return raw(formData, field).trim();
}
