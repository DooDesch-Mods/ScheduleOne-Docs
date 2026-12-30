// Builds the per-mod pages from the mod repositories themselves. Run before `astro build`.
//
// The mod list is NOT kept here. It comes from the GitHub org: every public, non-archived repo carrying the
// `game-schedule-i` topic is a candidate, and so is every `ScheduleOne-*` repo that has a release. A repo that
// exposes an API source file gets a reference section. Nobody has to edit this file for a new mod.
//
// Nothing is fetched from a working copy: the source of truth is each repo at its latest release tag, which is
// the version a reader actually has installed. A repo with no release yet is read from its default branch and
// says so on the page, because "documented but undownloadable" is a different claim than "this is what shipped".
//
//   node scripts/ingest.mjs             incremental, uses .cache
//   node scripts/ingest.mjs --fresh     ignore the cache
//   node scripts/ingest.mjs --only snitch,sideload

import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync, cpSync, renameSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORG = 'DooDesch-Mods';
const TOPIC = 'game-schedule-i';
const OUT = join(ROOT, 'src/content/docs/mods');
const GENERATED = join(ROOT, 'src/generated');
const CACHE = join(ROOT, '.cache');
const GUIDES = join(ROOT, 'content/guides');
const APIDOC = join(ROOT, 'tools/apidoc');
const GUIDE_EDIT_BASE = 'https://github.com/DooDesch-Mods/ScheduleOne-Docs/edit/main/content/guides';
// The owned domain, which redirects to the Discord invite. Linking the invite directly would put a URL we
// do not control into 134 pages, and a rotated or expired invite would then need a rebuild rather than a
// change to one redirect.
const DISCORD = 'https://mods.doodesch.de';

const args = process.argv.slice(2);
const FRESH = args.includes('--fresh');
const ONLY = (args.find((a) => a.startsWith('--only='))?.split('=')[1] ?? '')
  .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);

// Repos that carry the topic but are not mods a reader installs.
const SKIP = new Set(['ScheduleOne-Docs']);

// An example repo vendors a copy of the API it demonstrates. Generating a reference from that copy would
// publish the same types twice, under the wrong mod, at whatever version the example was last updated to.
const EXAMPLE_TOPIC = 'example';

/** Nexus Mods page ids (nexusmods.com/schedule1/mods/<id>) by Thunderstore package name. A mod without an entry takes the id from its README's download line. */
const NEXUS_IDS = {
  RVRepairVan: 280, Siesta: 2210, Inkorporated: 2214, Snitch: 2222, SideHustle: 2232, Inkubator: 2233,
  Hotline: 2239, TightBeam: 2255, Personnel: 2275, Personify: 2276, PropHunt: 2283, Sideload: 2360,
  WhatsDab: 2361, Yoink: 2377, Hash: 2408, Polyfill: 2452, Reflash: 2879, Yesla: 2880, Chassis: 2918,
  Rollin: 2927, LooseEnds: 2948, MarcosBodyshop: 2987, NPC_Cards: 3015, MapExpansions: 3033, Based: 3034,
  ActuallyWorkingEmployees: 3063, Bananacar: 3362, Drip: 3434, WhiteChristmas: 3502, Clipwise: 3504, Filterwise: 3505, Orderwise: 3519,
};

/** Mods that get no further updates, by slug. The text is shown above the overview and marks the mod in the list. */
const DEPRECATED = {
  hotline: 'Hotline gets no further updates and none of my mods use it anymore. For a phone app or your own mod UI, use [Sideload](https://www.nexusmods.com/schedule1/mods/2360).',
  hotlineexample: 'Hotline is deprecated, so this example is no longer maintained. For your own mod UI, use [Sideload](https://www.nexusmods.com/schedule1/mods/2360).',
};

// An API surface is found by convention. The map is only for repos that do not follow one.
const API_OVERRIDES = {};

/**
 * Wrong statements in a released file, by repo and tag. A tag cannot be edited, so the page shows the corrected text
 * until the next release. The same correction belongs on the mod's main branch: an entry only applies to its own
 * tag, so the next release is shown as written and the entry can be deleted.
 */
const CORRECTIONS = {
  // The Calls API is in Sideload.dll since 1.38.2. Its comment names a version that was never released.
  'DooDesch-Mods/ScheduleOne-Sideload@v1.38.4': {
    'Sideload.Api/Sideload.cs': [
      ['Needs Sideload 1.39.0; against an older host <see cref="Available"/> is false and nothing rings.',
        'Needs Sideload 1.38.2, or 1.38.4 on game 0.4.8. Before 1.38.2 <see cref="Available"/> is false and nothing rings.'],
    ],
  },
  // Every game builds an NPC's look from its own packs, and different packs break the NPCs on the client.
  'DooDesch-Mods/ScheduleOne-Personnel@v2.9.9': {
    'README.md': [
      ["so the game's own pipeline renders, saves and networks them like", "so the game's own pipeline renders them like"],
      ['Custom PNG layers are referenced', "Every player's game builds"],
      ['by resource-path string - clients need Personnel and the same pack to render them; others simply',
        'the look, custom PNG layers included, from its own copy of the pack, so all players need the same packs.'],
      ["don't show that layer (no desync, no crash).", 'With different packs, NPCs and the items they hold break on the joining player.'],
    ],
  },
};

// Public API types that live outside the conventional folder. Added when the file exists at the ref being read.
// SideHustle hands `MultiplayerInfo` to every gamemode through `LaunchContext.Multiplayer`, so a reference
// without it cannot answer how a gamemode reads its host settings.
const API_EXTRA = {
  'ScheduleOne-SideHustle': ['Multiplayer/MultiplayerInfo.cs'],
};

// Where the reference lives inside a repo. Checked in order; the first pattern that matches wins.
const API_PATTERNS = [
  /^[^/]+\.Api\/[^/]+\.cs$/,   // Snitch.Api/Snitch.cs
  /^Api\/[^/]+\.cs$/,          // SideHustle: API.cs plus the descriptor, context and settings types
  /^API\.cs$/,                 // Personnel, Inkorporated
];

// ---------------------------------------------------------------------------------------------------------------

function gh(path, jq) {
  const argv = ['api', path];
  if (jq) argv.push('--paginate', '--jq', jq);
  // stderr is captured rather than inherited: a repo with no release answers 404, and that is an expected
  // answer here, not something a reader of the build log should have to triage.
  return execFileSync('gh', argv, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
}

/**
 * Reads a file that the repo's tree says exists. Absence is decided from the tree listing rather than from a
 * failed request, so a real transport error can still be told apart from a mod that simply has no CHANGELOG.
 */
function readFile(repo, ref, path, paths) {
  if (paths && !paths.includes(path)) return null;
  return correct(repo, ref, path, fetchFile(repo, ref, path));
}

/** Applies CORRECTIONS. A text that is not there means the entry is wrong, which must not pass silently. */
function correct(repo, ref, path, text) {
  for (const [from, to] of CORRECTIONS[`${repo}@${ref}`]?.[path] ?? []) {
    if (!text.includes(from)) throw new Error(`CORRECTIONS: ${repo}@${ref} ${path} does not contain "${from}"`);
    text = text.replaceAll(from, () => to);
  }
  return text;
}

/** The file as released, from the cache when the ref is a tag. */
function fetchFile(repo, ref, path) {
  const key = join(CACHE, repo.replace('/', '_'), ref.replace(/[^\w.-]/g, '_'), path.replace(/[\\/]/g, '_'));
  // Only a tag is safe to keep. A mod with no release yet is read from a branch, and caching that would
  // freeze its docs at whatever the branch said the first time anyone built the site.
  if (isTag(ref) && !FRESH && existsSync(key)) return readFileSync(key, 'utf8');

  const value = execFileSync(
    'gh',
    ['api', `repos/${repo}/contents/${encodeURI(path)}?ref=${encodeURIComponent(ref)}`,
      '-H', 'Accept: application/vnd.github.raw'],
    { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  if (isTag(ref)) {
    mkdirSync(dirname(key), { recursive: true });
    writeFileSync(key, value, 'utf8');
  }
  return value;
}

/** A release tag is immutable and worth caching; a branch name is not. */
const isTag = (ref) => /^v?\d+\.\d+/.test(ref);

const slugify = (s) => s.replace(/^ScheduleOne-/, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
const yaml = (s) => JSON.stringify(String(s ?? '').replace(/\s+/g, ' ').trim());

// ---------------------------------------------------------------------------------------------------------------

function discover() {
  const jq = '.[] | {name, full_name, description, topics, private, archived, fork, default_branch, html_url}';
  const candidates = gh(`orgs/${ORG}/repos?per_page=100`, jq)
    .split('\n').filter(Boolean).map((l) => JSON.parse(l))
    .filter((r) => !r.private && !r.fork && (!r.archived || slugify(r.name) in DEPRECATED))
    .filter((r) => !SKIP.has(r.name));
  // The topic alone is not enough: released mods went without a page because nobody had set it.
  const repos = candidates.filter((r) => {
    if ((r.topics ?? []).includes(TOPIC)) return true;
    if (!r.name.startsWith('ScheduleOne-') || r.archived || !latestRef(r).released) return false;
    console.warn(`::warning::${r.full_name} has a release but not the "${TOPIC}" topic, documented anyway`);
    return true;
  });
  // Whether a repo is an example decides whether its vendored API copy gets published as a second, wrong
  // reference. That must not hinge on someone remembering to tag it, so a mismatch stops the build.
  const untagged = repos.filter((r) => /Example$/.test(r.name) && !(r.topics ?? []).includes(EXAMPLE_TOPIC));
  if (untagged.length) {
    throw new Error(
      `these repos look like examples but do not carry the "${EXAMPLE_TOPIC}" topic:\n` +
      untagged.map((r) => `  gh repo edit ${r.full_name} --add-topic ${EXAMPLE_TOPIC}`).join('\n'));
  }

  repos.sort((a, b) => a.name.localeCompare(b.name));
  return ONLY.length ? repos.filter((r) => ONLY.includes(slugify(r.name))) : repos;
}

function latestRef(repo) {
  try {
    const tag = JSON.parse(gh(`repos/${repo.full_name}/releases/latest`)).tag_name;
    return { ref: tag, version: tag.replace(/^v/, ''), released: true };
  } catch (err) {
    // "This mod has no release" is a 404 and a legitimate answer. Anything else - a rate limit, a network
    // failure - would otherwise be answered by quietly documenting unreleased code and labelling a shipped
    // mod as unreleased.
    const message = String(err.stderr ?? err.message ?? '');
    if (!/Not Found|HTTP 404/.test(message)) {
      throw new Error(`${repo.full_name}: could not resolve the latest release - ${message.trim()}`);
    }
    return { ref: repo.default_branch, version: null, released: false };
  }
}

function tree(repo, ref, cacheable = false) {
  const key = join(CACHE, 'trees', repo.replace('/', '_'), `${ref.replace(/[^\w.-]/g, '_')}.json`);
  // A tag's tree is immutable, so it is worth keeping; a branch's is not.
  if (cacheable && !FRESH && existsSync(key)) return JSON.parse(readFileSync(key, 'utf8'));

  const data = JSON.parse(gh(`repos/${repo}/git/trees/${encodeURIComponent(ref)}?recursive=1`));
  if (data.truncated) throw new Error(`${repo}@${ref}: git tree came back truncated, the API detection would be a guess`);
  const paths = data.tree.filter((n) => n.type === 'blob').map((n) => n.path);

  if (cacheable) {
    mkdirSync(dirname(key), { recursive: true });
    writeFileSync(key, JSON.stringify(paths), 'utf8');
  }
  return paths;
}

/**
 * 1.10.0 comes after 1.9.0, which a string sort gets wrong. A component that is missing or not a number
 * counts as 0 rather than NaN: NaN makes every comparison false, which silently degrades the whole sort to
 * input order and would reverse a version history without saying so.
 */
const rank = (v) => {
  const parts = String(v).replace(/^v/i, '').split('-')[0].split('.');
  return [0, 1, 2].map((i) => {
    const n = Number.parseInt(parts[i] ?? '', 10);
    return Number.isFinite(n) ? n : 0;
  });
};
const bySemver = (a, b) => {
  const [x, y] = [rank(a), rank(b)];
  return (x[0] - y[0]) || (x[1] - y[1]) || (x[2] - y[2]) || a.localeCompare(b);
};

/**
 * Walks every published release of a mod and diffs its API surface between them, which answers the one
 * question a reference page otherwise leaves open: can I call this if I require version X?
 *
 * Drafts and prereleases are left out - "Added in 2.0.0-beta3" names a version nobody can install. A tag
 * whose API file cannot be read is skipped rather than fatal: an old release predating the API is normal.
 */
function apiHistory(repo, slug) {
  const tags = gh(`repos/${repo.full_name}/releases?per_page=100`,
    '.[] | select(.draft == false and .prerelease == false) | .tag_name')
    .split('\n').filter(Boolean).sort(bySemver);
  if (tags.length < 2) return null;   // one release is not a history

  const manifest = [];
  for (const tag of tags) {
    let paths;
    try {
      paths = tree(repo.full_name, tag, true);
    } catch (err) {
      // A tag that cannot be read is not the same as a tag with no API. Bridging over it silently would
      // date a member to the next readable release, which is the one claim this page must not get wrong.
      const message = String(err.stderr ?? err.message ?? '');
      if (!/Not Found|HTTP 404/.test(message)) {
        throw new Error(`${repo.full_name}@${tag}: could not read the tree for the API history - ${message.trim()}`);
      }
      continue;
    }
    const sources = findApiSources(repo.name, paths);
    if (!sources.length) continue;

    const dir = join(CACHE, 'history', slug, tag.replace(/[^\w.-]/g, '_'));
    mkdirSync(dir, { recursive: true });
    const files = [];
    for (const p of sources) {
      const target = join(dir, basename(p));
      if (FRESH || !existsSync(target)) writeFileSync(target, readFile(repo.full_name, tag, p, paths));
      files.push(target);
    }
    manifest.push({ version: tag.replace(/^v/, ''), files });
  }
  if (manifest.length < 2) return null;

  const manifestPath = join(CACHE, 'history', slug, 'manifest.json');
  const scanPath = join(CACHE, 'history', slug, 'scan.json');
  writeFileSync(manifestPath, JSON.stringify(manifest));
  execFileSync('dotnet', ['run', '-c', 'Release', '--no-build', '--project', APIDOC, '--',
    'scan', manifestPath, scanPath], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

  const scan = JSON.parse(readFileSync(scanPath, 'utf8'));
  const versions = Object.keys(scan).sort(bySemver);

  const firstSeen = {};
  const changes = [];
  let previous = null;
  for (const version of versions) {
    const current = new Set(scan[version]);
    for (const key of current) if (!(key in firstSeen)) firstSeen[key] = version;

    if (previous === null) {
      changes.push({ version, initial: current.size });
    } else {
      const added = [...current].filter((k) => !previous.has(k));
      const removed = [...previous].filter((k) => !current.has(k));

      // A member that gained or lost a parameter is one removal plus one addition. Reported that way it
      // reads as "gone", when what actually happened is that its signature moved - which still recompiles
      // for a caller that rebuilds and still breaks one that does not.
      const nameOf = (k) => k.split('(')[0];
      const changed = [];
      for (const gone of [...removed]) {
        const replacement = added.find((a) => nameOf(a) === nameOf(gone));
        if (!replacement) continue;
        changed.push({ from: gone, to: replacement });
        added.splice(added.indexOf(replacement), 1);
        removed.splice(removed.indexOf(gone), 1);
      }

      if (added.length || removed.length || changed.length) {
        changes.push({ version, added, removed, changed });
      }
    }
    previous = current;
  }

  return { firstSeen, changes, versions };
}

/**
 * The first thing a developer needs and the one thing a signature cannot tell them: which artifact to take,
 * what to put in the csproj, and what happens when the host mod is not installed. Written per API because
 * the answer differs - three of the nine have no separate assembly at all.
 */
function consumeBlock(mod, ref) {
  const file = mod.api[0];
  const link = `${mod.html_url}/blob/${ref}/${file}`;
  const name = basename(file);
  const lines = ['## Use this API', ''];
  const optional = [
    'Mark it optional, so your mod still loads without it:',
    '',
    '```csharp',
    `[assembly: MelonOptionalDependencies("${mod.name}")]`,
    '```',
    '',
  ];

  if (mod.consumption === 'host-dll') {
    lines.push(
      `Reference \`${mod.name}.dll\` from your Mods folder:`,
      '',
      '```xml',
      `<Reference Include="${mod.name}">`,
      `  <HintPath>$(ModsDirectory)\\${mod.name}.dll</HintPath>`,
      '  <Private>false</Private>',
      '</Reference>',
      '```',
      '',
      ...optional,
      `Without ${mod.name} its types are missing too. Call it only after you know it loaded.`,
      '',
    );
  } else {
    // No release publishes the `<Mod>.Api` project as a DLL, so the copied file is the only route worth naming.
    lines.push(
      `Copy [\`${name}\`](${link}) into your project. That one file is the whole API.`,
      '',
      '```xml',
      `<Compile Include="path\\to\\${name}" />`,
      '```',
      '',
      `Without ${mod.name} every call does nothing and returns a default. Load order does not matter.`,
      '',
    );
  }

  if (mod.start) {
    lines.push(`First steps: [${mod.start.title}](${mod.start.link}).`, '');
  }
  if (mod.example) {
    lines.push(`Example project: [${basename(mod.example)}](${mod.example}).`, '');
  }
  return lines.join('\n');
}

function changesPage(mod, history) {
  const lines = [
    '---',
    `title: ${yaml(mod.name + ' API changes')}`,
    'editUrl: false',
    `description: ${yaml(`What ${mod.name} added to and removed from its public API in each release.`)}`,
    'sidebar:',
    '  label: Changes by version',
    '  order: 90',
    '---',
    '',
    'A member listed under a version is callable from that version on. Check "Removed" and "Signature changed" ' +
    'before you raise the version you require: a mod built against the old signature breaks on the new one.',
    '',
  ];

  for (const entry of [...history.changes].reverse()) {
    lines.push(`## ${entry.version}`, '');
    if (entry.initial !== undefined) {
      lines.push(`First release covered here. ${entry.initial} public types and members.`, '');
      continue;
    }
    if (entry.added?.length) {
      lines.push('### Added', '');
      for (const k of entry.added) lines.push(`- \`${k}\``);
      lines.push('');
    }
    if (entry.changed?.length) {
      lines.push('### Signature changed', '');
      for (const c of entry.changed) lines.push(`- \`${c.from}\` is now \`${c.to}\``);
      lines.push('');
    }
    if (entry.removed?.length) {
      lines.push('### Removed', '');
      for (const k of entry.removed) lines.push(`- \`${k}\``);
      lines.push('');
    }
  }
  return lines.join('\n');
}

/**
 * How another mod actually gets at this API. The three shapes are told apart by where the API source sits
 * and whether it has a project of its own - which matters, because they are not interchangeable and the
 * generic advice ("reference the DLL or drop in the file") is only true for one of them.
 *
 * No release publishes an `.Api.dll`, so "reference the API DLL" is never a download; it is something the
 * consumer builds from the tiny project themselves, and most of them just copy the file instead.
 */
function consumption(mod, paths) {
  const inOwnProject = /\.Api\//.test(mod.api[0] ?? '');
  const hasProject = paths.some((p) => /\.Api\/[^/]+\.csproj$/.test(p));

  if (inOwnProject && hasProject) return 'standalone-source';
  if (inOwnProject) return 'linked-source';
  return 'host-dll';
}

function findApiSources(repoName, paths) {
  if (API_OVERRIDES[repoName]) return API_OVERRIDES[repoName];
  const usable = paths.filter((p) => !/(^|\/)(obj|bin)\//.test(p));
  for (const pattern of API_PATTERNS) {
    const hit = usable.filter((p) => pattern.test(p));
    if (hit.length) return [...hit, ...(API_EXTRA[repoName] ?? []).filter((p) => usable.includes(p))];
  }
  return [];
}

// ---------------------------------------------------------------------------------------------------------------

// README sections the info box or /install/ already covers. They still hold mod-specific facts (an extra DLL
// for UserLibs, "every player needs it"), so they are folded away instead of dropped.
// Notes for people who work on the mod itself are folded too.
const FOLD_SECTIONS = /^(requirements?|install(ation)?|manual install(ation)?|credits|compatibility|building( from source| \/ contributing)?$|verifying in-game|layout of the mod|where the source lives|why it exists)/i;
// Sections with nothing a reader of this site acts on, or that repeat it: the Discord card is the info box's Help
// row, "Documentation" links back here, and "Use as a dependency" is the same text in every README, kept once in
// /using-a-mod-api/. The repo link in the info box still leads to them.
const DROP_SECTIONS = /^(licen[cs]e|community|documentation|use as a dependency)\b/i;

/**
 * README sections that a guide of the same mod covers in full, by heading. The page keeps the heading, so old
 * links to it still land, and links the guide instead of repeating it. `null` leaves the section out: the guide
 * linked by a neighbouring section covers it.
 */
const COVERED_BY_GUIDE = {
  sideload: {
    'Build an app': 'guides/your-first-app',
    'Sideload.Api, the modder shim': 'api',
    'What the engine renders': ['guides/css-and-layout', 'guides/javascript-dom-and-events'],
  },
  snitch: { Usage: ['guides/installation', 'guides/console-commands'], 'For modders': 'guides/modder-api' },
  hotline: { 'How it works': 'guides/how-it-works', 'For modders': 'guides/modder-api' },
  tightbeam: { Configuration: 'guides/configuration', 'For modders': 'guides/modder-api' },
  sidehustle: { 'For mod authors': 'guides/getting-started' },
  personnel: { 'For pack authors: the pack format': ['guides/getting-started', 'guides/pack-format'] },
  inkorporated: { 'For pack authors: the pack format': ['guides/getting-started', 'guides/pack-format', 'guides/authoring-tattoos'] },
  l10n: {
    'Quick start': 'guides/adopting-l10n-in-your-mod',
    'Game 0.4.7, the 0.4.8 beta, and after the beta': null,
    'Follow a language switch without a restart': null,
    'Three rules for 0.4.8': null,
    'Optional: register tables in code': null,
    'Good to know': null,
    'How the language is picked': null,
    'For players: translate a mod': ['guides/translating-a-doodesch-mod', 'guides/sharing-your-translation-as-a-mod'],
  },
};

/** Heading text without the emoji some READMEs put behind it. */
const plainHeading = (h) => h.replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').trim();
/** The anchor a heading of this text gets, so a folded section keeps its address. */
const anchorOf = (h) => h.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-');

/** A line of nothing but badge images, linked or not: shields.io, MLVScan, the Polyfill index. */
const isBadgeRow = (line) => {
  const t = line.trim();
  if (!t || !/!\[/.test(t)) return false;
  const rest = t.replace(/\[?!\[[^\]]*\]\([^)]*\)\]?(\([^)]*\))?/g, '').trim();
  return rest === '' && /(shields\.io|badge)/i.test(t);
};

/**
 * Turns a repo README into a docs page: no duplicate title, no badges, no support line the info box repeats,
 * the install and credits sections folded, sections a guide covers replaced by a link to it, and no repo-relative
 * links.
 */
function transformReadme(md, repo, ref, slug, guides) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let droppedTitle = false;
  let section = null;   // 'fold' | 'drop' | null for the current `##` section
  let inFence = false;

  const covered = new Map(Object.entries(COVERED_BY_GUIDE[slug] ?? {}));
  const found = new Set();
  const linkTo = (target) => {
    if (target === 'api') return `[API reference](/mods/${slug}/api/)`;
    const guide = guides.find((g) => `guides/${g.name}` === target);
    if (!guide) throw new Error(`COVERED_BY_GUIDE.${slug} names ${target}, which is not in content/guides`);
    return `[${guide.title}](/mods/${slug}/${target}/)`;
  };

  const closeFold = () => { if (section === 'fold') out.push('', '</details>', ''); };

  for (const line of lines) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (!inFence && /^##\s+/.test(line)) {
      closeFold();
      const heading = line.replace(/^##\s+/, '').trim();
      if (DROP_SECTIONS.test(heading)) { section = 'drop'; continue; }
      const plain = plainHeading(heading);
      if (covered.has(plain)) {
        found.add(plain);
        section = 'drop';
        const target = covered.get(plain);
        if (target) out.push(`## ${plain}`, '', `See ${[target].flat().map(linkTo).join(' and ')}.`, '');
        continue;
      }
      if (FOLD_SECTIONS.test(heading)) {
        section = 'fold';
        out.push(`<details id="${anchorOf(heading)}"><summary>${heading}</summary>`, '');
        continue;
      }
      section = null;
    }
    if (section === 'drop') continue;
    if (!inFence) {
      if (!droppedTitle && /^#\s+/.test(line)) { droppedTitle = true; continue; }
      if (isBadgeRow(line)) continue;
      if (/^\*\*(\[|Download:\*\*).+\]\(.+\).*·/.test(line)) continue;             // link row, the info box has Download
      if (/Need help or found a bug\?/.test(line)) continue;                      // the info box has Help
      if (new RegExp(`docs\\.doodesch\\.de/mods/${slug}/?\\)`).test(line) && /Documentation/.test(line)) continue;
    }
    out.push(line);
  }
  closeFold();
  // A renamed README heading would bring the whole section back without anyone noticing.
  for (const heading of covered.keys()) {
    if (!found.has(heading)) console.warn(`  warning: ${slug} README has no section "${heading}", check COVERED_BY_GUIDE`);
  }

  const body = out.join('\n').replace(/^\n+/, '')
    .replaceAll('](#use-as-a-dependency)', '](/using-a-mod-api/#depend-on-a-mod-instead-of-copying-its-code)');
  return absolutize(body, repo, ref);
}

/** Links written for the repo view point at files, not at pages of this site. */
function absolutize(md, repo, ref) {
  const blob = `https://github.com/${repo}/blob/${ref}/`;
  const raw = `https://raw.githubusercontent.com/${repo}/${ref}/`;
  const local = (t) => !/^(https?:|\/\/|\/mods\/|\/using-a-mod-api\/|#|mailto:|data:)/.test(t);

  // Code blocks are left alone: `<script src="app.js">` in an example is not a link of the README.
  return md.split(/(^[ \t]*```[\s\S]*?^[ \t]*```[ \t]*$)/m).map((part, i) => (i % 2 ? part : part
    .replace(/!\[([^\]]*)\]\(([^)\s]+)([^)]*)\)/g, (m, alt, target, rest) =>
      local(target) ? `![${alt}](${raw}${target.replace(/^\.\//, '')}${rest})` : m)
    .replace(/(?<!!)\[([^\]]*)\]\(([^)\s]+)([^)]*)\)/g, (m, text, target, rest) =>
      local(target) ? `[${text}](${blob}${target.replace(/^\.\//, '')}${rest})` : m)
    // READMEs mix raw HTML in with the markdown - an <img> banner, an <a> around it. Those carry
    // repo-relative paths too, and left alone they resolve against this site, where they do not exist.
    .replace(/(<[a-zA-Z][^>]*?\s)(src|href)(\s*=\s*)(["'])([^"']+)\4/gi, (m, head, attr, eq, quote, target) =>
      local(target)
        ? head + attr + eq + quote +
          (attr.toLowerCase() === 'src' ? raw : blob) + target.replace(/^\.\//, '') + quote
        : m))).join('');
}

function deprecationNote(slug) {
  return DEPRECATED[slug] ? `:::caution[Deprecated]\n${DEPRECATED[slug]}\n:::\n\n` : '';
}

function infoBlock(mod) {
  const rows = [];
  rows.push(mod.released
    ? `| Latest release | \`${mod.version}\` |`
    : `| Version | No release yet, documented from \`${mod.ref}\` |`);
  const links = [`[GitHub](${mod.html_url})`];
  // Order: Nexus, Thunderstore, GitHub.
  if (mod.thunderstore) links.unshift(`[Thunderstore](${mod.thunderstore})`);
  if (mod.nexus) links.unshift(`[Nexus Mods](${mod.nexus})`);
  rows.push(`| Download | ${links.join(' · ')} |`);
  if (mod.dependencies?.length) rows.push(`| Requires | ${mod.dependencies.join(', ')} |`);
  if (mod.start) rows.push(`| Start here | [${mod.start.title}](${mod.start.link}) |`);
  if (mod.api.length) rows.push(`| API | [Reference](/mods/${mod.slug}/api/) |`);
  // The box is where a reader looks for somewhere to go. A header icon is easy to miss when you are
  // already stuck on this page.
  rows.push(`| Help | [Discord](${DISCORD}) · [Report a bug](https://support.doodesch.de/${mod.slug}) |`);
  return `| | |\n|---|---|\n${rows.join('\n')}\n`;
}

/** `LavaGang-MelonLoader-0.7.3` is a Thunderstore id, not something a reader should have to decode. */
function readableDependency(id) {
  const parts = id.split('-');
  if (parts.length < 3) return id;
  return `${parts.slice(1, -1).join('-').replace(/_/g, ' ')} ${parts.at(-1)}`;
}

// ---------------------------------------------------------------------------------------------------------------

/**
 * The hand-written guides of one mod, sorted the way the sidebar shows them. A guide with `sidebar.order: 1` is
 * the mod's "Start here" page; a second one would leave two pages claiming that slot, so it fails the build.
 */
function readGuides(slug) {
  const guideDir = join(GUIDES, slug);
  if (!existsSync(guideDir)) return [];
  const guides = readdirSync(guideDir).filter((f) => /\.mdx?$/.test(f)).map((file) => {
    const where = `content/guides/${slug}/${file}`;
    const raw = readFileSync(join(guideDir, file), 'utf8');
    const { data } = matter(raw);
    if (!data.title) throw new Error(`${where} has no title`);
    // Search results and link previews show the description. The wiki import left "1." and list items there.
    const description = String(data.description ?? '');
    if (description.length < 20 || /^\s*([-*+]|\d+\.)(\s|$)/.test(description)) {
      throw new Error(`${where}: description "${description}" is not a sentence. Write the result of the page in one sentence.`);
    }
    return { file, name: basename(file).replace(/\.mdx?$/, ''), title: String(data.title), order: data.sidebar?.order ?? 50, raw };
  });
  const starts = guides.filter((g) => g.order === 1);
  if (starts.length > 1) {
    throw new Error(`content/guides/${slug}: ${starts.map((g) => g.file).join(', ')} all have sidebar.order 1. Only the "Start here" guide has it.`);
  }
  return guides.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

function runApiDoc(sourceDir, outDir, historyPath) {
  const stdout = execFileSync(
    'dotnet',
    ['run', '-c', 'Release', '--no-build', '--project', APIDOC, '--', sourceDir, outDir,
      ...(historyPath ? ['--history', historyPath] : [])],
    { encoding: 'utf8' },
  );
  const m = stdout.match(/(\d+) types, (\d+) members, (\d+)\/(\d+) documented/);
  if (!m) throw new Error(`apidoc produced no summary for ${sourceDir}:\n${stdout}`);
  return { types: +m[1], members: +m[2], documented: +m[3], total: +m[4] };
}

function buildMod(repo, examples) {
  const slug = slugify(repo.name);
  const { ref, version, released } = latestRef(repo);
  const paths = tree(repo.full_name, ref);
  const apiSources = findApiSources(repo.name, paths);

  const mod = {
    slug,
    // The example repo that demonstrates this API, when the org has one. Derived, not listed.
    example: examples.get(repo.name) ?? null,
    name: repo.name.replace(/^ScheduleOne-/, ''),
    repo: repo.full_name,
    html_url: repo.html_url,
    description: repo.description ?? '',
    ref, version, released,
    isExample: (repo.topics ?? []).includes(EXAMPLE_TOPIC),
    api: apiSources,
    coverage: null,
    pages: [],
  };
  if (mod.isExample) mod.api = [];
  if (mod.api.length) mod.consumption = consumption(mod, paths);

  const manifestRaw = readFile(repo.full_name, ref, 'thunderstore/manifest.json', paths);
  if (manifestRaw) {
    const manifest = JSON.parse(manifestRaw);
    mod.dependencies = (manifest.dependencies ?? []).map(readableDependency);
    mod.thunderstore = `https://thunderstore.io/c/schedule-i/p/DooDesch/${manifest.name}/`;
    if (NEXUS_IDS[manifest.name]) mod.nexus = `https://www.nexusmods.com/schedule1/mods/${NEXUS_IDS[manifest.name]}`;
    if (!mod.description) mod.description = manifest.description ?? '';
  }

  const dir = join(OUT, slug);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });

  // Guides are read before the overview: its info box and the API page link the "Start here" guide.
  const guides = readGuides(slug);
  const start = guides.find((g) => g.order === 1);
  mod.start = start ? { title: start.title, link: `/mods/${slug}/guides/${start.name}/` } : null;

  // Overview
  const readme = readFile(repo.full_name, ref, 'README.md', paths);
  if (!readme) throw new Error(`${repo.full_name} has no README.md, so there is nothing to show as an overview`);
  if (!mod.nexus) {
    const id = readme.match(/^\*\*Download:\*\*.*?nexusmods\.com\/schedule1\/mods\/(\d+)/m)?.[1];
    if (id) mod.nexus = `https://www.nexusmods.com/schedule1/mods/${id}`;
  }
  const front = [
    '---',
    `title: ${yaml(mod.name)}`,
    `description: ${yaml(mod.description)}`,
    // Nothing on this page exists in this repository - "Edit page" would open GitHub's create-a-file
    // screen for a path that is rewritten on every build.
    'editUrl: false',
    'sidebar:',
    '  order: 0',
    '---',
    '',
  ].join('\n');
  writeFileSync(join(dir, 'index.md'), front + deprecationNote(slug) + infoBlock(mod) + '\n' + transformReadme(readme, repo.full_name, ref, slug, guides) + '\n');
  mod.pages.push(`/mods/${slug}/`);

  // Guides, hand written and committed to this repo
  if (guides.length) {
    mkdirSync(join(dir, 'guides'), { recursive: true });
    for (const g of guides) {
      // The copy under src/ is generated. A contributor clicking "Edit page" has to land on the real file
      // in content/guides, or their change is overwritten by the next build.
      const text = g.raw.replace(/^---\r?\n/, `---\neditUrl: ${JSON.stringify(`${GUIDE_EDIT_BASE}/${slug}/${g.file}`)}\n`);
      writeFileSync(join(dir, 'guides', g.file), text);
    }
  }
  mod.guides = guides.map(({ name, title, order }) => ({ name, title, order }));

  // API reference
  if (mod.api.length) {
    const srcDir = join(CACHE, 'api', slug);
    rmSync(srcDir, { recursive: true, force: true });
    mkdirSync(srcDir, { recursive: true });
    for (const p of mod.api) {
      const text = readFile(repo.full_name, ref, p, paths);
      if (!text) throw new Error(`${repo.full_name}@${ref}: ${p} is in the tree but could not be read`);
      writeFileSync(join(srcDir, basename(p)), text);
    }
    // Every release of this mod, diffed, so each member can say which version it arrived in.
    const history = apiHistory(repo, slug);
    let historyPath = null;
    if (history) {
      historyPath = join(CACHE, 'history', slug, 'first-seen.json');
      writeFileSync(historyPath, JSON.stringify(history.firstSeen));
      mod.versions = history.versions.length;
    }

    mod.coverage = runApiDoc(srcDir, join(dir, 'api'), historyPath);

    // A page whose only entry is "this is where we started" costs a sidebar slot and answers nothing.
    if (history?.changes.some((c) => c.initial === undefined)) {
      writeFileSync(join(dir, 'api', 'changes.md'), changesPage(mod, history));
      mod.apiChanges = history.changes.length - 1;
    }

    // The machine-readable surface is data, not a page. It lives outside the content collection so the site
    // build never has to decide what to do with it, and so the MCP server can read every mod from one place.
    mkdirSync(join(GENERATED, 'api'), { recursive: true });
    renameSync(join(dir, 'api', 'api.json'), join(GENERATED, 'api', `${slug}.json`));

    writeFileSync(join(dir, 'api', 'index.md'), [
      '---',
      `title: ${yaml(mod.name + ' API')}`,
      'editUrl: false',
      `description: ${yaml(`Look up every public type and member of ${mod.name} ${mod.version}.`)}`,
      'sidebar:',
      '  order: 0',
      '---',
      '',
      consumeBlock(mod, ref),
      `Source: [\`${mod.api.join('`, `')}\`](${mod.html_url}/blob/${ref}/${mod.api[0]}) at \`${ref}\`.`,
      '',
    ].join('\n'));
  }

  // Changelog
  const changelog = readFile(repo.full_name, ref, 'CHANGELOG.md', paths);
  if (changelog) {
    const body = changelog.replace(/\r\n/g, '\n').replace(/^#\s+Changelog\s*\n/, '');
    writeFileSync(join(dir, 'changelog.md'), [
      '---',
      `title: ${yaml(mod.name + ' changelog')}`,
      'editUrl: false',
      `description: ${yaml(`Every released version of ${mod.name} and what changed in it.`)}`,
      'sidebar:',
      '  label: Changelog',
      '  order: 99',
      '---',
      '',
      absolutize(body, repo.full_name, ref),
      '',
    ].join('\n'));
    mod.changelog = true;
  }

  return mod;
}

function sidebarFor(mod) {
  const items = [{ label: 'Overview', link: `/mods/${mod.slug}/` }];
  if (mod.start) items.push({ label: 'Start here', link: mod.start.link });
  const rest = mod.guides.filter((g) => g.order !== 1);
  if (rest.length) {
    items.push({ label: 'Guides', items: rest.map((g) => ({ label: g.title, link: `/mods/${mod.slug}/guides/${g.name}/` })) });
  }
  if (mod.coverage) {
    items.push({ label: 'API reference', items: [{ autogenerate: { directory: `mods/${mod.slug}/api` } }] });
  }
  if (mod.changelog) items.push({ label: 'Changelog', link: `/mods/${mod.slug}/changelog/` });
  return { label: mod.name, collapsed: true, items };
}

// ---------------------------------------------------------------------------------------------------------------

const started = Date.now();
mkdirSync(OUT, { recursive: true });
mkdirSync(GENERATED, { recursive: true });

// One build up front so every per-mod run is a plain invocation instead of a rebuild.
execFileSync('dotnet', ['build', '-c', 'Release', '--nologo', '-v', 'q', APIDOC], { stdio: 'inherit' });

const repos = discover();
if (!repos.length) throw new Error(`no mod repo found in ${ORG}`);
console.log(`ingest: ${repos.length} repos`);

// `ScheduleOne-SnitchExample` demonstrates `ScheduleOne-Snitch`. The link between them is the name, and
// deriving it here means an example repo appears on its API page by existing, not by being listed.
const examples = new Map(
  repos.filter((r) => r.isExample ?? (r.topics ?? []).includes(EXAMPLE_TOPIC))
    .map((r) => [r.name.replace(/Example$/, ''), r.html_url]));

const mods = [];
for (const repo of repos) {
  const mod = buildMod(repo, examples);
  mods.push(mod);
  const api = mod.coverage
    ? `api ${mod.coverage.types}t/${mod.coverage.members}m ${Math.round((100 * mod.coverage.documented) / mod.coverage.total)}%`
    : 'no api';
  console.log(`  ${mod.name.padEnd(16)} ${String(mod.ref).padEnd(10)} ${api}`);
}

// One page listing everything, generated. The landing page used to carry a hand-kept card grid, which is
// the one thing this site promises not to have: a list of mods somebody has to remember to update.
const catalogue = (list, empty) => (list.length
  ? ['| Mod | What it does | Version |', '|---|---|---|',
    ...list.map((m) => `| [${m.name}](/mods/${m.slug}/) | ${DEPRECATED[m.slug] ? '**Deprecated.** ' : ''}${(m.description || '').replace(/\|/g, '\\|')} | ` +
      `${m.released ? `\`${m.version}\`` : 'unreleased'} |`), ''].join('\n')
  : `${empty}\n`);

// Mods a player installs for what they do in the game, although they also have an API or a modder guide. Without
// this list a player would have to look for RVRepairVan under "Libraries for modders".
const PLAYED = new Set(['based', 'clipwise', 'filterwise', 'hash', 'marcosbodyshop', 'rollin', 'rvrepairvan', 'tightbeam']);
// Shared source code without anything to install.
const SOURCE_ONLY = new Set(['stash']);

// A library is a mod other mods build on: it has an API reference, or a "Start here" guide for modders (L10n
// ships no API file, but its first guide is how to adopt it).
const isSample = (m) => m.isExample || SOURCE_ONLY.has(m.slug);
const isLibrary = (m) => !isSample(m) && !PLAYED.has(m.slug) && (m.coverage || m.start);
const libraries = mods.filter(isLibrary);
const players = mods.filter((m) => !isSample(m) && !isLibrary(m));
const samples = mods.filter(isSample);
const playedWithApi = players.filter((m) => m.coverage);

writeFileSync(join(OUT, '..', 'mods.md'), [
  '---',
  'title: All mods',
  'description: Every DooDesch Schedule I mod, what it does and its current version.',
  'editUrl: false',
  'sidebar:',
  '  order: 2',
  '---',
  '',
  'Pick a mod to see what it does and how to install it. [Install mods](/install/) covers MelonLoader.',
  '',
  '## Mods you install to play',
  '',
  catalogue(players, 'None.'),
  '## Libraries for modders',
  '',
  'Other mods build on these. [What do you want to build?](/build/) shows which one fits your task.',
  '',
  catalogue(libraries, 'None.'),
  `These mods from the first list have an API too: ${playedWithApi.map((m) => `[${m.name}](/mods/${m.slug}/api/)`).join(', ')}.`,
  '',
  '## Example projects',
  '',
  'Source code to read. You do not install these.',
  '',
  catalogue(samples, 'None.'),
].join('\n'));

// Three groups, so a modder sees the libraries without scrolling past every player mod.
const withApi = mods.filter((m) => m.coverage);
writeFileSync(join(GENERATED, 'sidebar.json'), JSON.stringify({
  libraries: libraries.map(sidebarFor),
  mods: players.map(sidebarFor),
  examples: samples.map(sidebarFor),
}, null, 2));
writeFileSync(join(GENERATED, 'ingest.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), org: ORG, topic: TOPIC, mods }, null, 2));

const current = new Set(mods.map((m) => `${m.repo}@${m.ref}`));
for (const key of ONLY.length ? [] : Object.keys(CORRECTIONS)) {
  if (!current.has(key)) console.warn(`  warning: CORRECTIONS for ${key} no longer apply, delete the entry`);
}

console.log(`ingest: ${mods.length} mods, ${withApi.length} with an API reference, ${((Date.now() - started) / 1000).toFixed(1)}s`);
