#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const APP_DIR = path.join(ROOT, 'tally', 'src', 'app', '(app)');
const CLAUDE_MD = path.join(ROOT, 'CLAUDE.md');

const START_MARKER = '<!-- PAGES:AUTO-START -->';
const END_MARKER = '<!-- PAGES:AUTO-END -->';

const entries = fs.readdirSync(APP_DIR, { withFileTypes: true });
const built = [];
const stubs = [];

for (const entry of entries) {
  if (!entry.isDirectory()) continue;
  const pagePath = path.join(APP_DIR, entry.name, 'page.tsx');
  if (!fs.existsSync(pagePath)) continue;

  const content = fs.readFileSync(pagePath, 'utf8');
  // Built pages import from @/hooks/; stubs use hardcoded data
  if (content.includes("from '@/hooks/")) {
    built.push(entry.name);
  } else {
    stubs.push(entry.name);
  }
}

built.sort();
stubs.sort();

const lines = [];
if (built.length) lines.push(`- **Built & functional:** ${built.join(', ')}`);
if (stubs.length) lines.push(`- **Stub (UI only):** ${stubs.join(', ')}`);
const pagesBlock = lines.join('\n');

let md = fs.readFileSync(CLAUDE_MD, 'utf8');
const startIdx = md.indexOf(START_MARKER);
const endIdx = md.indexOf(END_MARKER);

if (startIdx === -1 || endIdx === -1) {
  console.error('refresh-claude-md: markers not found in CLAUDE.md — skipping');
  process.exit(0);
}

const updated =
  md.slice(0, startIdx + START_MARKER.length) +
  '\n' + pagesBlock + '\n' +
  md.slice(endIdx);

if (updated !== md) {
  fs.writeFileSync(CLAUDE_MD, updated, 'utf8');
  console.log('refresh-claude-md: updated pages →', built.join(', ') || 'none', '| stubs →', stubs.join(', ') || 'none');
} else {
  console.log('refresh-claude-md: no changes');
}
