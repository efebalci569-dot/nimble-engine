export interface HeaderEntry { key: string; value: string }
export const BASE_SECURITY_HEADERS: HeaderEntry[];
export const CORP_SAME_ORIGIN: HeaderEntry;
export const CORP_CROSS_ORIGIN: HeaderEntry;
export function pageCsp(nonce: string, opts?: { allowEval?: boolean }): string;
export const SANDBOX_CSP: string;
export const STATIC_CSP: string;
