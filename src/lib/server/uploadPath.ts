import path from 'node:path';
import { UPLOAD_IMAGE_TYPES } from '../imageTypes';

export const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), 'static', 'uploads');

const EXTENSION_TO_MIME: Record<string, string> = {
	...Object.fromEntries(
		Object.entries(UPLOAD_IMAGE_TYPES).map(([mime, extension]) => [extension, mime])
	),
	jpeg: 'image/jpeg'
};

export function resolveUploadPath(
	requestedPath: string,
	baseDir: string = UPLOAD_DIR
): { filePath: string; contentType: string } | null {
	if (!requestedPath || requestedPath.includes('\0') || path.isAbsolute(requestedPath)) {
		return null;
	}

	const root = path.resolve(baseDir);
	const filePath = path.resolve(root, requestedPath);
	const relative = path.relative(root, filePath);
	if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
		return null;
	}

	const extension = path.extname(filePath).slice(1).toLowerCase();
	const contentType = EXTENSION_TO_MIME[extension];
	if (!contentType) {
		return null;
	}

	return { filePath, contentType };
}
