import { db } from '../db';

export type WorkItem = {
	id: string;
	title: string;
	description: string;
	image: string;
	link: string;
	platforms: string[];
};

type WorkItemRow = Omit<WorkItem, 'platforms'> & { platforms: string };

const getWorkItemsStmt = db.prepare(
	'SELECT CAST(id AS TEXT) AS id, title, description, image, link, platforms FROM works ORDER BY sort_order, id'
);
const deleteWorkItemsStmt = db.prepare('DELETE FROM works WHERE id IS NOT NULL');
const insertWorkItemStmt = db.prepare(
	'INSERT INTO works (id, title, description, image, link, platforms, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
);

export function getWorks(): WorkItem[] {
	const rows = getWorkItemsStmt.all() as WorkItemRow[];
	return rows.map((row) => ({ ...row, platforms: JSON.parse(row.platforms) as string[] }));
}

export function setWorks(items: WorkItem[]): void {
	deleteWorkItemsStmt.run();
	items.forEach((item, i) => {
		insertWorkItemStmt.run(
			Number(item.id) || null,
			item.title,
			item.description,
			item.image,
			item.link,
			JSON.stringify(item.platforms),
			i
		);
	});
}
