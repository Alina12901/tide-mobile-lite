const repo = 'Alina12901/tide-mobile-lite';
const raw = `https://raw.githubusercontent.com/${repo}/main/manifest.json`;
const sources = [raw, `https://ghproxy.net/${raw}`, `https://cdn.jsdelivr.net/gh/${repo}@main/manifest.json`];
const localManifest = new URL('./manifest.json', import.meta.url);
const cacheKey = 'tide-release-check-v3:' + localManifest.pathname;
let pending;

async function readVersion(url) {
    const response = await fetch(url, {
        cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(6500),
    });
    if (!response.ok) throw Error('版本信息暂时不可用');
    const {version, homePage} = await response.json();
    if (homePage !== `https://github.com/${repo}` || typeof version !== 'string' || !/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(version)) throw Error('版本信息无效');
    return version;
}

function compare(a, b) {
    const left = a.split('.').map(Number), right = b.split('.').map(Number);
    return left[0]-right[0] || left[1]-right[1] || left[2]-right[2];
}

async function probe(context, manual) {
    const installed = await readVersion(localManifest);
    let cached;
    try { cached = JSON.parse(context.accountStorage.getItem(cacheKey)); } catch { /* First check. */ }
    if (!manual && cached?.installed === installed && Date.now()-cached.time < 4*3600000) return cached;
    const results = await Promise.allSettled(sources.map(readVersion));
    const versions = results.filter(r=>r.status==='fulfilled').map(r=>r.value);
    if (!versions.length) throw Error('暂时无法连接版本查询服务，请稍后重试。');
    // A slower mirror may still serve an earlier release. Preserve newer verified results.
    if (cached?.version) versions.push(cached.version);
    const version = versions.sort(compare).at(-1);
    const difference = compare(version, installed);
    const state = {version, installed, time:Date.now(), available:difference>0,
        message:difference>0 ? `有新版 ${version}（当前 ${installed}），请到酒馆扩展管理中更新。` : difference===0 ? `已是最新版 ${installed}。` : `当前版本 ${installed}，查询线路还在同步，请稍后再查。`};
    if (difference>=0) context.accountStorage.setItem(cacheKey, JSON.stringify(state));
    return state;
}

export function checkTideUpdate(context, manual=false) {
    if (!manual && pending) return pending;
    if (manual && pending?.manual) return pending;
    const request = probe(context, manual).finally(()=>{if(pending===request) pending=null});
    request.manual = manual;
    pending = request;
    return request;
}
