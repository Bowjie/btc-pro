import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const root = resolve(process.argv[2] ?? '.');
const docsDir = join(root, 'docs');
const indexPath = join(docsDir, 'functionality-of-app.md');
const areaDir = join(docsDir, 'functionality');
const crDir = join(docsDir, 'change-request');

const ID = /^[A-Z]{2,8}-\d+$/;
const PREFIX = /^[A-Z]{2,8}$/;
const CR_FILE = /^\d{4}-\d{2}-\d{2}-[a-z0-9]+(-[a-z0-9]+)*\.md$/;
const CR_REF = /\d{4}-\d{2}-\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*/g;
const CR_STATUSES = ['proposed', 'approved', 'implemented', 'rejected'];
const ENTRY_STATUSES = ['active', 'removed'];

const problems = [];
const problem = (file, message) => problems.push(`${relative(root, file)}: ${message}`);

const read = (file) => readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
const listMarkdown = (dir) =>
  existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith('.md')).sort() : [];
const crRefs = (text) => [...new Set(text.match(CR_REF) ?? [])];
const cites = (entry, label, stem) => entry.lines.some((line) => line.startsWith(label) && crRefs(line).includes(stem));
const linkTarget = (cell) => (cell.match(/\]\(([^)\s]+)\)/)?.[1] ?? cell.replace(/`/g, '')).trim();
const resolveDoc = (path) => resolve(path.startsWith('docs/') ? root : docsDir, path);

function section(text, heading) {
  const lines = text.split('\n');
  const level = heading.indexOf(' ');
  const start = lines.findIndex((line) => line.trim().toLowerCase() === heading.toLowerCase());
  if (start === -1) return [];
  const end = lines.findIndex((line, i) => i > start && /^#{1,6} /.test(line) && line.indexOf(' ') <= level);
  return lines.slice(start + 1, end === -1 ? undefined : end);
}

const isSeparator = (line) => /^\|[\s:|-]+\|?$/.test(line.trim()) && line.includes('-');
const cells = (line) =>
  line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());

function tableRows(lines) {
  return lines
    .filter((line, i) => line.trim().startsWith('|') && !isSeparator(line) && !isSeparator(lines[i + 1] ?? ''))
    .map(cells)
    .filter((row) => row.some((cell) => cell !== ''));
}

function parseAreaFile(file) {
  const text = read(file);
  const entries = [];
  let current;
  for (const line of text.split('\n')) {
    const heading = line.match(/^###\s+([A-Z]{2,8}-\d+)\b/);
    if (heading) {
      current = { id: heading[1], file, lines: [] };
      entries.push(current);
    } else if (/^#{1,3} /.test(line)) {
      current = undefined;
    } else if (current) {
      current.lines.push(line.trim());
    }
  }
  return {
    file,
    prefix: text.match(/^Prefix:\s*(\S+)/m)?.[1],
    entries: entries.map((entry) => {
      const body = entry.lines.join('\n');
      return { ...entry, body, removed: /Removed by CR\b/.test(body) };
    }),
  };
}

function parseCr(file, name) {
  const text = read(file);
  const statusLine = text.match(/^Status:\s*(.*)$/m)?.[1].trim();
  return {
    file,
    name,
    stem: name.replace(/\.md$/, ''),
    statusLine,
    status: statusLine?.split(/[\s(]/)[0].toLowerCase(),
    taskPaths: [...section(text, '## Implemented by').join('\n').matchAll(/`(tasks\/[^`]+)`/g)].map((m) => m[1]),
    affects: section(text, '### Functionality entries')
      .map((line) => line.match(/^\s*-\s*(add|change|remove|new area)\s+([A-Z]{2,8}(?:-\d+)?)\b/i))
      .filter(Boolean)
      .map(([, action, target]) => ({ action: action.toLowerCase(), target })),
  };
}

const areaFiles = listMarkdown(areaDir)
  .filter((name) => !name.startsWith('_'))
  .map((name) => parseAreaFile(join(areaDir, name)));
const crs = listMarkdown(crDir)
  .filter((name) => name.toLowerCase() !== 'readme.md')
  .map((name) => parseCr(join(crDir, name), name));
const crByStem = new Map(crs.map((cr) => [cr.stem, cr]));

let areas = [];
let indexEntries = [];
let changeLogRefs = new Set();
if (existsSync(indexPath)) {
  const text = read(indexPath);
  areas = tableRows(section(text, '## Areas')).map(([name, prefix = '', fileCell = '']) => ({
    name,
    prefix,
    file: linkTarget(fileCell) ? resolveDoc(linkTarget(fileCell)) : undefined,
  }));
  indexEntries = tableRows(section(text, '## Entries'))
    .filter(([id]) => ID.test(id))
    .map(([id, , status = '']) => ({ id, status: status.split(/\s/)[0].toLowerCase() }));
  changeLogRefs = new Set(tableRows(section(text, '## Change log')).flatMap((row) => crRefs(row[1] ?? '')));
} else if (areaFiles.length > 0) {
  problem(indexPath, 'is missing, but docs/functionality/ has area files');
}

const prefixes = new Set();
for (const area of areas) {
  if (!PREFIX.test(area.prefix)) problem(indexPath, `area "${area.name}" has no valid prefix (2-8 uppercase letters)`);
  else if (prefixes.has(area.prefix)) problem(indexPath, `prefix ${area.prefix} is used by more than one area`);
  prefixes.add(area.prefix);
  if (!area.file) problem(indexPath, `area "${area.name}" has no file`);
  else if (!existsSync(area.file)) problem(indexPath, `area "${area.name}" points to ${relative(root, area.file)}, which does not exist`);
}

const entriesById = new Map();
for (const area of areaFiles) {
  const listed = areas.find((candidate) => candidate.file === area.file);
  if (!listed) problem(area.file, 'is not listed in the Areas table of docs/functionality-of-app.md');
  if (!area.prefix) problem(area.file, 'has no "Prefix:" line');
  else if (listed && listed.prefix !== area.prefix) {
    problem(area.file, `prefix ${area.prefix} does not match the Areas table (${listed.prefix})`);
  }
  for (const entry of area.entries) {
    if (entriesById.has(entry.id)) problem(area.file, `${entry.id} is defined more than once`);
    entriesById.set(entry.id, entry);
    if (area.prefix && !entry.id.startsWith(`${area.prefix}-`)) {
      problem(area.file, `${entry.id} does not use this area's prefix ${area.prefix}`);
    }
    if (!entry.removed && !entry.lines.some((line) => line.startsWith('Source:'))) {
      problem(area.file, `${entry.id} has no "Source:" line`);
    }
  }
}

const indexById = new Map();
for (const row of indexEntries) {
  if (indexById.has(row.id)) problem(indexPath, `${row.id} is listed more than once`);
  indexById.set(row.id, row);
  const entry = entriesById.get(row.id);
  if (!entry) {
    problem(indexPath, `${row.id} is listed in the index, but no area file defines it`);
  } else if (!ENTRY_STATUSES.includes(row.status)) {
    problem(indexPath, `${row.id} has status "${row.status}"; use ${ENTRY_STATUSES.join(' or ')}`);
  } else if ((row.status === 'removed') !== entry.removed) {
    problem(indexPath, `${row.id} is ${row.status} in the index but ${entry.removed ? 'removed' : 'active'} in ${relative(root, entry.file)}`);
  }
}
for (const [id, entry] of entriesById) {
  if (!indexById.has(id)) problem(entry.file, `${id} is missing from the Entries in docs/functionality-of-app.md`);
}

for (const entry of entriesById.values()) {
  for (const stem of crRefs(entry.body)) {
    const cr = crByStem.get(stem);
    if (!cr) problem(entry.file, `${entry.id} cites CR ${stem}, which is not in docs/change-request/`);
    else if (cr.status !== 'implemented') {
      problem(entry.file, `${entry.id} cites CR ${stem}, which is ${cr.status ?? 'missing a status'}; the docs change only once a CR is implemented`);
    }
  }
}
for (const stem of changeLogRefs) {
  const cr = crByStem.get(stem);
  if (!cr) problem(indexPath, `the change log cites CR ${stem}, which is not in docs/change-request/`);
  else if (cr.status !== 'implemented') problem(indexPath, `the change log cites CR ${stem}, which is ${cr.status}`);
}

const twin = (path) =>
  path.startsWith('tasks/todo/') ? path.replace('tasks/todo/', 'tasks/done/')
    : path.startsWith('tasks/done/') ? path.replace('tasks/done/', 'tasks/todo/')
      : undefined;

function checkTaskPaths(cr) {
  for (const path of cr.taskPaths) {
    if (/[<>]|\.\.\./.test(path)) {
      if (cr.status === 'implemented') problem(cr.file, `"Implemented by" still has the template placeholder ${path}`);
      continue;
    }
    const moved = twin(path);
    const here = existsSync(join(root, path));
    if (!here && !(moved && existsSync(join(root, moved)))) {
      if (cr.status === 'implemented') problem(cr.file, `"Implemented by" points to ${path}, which does not exist`);
      continue;
    }
    const current = here ? path : moved;
    if (current.startsWith('tasks/done/') && (cr.status === 'approved' || cr.status === 'proposed')) {
      problem(cr.file, `${current} is done, but the CR is still ${cr.status}; finish the docs-sync step and set it to implemented`);
    }
    if (current.startsWith('tasks/todo/') && current.endsWith('.md') && !current.endsWith('TASKS.md') && cr.status === 'implemented') {
      problem(cr.file, `the CR is implemented, but its chunk ${current} is still in tasks/todo`);
    }
    if (!here) problem(cr.file, `"Implemented by" points to ${path}, which has moved to ${current}`);
  }
}

function checkImplemented(cr) {
  if (existsSync(indexPath) && !changeLogRefs.has(cr.stem)) {
    problem(cr.file, 'is implemented but missing from the change log in docs/functionality-of-app.md');
  }
  for (const { action, target } of cr.affects) {
    if (action === 'new area') {
      if (!areas.some((area) => area.prefix === target)) problem(cr.file, `adds area ${target}, which is not in the Areas table`);
      continue;
    }
    const entry = entriesById.get(target);
    if (!entry) {
      problem(cr.file, `${action}s ${target}, which no area file defines`);
    } else if (action === 'add' && !cites(entry, 'Source:', cr.stem)) {
      problem(entry.file, `${target} was added by CR ${cr.stem}, so its "Source:" line should cite it`);
    } else if (action === 'change' && !cites(entry, 'Changed by:', cr.stem)) {
      problem(entry.file, `${target} was changed by CR ${cr.stem}, but has no "Changed by: CR ${cr.name}" line`);
    } else if (action === 'remove' && !cites(entry, 'Removed by CR', cr.stem)) {
      problem(entry.file, `${target} was removed by CR ${cr.stem}, so its body should read "Removed by CR ${cr.name}"`);
    }
  }
}

for (const cr of crs) {
  if (!CR_FILE.test(cr.name)) problem(cr.file, 'name must be YYYY-MM-DD-<slug>.md with a lowercase kebab-case slug');
  if (!cr.statusLine) {
    problem(cr.file, 'has no "Status:" line');
    continue;
  }
  if (cr.statusLine.includes('|') || !CR_STATUSES.includes(cr.status)) {
    problem(cr.file, `status "${cr.statusLine}" must be one of ${CR_STATUSES.join(', ')}`);
    continue;
  }
  checkTaskPaths(cr);
  if (cr.status === 'implemented') checkImplemented(cr);
}

if (problems.length > 0) {
  console.error(`check-docs: ${problems.length} problem(s) in the functionality docs and change requests\n`);
  for (const message of problems) console.error(`  - ${message}`);
  console.error('\nSee "Changing the requirements" in WORKFLOW.md. To commit anyway: git commit --no-verify');
  process.exit(1);
}
console.log(`check-docs: OK (${areas.length} areas, ${entriesById.size} entries, ${crs.length} change requests)`);
