import { BankImportPreview, DueAgingBucketKey, FinancialReportType } from '../types/admin';
import * as secureStorage from './secureStorage';
import { createJsonStateStore } from './jsonStateStore';

const FINANCE_REPORT_FILTERS_KEY = 'finance_report_filters';
const AGING_REPORT_FILTERS_KEY = 'aging_report_filters';
const BANKING_REVIEW_STATE_KEY = 'banking_review_state';
const BANKING_IMPORT_DRAFT_KEY = 'banking_import_draft';

export type FinanceDatePreset = 'this-month' | 'last-30-days' | 'quarter-to-date' | 'custom' | null;
export type BankingEntryFilterValue = 'all' | 'pending' | 'reviewed' | 'follow-up' | 'DEBIT' | 'CREDIT';

export interface PersistedFinanceReportFilters {
  reportType: FinancialReportType;
  startDate: string;
  endDate: string;
  filterUserId: string | null;
  datePreset: FinanceDatePreset;
}

export interface PersistedAgingReportFilters {
  selectedBucket: DueAgingBucketKey;
  userSearch: string;
  filterUserId: string | null;
}

export interface PersistedBankingReviewState {
  entryFilter: BankingEntryFilterValue;
  selectedEntryId: string | null;
  reviewNoteDrafts: Record<string, string>;
  selectedBankItemId: string | null;
  selectedBankAccountId: string | null;
}

export interface PersistedBankingImportFile {
  uri: string;
  name?: string;
  mimeType?: string | null;
}

export interface PersistedBankingImportDraft {
  selectedFile: PersistedBankingImportFile | null;
  preview: BankImportPreview | null;
  statementEndingBalance: string;
}

const defaultFinanceReportFilters: PersistedFinanceReportFilters = {
  reportType: 'summary',
  startDate: '',
  endDate: '',
  filterUserId: null,
  datePreset: null,
};

const defaultAgingReportFilters: PersistedAgingReportFilters = {
  selectedBucket: 'current',
  userSearch: '',
  filterUserId: null,
};

const defaultBankingReviewState: PersistedBankingReviewState = {
  entryFilter: 'all',
  selectedEntryId: null,
  reviewNoteDrafts: {},
  selectedBankItemId: null,
  selectedBankAccountId: null,
};

const defaultBankingImportDraft: PersistedBankingImportDraft = {
  selectedFile: null,
  preview: null,
  statementEndingBalance: '',
};

const jsonState = createJsonStateStore(secureStorage);

export function loadFinanceReportFilters() {
  return jsonState.load(FINANCE_REPORT_FILTERS_KEY, defaultFinanceReportFilters);
}

export function saveFinanceReportFilters(value: PersistedFinanceReportFilters) {
  return jsonState.save(FINANCE_REPORT_FILTERS_KEY, value);
}

export function loadAgingReportFilters() {
  return jsonState.load(AGING_REPORT_FILTERS_KEY, defaultAgingReportFilters);
}

export function saveAgingReportFilters(value: PersistedAgingReportFilters) {
  return jsonState.save(AGING_REPORT_FILTERS_KEY, value);
}

export function loadBankingReviewState() {
  return jsonState.load(BANKING_REVIEW_STATE_KEY, defaultBankingReviewState);
}

export function saveBankingReviewState(value: PersistedBankingReviewState) {
  return jsonState.save(BANKING_REVIEW_STATE_KEY, value);
}

export function loadBankingImportDraft() {
  return jsonState.load(BANKING_IMPORT_DRAFT_KEY, defaultBankingImportDraft);
}

export function saveBankingImportDraft(value: PersistedBankingImportDraft) {
  return jsonState.save(BANKING_IMPORT_DRAFT_KEY, value);
}
