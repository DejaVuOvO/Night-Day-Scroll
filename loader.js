/* Night Scroll · Palette 加载器
 * 每次打开酒馆先问 GitHub「palette.js 最新是哪一版」，再从 jsDelivr 加载那一版。
 * 按版本号（commit）加载，所以不会被 CDN 缓存卡在旧版本上。
 * 这个文件基本不用改：以后更新 Palette，只要在仓库里换掉 palette.js。
 */
const REPO = 'DejaVuOvO/Night-Day-Scroll';
const BRANCH = 'main';
const FILE = 'palette.js';
const API = 'https://api.github.com';
const HOSTS = ['https://testingcf.jsdelivr.net', 'https://fastly.jsdelivr.net', 'https://cdn.jsdelivr.net', 'https://gcore.jsdelivr.net'];
const SHA_KEY = 'nightscroll.palette.sha';
const P = (window.parent && window.parent !== window) ? window.parent : window;

function store(key, value) {
    try {
        if (value === undefined) return P.localStorage.getItem(key);
        P.localStorage.setItem(key, value);
    } catch (e) { /* 存不了就算了 */ }
    return null;
}

async function get(url, ms, opts) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), ms);
    try {
        return await fetch(url, Object.assign({ signal: ctl.signal }, opts));
    } finally {
        clearTimeout(timer);
    }
}

// 1. 问 GitHub 最新的 commit；连不上就用上次记下的，再不行就用 main
async function latestRef() {
    try {
        const r = await get(`${API}/repos/${REPO}/commits/${BRANCH}`, 5000, {
            headers: { Accept: 'application/vnd.github.sha' },
            cache: 'no-store',
        });
        if (r.ok) {
            const sha = (await r.text()).trim();
            if (/^[0-9a-f]{40}$/.test(sha)) {
                store(SHA_KEY, sha);
                return sha;
            }
        }
    } catch (e) { /* GitHub 暂时连不上 */ }
    return store(SHA_KEY) || BRANCH;
}

// 2. 依次试几个 jsDelivr 镜像，哪个先拿到就用哪个
async function download(ref) {
    for (const host of HOSTS) {
        try {
            const r = await get(`${host}/gh/${REPO}@${ref}/${FILE}`, 10000, { cache: ref === BRANCH ? 'no-cache' : 'default' });
            if (r.ok) {
                const code = await r.text();
                if (code.length > 1000) return code;
            }
        } catch (e) { /* 换下一个镜像 */ }
    }
    return null;
}

// 3. 运行下载到的代码
(async () => {
    const ref = await latestRef();
    const code = await download(ref);
    let broken = false;
    try {
        if (code) {
            broken = true; // 代码拿到了还出错，就是代码本身的问题
            const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
            try {
                await import(url);
            } finally {
                URL.revokeObjectURL(url);
            }
        } else {
            await import(`${HOSTS[0]}/gh/${REPO}@${ref}/${FILE}`);
        }
        console.info(`[Palette] 已加载 ${ref === BRANCH ? BRANCH : ref.slice(0, 7)}`);
    } catch (e) {
        console.error('[Palette] 加载失败', e);
        const msg = broken
            ? 'Palette 这一版出错了，请把这条提示截图发给作者'
            : 'Palette 没加载上：网络连不上 jsDelivr，等会儿刷新酒馆再试';
        try {
            if (P.toastr) P.toastr.error(msg, 'Palette');
        } catch (err) { /* 没有提示条就算了 */ }
    }
})();
