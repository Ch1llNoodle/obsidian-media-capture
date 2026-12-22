import type { SealedCredentials } from './credential-sync';
import type { ModuleSettings, DailySourceSettings } from './modules';
export type Provider = 'douban' | 'xiaoyuzhou' | 'apple' | 'youtube' | 'bilibili';
export type MediaState = "completed" | "in-progress" | "wishlist";
export type CapturePreset = 'log' | 'note' | 'both' | 'show' | 'custom';
export interface WriteRule {
    id: string;
    name: string;
    enabled: boolean;
    mode: 'append' | 'create';
    folder: string;
    pathTemplate: string;
    heading: string;
    templateFile: string;
    template: string;
    coverWidth: number;
}
export interface StoredEntry {
    ruleId: string;
    id: string;
    path: string;
    content: string;
    state: MediaState;
    date: string;
}
export type RecommendationKind = 'book' | 'movie' | 'teleplay' | 'music' | 'game' | 'theater';

export interface RecommendationSource {
    path: string;
    blockId: string;
    title: string;
}

export interface RecommendationItem {
    id: string;
    url: string;
    kind: RecommendationKind;
    title: string;
    cover: string;
}

export interface RecommendationWork extends RecommendationItem {
    path: string;
    state: string;
}

export interface Credential {
    name: string;
    value: string;
}

/** Configuration that can be shared after reviewing vault-relative paths and templates. */
export interface CapturePreferences {
    modules: ModuleSettings;
    dailySources: DailySourceSettings;
    taskLogHeading: string;
    skipTodayTaskLog: boolean;
    stripBookEditionSuffix: boolean;
    includeBookCredits: boolean;
    writeRules: WriteRule[];
    videoCatalogPath: string;
    playbackIntegration: boolean;
    imageFolder: string;
    downloadCovers: boolean;
    repairOnStartup: boolean;
    dailyIntegration: boolean;
    dailyFolder: string;
    dailyProperty: string;
    bookPath: string;
    moviePath: string;
    teleplayPath: string;
    musicPath: string;
    gamePath: string;
    theaterPath: string;
}

/** Persisted settings may include secrets; do not distribute this object as a preset. */
export interface CaptureSettingsData extends CapturePreferences {
    credentialSync?: SealedCredentials;
    readonly catalogPath: string;
    readonly entryHeading: string;
}

export interface SettingsAccess {
    readonly config: Readonly<CaptureSettingsData>;
    updateSettings(change: (current: Readonly<CaptureSettingsData>) => Partial<CaptureSettingsData>): Promise<void>;
}

export type TextSettingKey = { [K in keyof CaptureSettingsData]-?: CaptureSettingsData[K] extends string ? K : never }[keyof CaptureSettingsData];
export type ToggleSettingKey = { [K in keyof CaptureSettingsData]-?: CaptureSettingsData[K] extends boolean ? K : never }[keyof CaptureSettingsData];

export interface Episode {
    provider: Provider;
    id: string;
    blockId: string;
    url: string;
}

export interface EpisodeMetadata {
    title: string;
    cover: string;
    show?: string;
    episodeTitle?: string;
    published?: string;
    description?: string;
}

// Identity may be supplied by the URL parser at the capture boundary.
export interface EntryIdentity {
    id: string;
    provider?: Provider;
    blockId?: string;
    title?: string;
}

export interface CaptureItem extends EntryIdentity {
    url: string;
    title: string;
    state: MediaState;
    date: string;
    cover?: string;
    repairOnly?: boolean;
    output?: CapturePreset;
    show?: string;
    episodeTitle?: string;
    published?: string;
    description?: string;
}

export interface CatalogUpdate {
    text: string;
    existing: string | null;
    preserved: boolean;
}

export interface CaptureResult {
    path: string;
    hasCover: boolean;
    coverError: string;
    coverSource: string;
    message: string;
    coverPath?: string;
    notePath?: string;
    noteCreated?: boolean;
}

export interface CoverFailure {
    title: string;
    url: string;
    imageUrl?: string;
    error: string;
}

export interface CoverRepairResult {
    repaired: number;
    failures: CoverFailure[];
}

export interface SavedDataPatch {
    settings?: CaptureSettingsData;
    schemaVersion?: 3;
    noteIndex?: Record<string, string>;
    noteMetadata?: Record<string, Record<string, string>>;
    outputEntries?: StoredEntry[];
}

export interface CaptureUpdatedEvent {
    path: string;
    blockId: string;
    state: MediaState;
    date: string;
    notePath?: string;
    output?: CapturePreset;
}
