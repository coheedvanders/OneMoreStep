// The app's door to the API, for the stage and values in settings. The only file that imports
// the generated client.
import { ClimbReviewClient, IssueClient, PlayerClient, ReportClient, UpdateIssueDTO } from '../../shared/src/services/AdminService.ts';
import { ADMIN } from './config.ts';
import { callAdmin, type Http } from './failures.ts';
import type { ClimbDecision } from './climbActions.ts';
import type { IssueStatus } from './issueActions.ts';
import type { ReportAction } from './reportActions.ts';
import type { AdminSettings } from './settings.ts';

export type { AdminAuditModel, ClimbReviewEntryModel, IssueModel, ReportSummaryModel, ReportViewModel } from '../../shared/src/services/AdminService.ts';

export type AdminApi = ReturnType<typeof adminApi>;

export function adminApi(settings: AdminSettings) {
  const { key, mac, actor } = settings;
  const baseUrl = ADMIN.stages[settings.stage].baseUrl;
  const fetchFn: Http['fetch'] = (url, init) => window.fetch(url, init);
  const reports = <T>(use: (client: ReportClient) => Promise<T>) => callAdmin((http) => new ReportClient(baseUrl, http), fetchFn, use);
  const players = <T>(use: (client: PlayerClient) => Promise<T>) => callAdmin((http) => new PlayerClient(baseUrl, http), fetchFn, use);
  const issues = <T>(use: (client: IssueClient) => Promise<T>) => callAdmin((http) => new IssueClient(baseUrl, http), fetchFn, use);
  const climbs = <T>(use: (client: ClimbReviewClient) => Promise<T>) => callAdmin((http) => new ClimbReviewClient(baseUrl, http), fetchFn, use);
  return {
    stageLabel: ADMIN.stages[settings.stage].label,
    summary: () => reports((client) => client.getSummary(key, mac)),
    list: (cursor: string | null) => reports((client) => client.getReports(ADMIN.pageSize, cursor, key, mac)),
    reportAudit: (reportId: string) => reports((client) => client.getAudit(reportId, key, mac)),
    decide: (action: ReportAction, reportId: string) => reports((client) => client[action](reportId, actor, key, mac)),
    playerAudit: (userId: string) => players((client) => client.getPlayerAudit(userId, key, mac)),
    deletePlayer: (userId: string) => players((client) => client.deletePlayer(userId, actor, key, mac)),
    issues: (status: IssueStatus, cursor: string | null) => issues((client) => client.getIssues(status, ADMIN.pageSize, cursor, key, mac)),
    resolveIssue: (issueId: string) => issues((client) => client.updateIssue(issueId, actor, key, mac, new UpdateIssueDTO({ status: 'Resolved' }))),
    deleteIssue: (issueId: string) => issues((client) => client.deleteIssue(issueId, actor, key, mac)),
    climbReview: (cursor: string | null) => climbs((client) => client.getClimbReview(ADMIN.pageSize, cursor, key, mac)),
    decideClimb: (decision: ClimbDecision, climbId: string) => climbs((client) => (decision === 'approve' ? client.approveClimb(climbId, actor, key, mac) : client.rejectClimb(climbId, actor, key, mac))),
  };
}
