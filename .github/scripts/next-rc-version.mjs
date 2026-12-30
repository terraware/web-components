import { execFileSync } from 'child_process';
import { readFileSync } from 'fs';

const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));

const match = /^(\d+)\.(\d+)\.(\d+)(?:-(.+))?$/.exec(pkg.version);
if (!match) {
  throw new Error(`Unsupported package.json version: ${pkg.version}`);
}

const [, major, minor, patch, prerelease] = match;
const base = prerelease ? `${major}.${minor}.${patch}` : `${major}.${minor}.${Number(patch) + 1}`;
const rcPattern = new RegExp(`^${base.replaceAll('.', '\\.')}-rc\\.(\\d+)$`);

let maxRc = -1;
const recordRc = (candidate) => {
  const rcMatch = rcPattern.exec(candidate);
  if (rcMatch) {
    maxRc = Math.max(maxRc, Number(rcMatch[1]));
  }
};

const npmOutput = execFileSync('npm', ['view', pkg.name, 'versions', '--json'], { encoding: 'utf8' });
const publishedVersions = JSON.parse(npmOutput);
for (const version of Array.isArray(publishedVersions) ? publishedVersions : [publishedVersions]) {
  recordRc(version);
}

const tagOutput = execFileSync('git', ['ls-remote', '--tags', 'origin', `refs/tags/v${base}-rc.*`], {
  encoding: 'utf8',
});
for (const line of tagOutput.split('\n')) {
  const ref = line.split('\t')[1];
  if (ref && !ref.endsWith('^{}')) {
    recordRc(ref.replace(/^refs\/tags\/v/, ''));
  }
}

process.stdout.write(`${base}-rc.${maxRc + 1}\n`);
