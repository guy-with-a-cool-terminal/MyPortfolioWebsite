// Reads the whole "Priorities" Notion database, following pagination.
// Server-only: NOTION_TOKEN and NOTION_DATABASE_ID never reach the browser.
// Returns Notion's raw page objects so src/utils/notionClient.ts maps them unchanged.
import { NotConfigured } from './auth.js';

export async function queryAllPages(): Promise<unknown[]> {
  const token = process.env.NOTION_TOKEN;
  const db = process.env.NOTION_DATABASE_ID;
  if (!token || !db) throw new NotConfigured('NOTION_TOKEN or NOTION_DATABASE_ID is not set');

  const pages: unknown[] = [];
  let cursor: string | undefined;
  do {
    const res = await fetch(`https://api.notion.com/v1/databases/${db}/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' },
      body: JSON.stringify(cursor ? { page_size: 100, start_cursor: cursor } : { page_size: 100 }),
    });
    if (!res.ok) throw new Error(`Notion query failed: ${res.status} ${await res.text()}`);
    const data = (await res.json()) as { results?: unknown[]; has_more?: boolean; next_cursor?: string };
    pages.push(...(data.results ?? []));
    cursor = data.has_more ? data.next_cursor : undefined;
  } while (cursor);
  return pages;
}
