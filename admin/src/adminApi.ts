// The app's door to the API, for the stage and values in settings. The only file that imports
// the generated client.
import { PlayerClient, ReportClient } from '../../shared/src/services/AdminService.ts';
import { ADMIN } from './config.ts';
import { callAdmin, type Http } from './failures.ts';
import type { ReportAction } from './reportActions.ts';
import type { AdminSettings } from './settings.ts';

export type { AdminAuditModel, ReportSummaryModel, ReportViewModel } from '../../shared/src/services/AdminService.ts';

export type AdminApi = ReturnType<typeof adminApi>;

export function adminApi(settings: AdminSettings) {
  const { key, mac, actor } = settings;
  const baseUrl = ADMIN.stages[settings.stage].baseUrl;
  const fetchFn: Http['fetch'] = (url, init) => window.fetch(url, init);
  const reports = <T>(use: (client: ReportClient) => Promise<T>) => callAdmin((http) => new ReportClient(baseUrl, http), fetchFn, use);
  const players = <T>(use: (client: PlayerClient) => Promise<T>) => callAdmin((http) => new PlayerClient(baseUrl, http), fetchFn, use);
  return {
    stageLabel: ADMIN.stages[settings.stage].label,
    summary: () => reports((client) => client.getSummary(key, mac)),
    list: (cursor: string | null) => reports((client) => client.getReports(ADMIN.pageSize, cursor, key, mac)),
    reportAudit: (reportId: string) => reports((client) => client.getAudit(reportId, key, mac)),
    decide: (action: ReportAction, reportId: string) => reports((client) => client[action](reportId, actor, key, mac)),
    playerAudit: (userId: string) => players((client) => client.getPlayerAudit(userId, key, mac)),
    deletePlayer: (userId: string) => players((client) => client.deletePlayer(userId, actor, key, mac)),
  };
}
