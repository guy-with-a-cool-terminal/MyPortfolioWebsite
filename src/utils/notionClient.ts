export interface NotionTask {
  id: string;
  task: string;
  category: string;
  completedDate: string;
  dueDate: string;
  priority: string;
  status: string;
  focusMode: boolean;
}

// The task list comes from api/progress/tasks.ts, which needs the owner session and
// reads Notion server-side with pagination. (It replaced the public notion-proxy
// worker, which anyone with the URL could read and which didn't paginate.)
const TASKS_URL = '/api/progress/tasks';

export interface FetchTasksResult {
  tasks: NotionTask[];
  // Mirrors Notion's has_more. The endpoint follows every page, so this should
  // always be false; kept so a caller relying on the full history (see
  // computeProgressStats.ts) can still surface a gap honestly if one ever appears.
  truncated: boolean;
}

// Throws on failure (including a lapsed session) so the page shows an error
// instead of silently rendering zeros.
export async function fetchAllTasks(): Promise<FetchTasksResult> {
  const response = await fetch(TASKS_URL, { credentials: 'same-origin' });
  if (response.status === 401) throw new Error('Your session has ended. Reload the page to log in again.');
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.message ?? `Couldn’t load tasks (${response.status}).`);
  }
  const data = await response.json();

  const tasks: NotionTask[] = data.results.map((page: any) => ({
    id: page.id,
    task: page.properties.Task?.title?.[0]?.plain_text || '',
    category: page.properties.Category?.select?.name || '',
    completedDate: page.properties['Completed Date']?.date?.start || '',
    dueDate: page.properties['Due Date']?.date?.start || '',
    priority: page.properties.Priority?.select?.name || '',
    status: page.properties.Status?.status?.name || '',
    focusMode: page.properties['Focus Mode']?.checkbox || false,
  }));

  return { tasks, truncated: !!data.has_more };
}
