export type Schema = Record<string, any>;
export interface FuzzCase { name: string; args: unknown; valid: boolean; problems: string[] }
export interface Finding { kind: 'crash-on-valid' | 'internal-crash' | 'accepted-invalid' | 'timeout' | 'pollution'; case: string; args: unknown; error: string | null; schemaSays: string }
export interface Report { total: number; passed: number; findings: Finding[]; ok: boolean }
export function validate(schema: Schema, value: unknown): string[];
export function sample(schema: Schema, full?: boolean): unknown;
export function fuzzCases(schema: Schema, opts?: { maxCases?: number }): FuzzCase[];
export function fuzzTool(handler: (args: any) => unknown, schema: Schema, opts?: { timeoutMs?: number; strict?: boolean; maxCases?: number }): Promise<Report>;
export function formatReport(report: Report, name?: string): string;
export function schemaOf(tool: any): Schema;
