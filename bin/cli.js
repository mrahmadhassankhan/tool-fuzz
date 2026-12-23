#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { fuzzCases, schemaOf } from '../index.js';
const [file] = process.argv.slice(2).filter(a => !a.startsWith('-'));
if (!file || process.argv.includes('--help')) { console.log('Usage: tool-fuzz <tool-or-schema.json> [--json]\nPrints the fuzz cases generated for a tool definition (OpenAI, Anthropic, MCP or a bare JSON Schema).'); process.exit(file ? 0 : 1); }
const cases = fuzzCases(schemaOf(JSON.parse(readFileSync(file, 'utf8'))));
if (process.argv.includes('--json')) console.log(JSON.stringify(cases, null, 2));
else for (const c of cases) console.log(`${c.valid ? 'VALID  ' : 'INVALID'}  ${c.name}`);
console.log(`\n${cases.length} cases (${cases.filter(c => c.valid).length} valid)`);
