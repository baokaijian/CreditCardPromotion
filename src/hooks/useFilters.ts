import { create } from 'zustand';
import {
  ACTIVITY_TYPE_LABELS,
  ActivityStatus,
  ActivityType,
  FilterCriteria,
  RegionView,
  SortKey,
  SourceChannel,
  TimePreset,
  ViewMode,
} from '../types/activity';

export const DEFAULT_STATUSES: ActivityStatus[] = ['active', 'ending_soon', 'upcoming'];

const VALID_VIEWS = new Set<RegionView>(['national', 'national_only', 'zj_excl_nb', 'zj_all']);
const VALID_CHANNELS = new Set<SourceChannel>(['official', 'community', 'split']);
const VALID_STATUSES = new Set<ActivityStatus>(['active', 'ending_soon', 'upcoming', 'ended']);
const VALID_TYPES = new Set<string>(Object.keys(ACTIVITY_TYPE_LABELS));
const VALID_PRESETS = new Set<TimePreset>(['all', 'today', 'week', 'month', 'quarter', 'custom']);
const VALID_SORTS = new Set<SortKey>([
  'default',
  'score_desc',
  'score_asc',
  'end_asc',
  'start_desc',
  'updated_desc',
]);
const VALID_MODES = new Set<ViewMode>([
  'banks',
  'my_cards',
  'list',
  'matrix',
  'charts',
  'timeline',
  'community',
]);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface FilterStore extends FilterCriteria {
  view: RegionView;
  channel: SourceChannel;
  sort: SortKey;
  viewMode: ViewMode;
  lastOfficialViewMode: Exclude<ViewMode, 'community'>;
  selectedBankCode: string | null;
  communityBankCode: string | null;
  onlyNew: boolean;
  compareIds: string[];
  compareOpen: boolean;
  compareLimitNotice: string | null;
  selectedActivity: { id: string; issuer_code: string } | null;

  setView: (view: RegionView) => void;
  setChannel: (channel: SourceChannel) => void;
  setBanks: (banks: string[]) => void;
  toggleBank: (code: string) => void;
  setTypes: (types: ActivityType[]) => void;
  toggleType: (type: ActivityType) => void;
  setStatuses: (statuses: ActivityStatus[]) => void;
  toggleStatus: (status: ActivityStatus) => void;
  setTimePreset: (preset: TimePreset) => void;
  setDateRange: (from: string, to: string) => void;
  setMinScore: (score: number) => void;
  setSearch: (search: string) => void;
  setOnlyNew: (onlyNew: boolean) => void;
  toggleOnlyNew: () => void;
  setSort: (sort: SortKey) => void;
  setViewMode: (mode: ViewMode) => void;
  openCommunity: (bankCode?: string | null) => void;
  setCommunityBankCode: (code: string | null) => void;
  returnToOfficial: () => void;
  openBankDetail: (code: string) => void;
  closeBankDetail: () => void;
  drillDownFromMatrix: (bankCode: string, types: ActivityType[]) => void;
  resetFilters: () => void;

  toggleCompare: (id: string) => void;
  clearCompare: () => void;
  setCompareOpen: (open: boolean) => void;
  openDetail: (id: string, issuerCode: string) => void;
  closeDetail: () => void;
}

function readInitialFromUrl(): Partial<FilterStore> {
  if (typeof window === 'undefined') return {};
  const params = new URLSearchParams(window.location.search);

  const rawView = params.get('view') as RegionView | null;
  const view: RegionView = rawView && VALID_VIEWS.has(rawView) ? rawView : 'national';

  const banks = (params.get('banks') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[A-Z0-9_]+$/i.test(s));

  const rawSelectedBank = params.get('bank') ?? '';
  const selectedBankCode = /^[A-Z0-9_]+$/i.test(rawSelectedBank) ? rawSelectedBank : null;

  const types = (params.get('types') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s): s is ActivityType => VALID_TYPES.has(s));

  const rawStatusParam = params.get('status');
  const parsedStatuses =
    rawStatusParam !== null
      ? rawStatusParam
          .split(',')
          .map((s) => s.trim())
          .filter((s): s is ActivityStatus => VALID_STATUSES.has(s as ActivityStatus))
      : DEFAULT_STATUSES;
  const statuses = parsedStatuses.length > 0 ? parsedStatuses : DEFAULT_STATUSES;

  const rawTime = params.get('time') as TimePreset | null;
  const rawFrom = params.get('from') ?? '';
  const rawTo = params.get('to') ?? '';
  const dateFrom = ISO_DATE_RE.test(rawFrom) ? rawFrom : '';
  const dateTo = ISO_DATE_RE.test(rawTo) ? rawTo : '';
  const timePreset: TimePreset =
    rawTime && VALID_PRESETS.has(rawTime)
      ? rawTime
      : dateFrom || dateTo
        ? 'custom'
        : 'all';

  const rawScore = Number(params.get('score') ?? '0');
  const minScore = Number.isFinite(rawScore) ? Math.max(0, Math.min(100, Math.round(rawScore))) : 0;

  const search = (params.get('q') ?? '').slice(0, 60);
  const onlyNew = params.get('new') === '1';

  const rawSort = params.get('sort') as SortKey | null;
  const sort: SortKey = rawSort && VALID_SORTS.has(rawSort) ? rawSort : 'default';

  const rawMode = params.get('mode') as ViewMode | null;
  const rawChannel = params.get('channel') as SourceChannel | null;

  let channel: SourceChannel =
    rawChannel && VALID_CHANNELS.has(rawChannel) ? rawChannel : 'official';
  let viewMode: ViewMode = rawMode && VALID_MODES.has(rawMode) ? rawMode : 'list';

  // Backward compatibility with ?mode=community
  if (viewMode === 'community') {
    channel = 'community';
    viewMode = 'list';
  }
  if (selectedBankCode && !rawMode) {
    viewMode = 'banks';
  }

  return {
    view,
    channel,
    banks,
    selectedBankCode,
    types,
    statuses,
    timePreset,
    dateFrom,
    dateTo,
    minScore,
    search,
    onlyNew,
    sort,
    viewMode,
  };
}

function syncToUrl(state: FilterStore): void {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams();

  if (state.view !== 'national') params.set('view', state.view);
  if (state.channel !== 'official') params.set('channel', state.channel);
  if (state.banks.length > 0) params.set('banks', state.banks.join(','));
  if (state.selectedBankCode) params.set('bank', state.selectedBankCode);
  if (state.types.length > 0) params.set('types', state.types.join(','));

  const isDefaultStatus =
    state.statuses.length === DEFAULT_STATUSES.length &&
    DEFAULT_STATUSES.every((s) => state.statuses.includes(s));
  if (!isDefaultStatus) params.set('status', state.statuses.join(','));

  if (state.timePreset !== 'all') params.set('time', state.timePreset);
  if (state.timePreset === 'custom' && state.dateFrom) params.set('from', state.dateFrom);
  if (state.timePreset === 'custom' && state.dateTo) params.set('to', state.dateTo);
  if (state.minScore > 0) params.set('score', String(state.minScore));
  if (state.search.trim()) params.set('q', state.search.trim());
  if (state.onlyNew) params.set('new', '1');
  if (state.sort !== 'default') params.set('sort', state.sort);
  if (state.viewMode !== 'list' && state.viewMode !== 'community') {
    params.set('mode', state.viewMode);
  }

  const query = params.toString();
  const hash = window.location.hash;
  const nextUrl = `${window.location.pathname}${query ? `?${query}` : ''}${hash}`;
  window.history.replaceState(null, '', nextUrl);
}

const init = readInitialFromUrl();

export const useFilters = create<FilterStore>((set, get) => {
  const update = (patch: Partial<FilterStore>) => {
    set(patch);
    syncToUrl(get());
  };

  return {
    view: init.view ?? 'national',
    channel: init.channel ?? 'official',
    banks: init.banks ?? [],
    selectedBankCode: init.selectedBankCode ?? null,
    types: init.types ?? [],
    statuses: init.statuses ?? DEFAULT_STATUSES,
    timePreset: init.timePreset ?? 'all',
    dateFrom: init.dateFrom ?? '',
    dateTo: init.dateTo ?? '',
    minScore: init.minScore ?? 0,
    search: init.search ?? '',
    onlyNew: init.onlyNew ?? false,
    sort: init.sort ?? 'default',
    viewMode: init.viewMode ?? 'list',
    lastOfficialViewMode:
      init.viewMode && init.viewMode !== 'community' ? init.viewMode : 'list',
    communityBankCode: null,
    compareIds: [],
    compareOpen: false,
    compareLimitNotice: null,
    selectedActivity: null,

    setView: (view) => update({ view }),
    setChannel: (channel) =>
      update({
        channel,
        ...(channel === 'community' ? { selectedBankCode: null } : {}),
      }),
    setBanks: (banks) => update({ banks }),
    toggleBank: (code) => {
      const current = get().banks;
      const next = current.includes(code)
        ? current.filter((c) => c !== code)
        : [...current, code];
      update({ banks: next });
    },
    setTypes: (types) => update({ types }),
    toggleType: (type) => {
      const current = get().types;
      const next = current.includes(type)
        ? current.filter((t) => t !== type)
        : [...current, type];
      update({ types: next });
    },
    setStatuses: (statuses) =>
      update({ statuses: statuses.length > 0 ? statuses : DEFAULT_STATUSES }),
    toggleStatus: (status) => {
      const current = get().statuses;
      const exists = current.includes(status);
      const next = exists ? current.filter((s) => s !== status) : [...current, status];
      update({ statuses: next.length > 0 ? next : DEFAULT_STATUSES });
    },
    setTimePreset: (timePreset) =>
      update({
        timePreset,
        ...(timePreset !== 'custom' ? { dateFrom: '', dateTo: '' } : {}),
      }),
    setDateRange: (dateFrom, dateTo) =>
      update({ timePreset: dateFrom || dateTo ? 'custom' : 'all', dateFrom, dateTo }),
    setMinScore: (minScore) => update({ minScore: Math.max(0, Math.min(100, minScore)) }),
    setSearch: (search) => update({ search }),
    setOnlyNew: (onlyNew) => update({ onlyNew }),
    toggleOnlyNew: () => update({ onlyNew: !get().onlyNew }),
    setSort: (sort) => update({ sort }),
    setViewMode: (viewMode) => {
      if (viewMode === 'community') {
        update({ channel: 'community', selectedBankCode: null });
        return;
      }
      update({
        viewMode,
        lastOfficialViewMode: viewMode,
        ...(get().channel === 'community' ? { channel: 'official' } : {}),
        ...(viewMode !== 'banks' ? { selectedBankCode: null } : {}),
      });
    },
    openCommunity: (bankCode = null) =>
      update({
        channel: 'community',
        selectedBankCode: null,
        communityBankCode: bankCode,
        ...(bankCode ? { banks: [bankCode] } : {}),
      }),
    setCommunityBankCode: (communityBankCode) => set({ communityBankCode }),
    returnToOfficial: () => {
      const target = get().lastOfficialViewMode || 'list';
      update({ channel: 'official', viewMode: target });
    },
    openBankDetail: (code) =>
      update({
        channel: 'official',
        viewMode: 'banks',
        lastOfficialViewMode: 'banks',
        selectedBankCode: code,
      }),
    closeBankDetail: () => update({ selectedBankCode: null }),
    drillDownFromMatrix: (bankCode, types) =>
      update({
        channel: 'official',
        banks: [bankCode],
        types,
        selectedBankCode: null,
        viewMode: 'list',
        lastOfficialViewMode: 'list',
      }),
    resetFilters: () =>
      update({
        banks: [],
        types: [],
        statuses: DEFAULT_STATUSES,
        timePreset: 'all',
        dateFrom: '',
        dateTo: '',
        minScore: 0,
        search: '',
        onlyNew: false,
        sort: 'default',
        communityBankCode: null,
      }),

    toggleCompare: (id) => {
      const current = get().compareIds;
      if (current.includes(id)) {
        set({ compareIds: current.filter((x) => x !== id), compareLimitNotice: null });
        return;
      }
      if (current.length >= 3) {
        set({ compareLimitNotice: '最多同时对比 3 条活动，请先取消已选项' });
        window.setTimeout(() => {
          set({ compareLimitNotice: null });
        }, 2800);
        return;
      }
      set({ compareIds: [...current, id], compareLimitNotice: null });
    },
    clearCompare: () => set({ compareIds: [], compareOpen: false, compareLimitNotice: null }),
    setCompareOpen: (compareOpen) => set({ compareOpen }),
    openDetail: (id, issuer_code) => set({ selectedActivity: { id, issuer_code } }),
    closeDetail: () => set({ selectedActivity: null }),
  };
});
