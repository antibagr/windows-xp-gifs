import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const zone = 'rudiemeant.com';
const host = 'xp.rudiemeant.com';
const project = 'windows-xp-gifs';
const branch = 'main';

async function api(action, path, body) {
  const response = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  }).catch(() => { throw new Error(`${action} failed to reach Cloudflare.`); });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.success) {
    const codes = data?.errors?.map(e => e.code).filter(Number.isInteger).join(', ');
    throw new Error(`${action} failed (HTTP ${response.status}${codes ? `, Cloudflare ${codes}` : ''}).`);
  }
  return data;
}

async function publish() {
  const test = spawnSync(process.execPath, ['--test', 'test/site.test.mjs'], { cwd:root, stdio:'inherit' });
  if (test.status !== 0) throw new Error('Site checks failed. Stopping before deployment.');
  if (!process.env.CLOUDFLARE_API_TOKEN && existsSync(`${root}.env`)) process.loadEnvFile(`${root}.env`);
  if (!process.env.CLOUDFLARE_API_TOKEN) throw new Error('Set CLOUDFLARE_API_TOKEN before publishing.');
  if (!existsSync(`${root}public/index.html`)) throw new Error('Missing public/index.html.');

  const local = `${root}node_modules/.bin/wrangler`;
  const wrangler = existsSync(local) ? local : 'wrangler';
  if (spawnSync(wrangler, ['--version'], { stdio: 'ignore' }).status !== 0) throw new Error('Install Wrangler before publishing.');
  const { result: zones } = await api('Zone lookup', `/zones?name=${zone}`);
  const [site] = zones;
  if (zones.length !== 1 || site.name !== zone || site.status !== 'active' || !site.id || !site.account?.id) {
    throw new Error(`Expected one active ${zone} zone with an account.`);
  }
  const projects = `/accounts/${site.account.id}/pages/projects`;
  const records = `/zones/${site.id}/dns_records`;
  let target;
  for (let page = 1; ; page++) {
    const { result, result_info } = await api('Pages project lookup', `${projects}?page=${page}`);
    for (const item of result) {
      if (item.name === project) target = item;
      else if (item.domains?.includes(host)) throw new Error(`${host} belongs to another Pages project.`);
    }
    if (!(page < result_info?.total_pages)) break;
  }
  const { result: dns } = await api('DNS lookup', `${records}?name=${host}`);
  if (dns.length && (dns.length !== 1 || dns[0].name !== host || dns[0].type !== 'CNAME' ||
      !dns[0].proxied || !target || dns[0].content !== target.subdomain)) {
    throw new Error(`Conflicting DNS at ${host}. Existing records were left untouched.`);
  }
  if (!target) {
    target = (await api('Pages project creation', projects, { name: project, production_branch: branch })).result;
  }
  if (target.name !== project || target.production_branch !== branch || target.source?.type ||
      !/^windows-xp-gifs(?:-[a-z0-9]+)?\.pages\.dev$/.test(target.subdomain) ||
      target.domains?.some(name => name !== host && name !== target.subdomain)) {
    throw new Error('Unexpected Pages project, production branch, source or domain. Deployment stopped.');
  }

  console.log(`Deploying public/ to ${project} on ${branch}.`);
  const run = spawnSync(wrangler, [
    'pages', 'deploy', 'public/', '--project-name', project, '--branch', branch,
  ], {
    cwd: root,
    env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: site.account.id },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (run.error?.code === 'ENOENT') throw new Error('Install Wrangler before publishing.');
  if (run.status !== 0) {
    const code = `${run.stdout} ${run.stderr}`.match(/\[code: (\d+)\]/i)?.[1];
    throw new Error(`Wrangler deployment failed (exit ${run.status ?? 'unknown'}${code ? `, Cloudflare ${code}` : ''}).`);
  }
  if (!target.domains?.includes(host)) {
    await api('Custom domain registration', `${projects}/${project}/domains`, { name: host });
  }
  if (!dns.length) {
    const { result: current } = await api('DNS recheck', `${records}?name=${host}`);
    if (!current.length) {
      await api('CNAME creation', records, { type: 'CNAME', name: host, content: target.subdomain, proxied: true });
    } else if (current.length !== 1 || current[0].type !== 'CNAME' || current[0].content !== target.subdomain) {
      throw new Error('DNS changed during deployment. Left the existing records untouched.');
    }
  }
  console.log(`Deployed. DNS and certificate activation for https://${host}/ may take a few minutes.`);
}

publish().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
