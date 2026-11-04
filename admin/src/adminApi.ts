// The app's door to the API, for the stage and values in settings. The only file that imports
// the generated client.
import { PlayerClient, ReportClient } from '../../shared/src/services/AdminService.ts';
import { ADMIN } from './config.ts';
import { callAdmin, type Http } from './failures.ts';
import type { AdminSettings } from './settings.ts';

export type { AdminAuditModel, ReportSummaryModel, ReportViewModel } from '../../shared/src/services/AdminService.ts';

export type AdminApi = ReturnType<typeof adminApi>;

export function adminApi(settings: AdminSettings) {
  const { key, mac, actor } = settings;
  const baseUrl = ADMIN.stages[settings.stage].baseUrl;
  const fetchFn: Http['fetch'] = (url, init) => window.fetch(url, init);
  const reports = <T>(use: (client: ReportClient) => Promise<T>) => callAdmin((http) => new ReportClient(baseUrl, http), fetchFn, use);
  return {
    summary: () => reports((client) => client.getSummary(key, mac)),
    list: (cursor: string | null) => reports((client) => client.getReports(ADMIN.pageSize, cursor, key, mac)),
  };
}
