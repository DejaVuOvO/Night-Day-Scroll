/* Palette v1.4.2
 * 配合「Night Scroll」夜间版 /「Day Scroll」日间版主题使用：点输入栏左边的魔棒 → Palette
 * · 拖滑块、选颜色、打字，改动马上生效
 * · 设置存在酒馆服务器上，同一个酒馆账号的手机、电脑共用一份
 * · 引用样式的 5 个预设各自记住你的改动，切走再切回来还是你调过的样子
 * · 「下载主题」：把现在的样子打包成一个主题文件，在 用户设置 → 主题 里导入就能用
 * · 日间版、夜间版的颜色和引用样式各记一份，切主题不会互相串色；文字、字号、字体这些两边共用
 * · 「存进 Palette」：直接在自定义 CSS 里改过的地方，更新主题前点一下就不会丢
 * · 关掉这个脚本 = 撤销 Palette 里的所有改动，回到主题本身的样子
 */
(function () {
    'use strict';

    const P = (window.parent && window.parent !== window) ? window.parent : window;
    const VERSION = '1.4.2';

    // 同时开着两份 Palette（比如旧的整段代码版 + 新的自动更新版）时，只让先启动的那份工作
    const other = P.__nightScrollPalette;
    if (other && other !== window && !other.closed) {
        console.warn('[Palette] 已经有一个 Palette 在运行，这一份不启动。请在酒馆助手里关掉多余的那个。');
        try { if (P.toastr) P.toastr.warning('开着两个 Palette，请在酒馆助手里关掉旧的那个', 'Palette'); } catch (e) { /* 没有提示条就算了 */ }
        return;
    }
    P.__nightScrollPalette = window;
    const D = P.document;
    const KEY = 'nightscroll.palette.v1';
    const OLD_KEY = 'nightfeed.tuner.v1';
    const ID = { vars: 'nsp-vars', ui: 'nsp-ui', menu: 'nsp-menu', sheet: 'nsp-sheet' };

    /* ---------------- 引用样式的预设（每个预设各自记住你的改动） ---------------- */
    const ICE_IDS = ['qTint', 'qBg', 'qEdge', 'qShade', 'qGlow', 'qLine', 'qRadius', 'qPad'];
    const ICE_PRESETS = [
        ['默认', {}],
        ['深色磨砂', { qTint: '#ffffff', qBg: 13, qEdge: 0, qShade: false, qGlow: 0, qLine: 'none', qPad: true },
            { qTint: '#000000', qBg: 7, qEdge: 0, qShade: false, qGlow: 0, qLine: 'none', qPad: true }, '灰调磨砂'],
        ['波浪线', { qBg: 0, qEdge: 0, qShade: false, qGlow: 0, qLine: 'underline wavy', qPad: false }],
        ['只发光', { qBg: 0, qEdge: 0, qShade: false, qGlow: 70, qLine: 'none', qPad: false }],
        ['纯文字', { qBg: 0, qEdge: 0, qShade: false, qGlow: 0, qLine: 'none', qPad: false }],
    ];

    /* ---------------- 存档：这台设备上一份，酒馆服务器上一份（多设备同步用） ---------------- */
    const SYNC_FILE = 'nightscroll-palette.json';
    function load() {
        let o = {};
        try {
            o = JSON.parse(P.localStorage.getItem(KEY) || P.localStorage.getItem(OLD_KEY) || '{}') || {};
        } catch (e) {
            o = {};
        }
        return normalize(o);
    }
    function normalize(o) {
        o = (o && typeof o === 'object') ? o : {};
        const v = (o.v && typeof o.v === 'object') ? o.v : {};
        let ice = o.ice;
        if (!ice || typeof ice.cur !== 'number' || !ice.saved || typeof ice.saved !== 'object') {
            // 旧版存档：看看现在的样子最像哪个预设，就把它记在那个预设名下
            ice = { cur: 0, saved: {} };
            const picked = {};
            ICE_IDS.forEach(id => { if (id in v) picked[id] = v[id]; });
            if (Object.keys(picked).length) {
                const hit = ICE_PRESETS.findIndex((p, i) => i > 0 && Object.keys(p[1]).every(k => picked[k] === p[1][k]));
                ice.cur = hit > 0 ? hit : 0;
                ice.saved[ice.cur] = picked;
            }
        }
        // 日间版自己的一份（颜色、引用样式）；夜间版的仍然放在 v / ice 里，和旧版存档兼容
        const d = (o.d && typeof o.d === 'object') ? o.d : {};
        const dv = (d.v && typeof d.v === 'object') ? d.v : {};
        let dice = d.ice;
        if (!dice || typeof dice.cur !== 'number' || !dice.saved || typeof dice.saved !== 'object') dice = { cur: 0, saved: {} };
        // v1.4 起头像外圈也日夜各存一份；以前选过的外圈，日间版先沿用（只做这一次）
        if (!o.r14 && ('ring' in v) && !('ring' in dv)) dv.ring = v.ring;
        return { v, strip: o.strip !== false, ice, d: { v: dv, ice: dice }, t: +o.t || 0, r14: 1 };
    }
    function saveLocal() {
        try { P.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 存不了就算了 */ }
    }
    const state = load();

    /* ---------------- 小工具 ---------------- */
    function cssStr(s) {
        s = String(s ?? '');
        if (!s.trim()) return 'none';
        return '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, '\\A ') + '"';
    }
    function parseStr(v) {
        v = String(v ?? '').trim();
        if (!v || v === 'none') return '';
        const q = v[0];
        if ((q === '"' || q === "'") && v[v.length - 1] === q) v = v.slice(1, -1);
        return v.replace(/\\A ?/gi, '\n').replace(/\\(.)/g, '$1');
    }
    function toHex(color) {
        const el = D.createElement('span');
        el.style.color = '#000';
        el.style.color = color;
        el.style.display = 'none';
        D.body.appendChild(el);
        const c = P.getComputedStyle(el).color;
        el.remove();
        const m = c.match(/[\d.]+/g);
        if (!m || m.length < 3) return '#ffffff';
        return '#' + m.slice(0, 3).map(n => Math.round(+n).toString(16).padStart(2, '0')).join('');
    }
    function luminance(hex) {
        const n = parseInt(hex.slice(1), 16);
        const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(x => {
            x /= 255;
            return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
    }
    function pct(v, dflt) {
        v = String(v ?? '').trim();
        if (!v || v === 'none' || v === 'transparent') return 0;
        const m = v.match(/(\d+(?:\.\d+)?)%/);
        return m ? +m[1] : dflt;
    }
    function el(tag, attrs, html) {
        const e = D.createElement(tag);
        for (const k in (attrs || {})) {
            if (k === 'class') e.className = attrs[k];
            else e.setAttribute(k, attrs[k]);
        }
        if (html != null) e.innerHTML = html;
        return e;
    }
    function esc(s) {
        return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    }

    /* ---------------- 可调的项目 ---------------- */
    const SHADE = 'inset 0 1px 0 rgba(255, 255, 255, .22), inset 0 -1px 0 rgba(0, 0, 0, .18), 0 2px 10px -3px color-mix(in srgb, var(--nf-q-tint) 45%, transparent)';
    const SHADE_DAY = 'inset 0 1px 0 rgba(255, 255, 255, .75), 0 1px 4px -1px color-mix(in srgb, var(--nf-q-tint) 30%, transparent)';
    const RINGS = [
        ['银灰（默认）', 'linear-gradient(135deg, #f5f5f7 0%, #8e8e93 55%, #3a3a3c 100%)'],
        ['冰蓝', 'linear-gradient(135deg, #f4f8ff 0%, #bed2ff 50%, #5b6f9c 100%)'],
        ['晚霞', 'linear-gradient(45deg, #ffd27a 0%, #ff9a6b 50%, #ff6b8b 100%)'],
        ['纯白', '#f5f5f7'],
        ['自选颜色', 'custom'],
        ['不要外圈', 'transparent'],
    ];
    // 自选颜色：渐变和冰蓝、银灰同一个强度（左上几乎白、右下压暗）；关掉渐变 = 纯色
    function mixHex(hex, to, t) {
        const n = parseInt(hex.slice(1), 16);
        return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255]
            .map(x => Math.round(x + (to - x) * t).toString(16).padStart(2, '0')).join('');
    }
    function ringCss(hex, grad) {
        hex = /^#[0-9a-f]{6}$/i.test(String(hex)) ? String(hex).toLowerCase() : '#ff8fb1';
        if (grad === false) return hex;
        return `linear-gradient(135deg, ${mixHex(hex, 255, 0.85)} 0%, ${hex} 50%, ${mixHex(hex, 0, 0.5)} 100%)`;
    }
    /* 头像外圈改成画在头像外面一层（::after），圈和头像之间的缝是透明的，露出卡片本身的颜色
       k：0 = 不要外圈（头像占满）· 1 = 外圈贴着头像 · 2 = 外圈 + 缝（缝和外圈一样宽） */
    const RING_SPOTS = [
        ['#chat .mes .mesAvatarWrapper .avatar', '3px'],
        ['#avatar_div_div.avatar', '3px'],
        ['#HotSwapWrapper .avatar', '2px'],
        ['body:not(.charListGrid) #rm_print_characters_block .avatar', '2px'],
        ['#user_avatar_block:not(.gridView) .avatar-container .avatar', '2px'],
    ];
    function ringBlock(k) {
        const all = suffix => RING_SPOTS.map(s => s[0] + suffix).join(',\n');
        let css = `/* 头像外圈（Palette）：缝是透明的 */\n${all('')} {\n    position: relative;\n    background: none !important;\n}\n`;
        RING_SPOTS.forEach(([s, w]) => { css += `${s} {\n    --nf-rw: ${w};\n    padding: calc(${w} * ${k}) !important;\n}\n`; });
        css += `${all(' img')},\n#avatar_load_preview {\n    border: 0 !important;\n}\n`;
        css += k === 0 ? `${all('::after')} {\n    content: none;\n}` : `${all('::after')} {
    content: "";
    position: absolute;
    inset: 0;
    padding: var(--nf-rw);
    border-radius: 50%;
    background: var(--nf-ring);
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
    -webkit-mask-composite: xor;
    mask-composite: exclude;
    pointer-events: none;
}
#user_avatar_block:not(.gridView) .avatar-container:not(.selected) .avatar::after {
    background: rgba(var(--nf-ov, 255, 255, 255), .15);
}`;
        return css;
    }
    // 输入框跟着正文走：字体跟全局字体（包括别的脚本改的 body 字体），字号跟「正文字号」
    const INPUT_CSS = `/* 输入框（Palette）：字体、字号跟着正文 */
#send_textarea,
#send_form:has(#send_textarea:placeholder-shown) #leftSendForm::after {
    font-family: inherit;
    font-size: var(--nf-text-size, 15px);
}
/* 小把手、头像气泡（Palette）：开头、中间的空格原样留着（颜文字才对得齐） */
#top-bar::before,
#chat .mes .mesAvatarWrapper::before {
    white-space: pre;
}`;
    // 头像气泡跟着楼层卡片的玻璃走：气泡是半透明的一层，卡片变透明、变色，它也跟着变
    function bubbleBlock() {
        const over = isDay() ? 'rgba(255, 255, 255, calc(.9 - .5 * var(--nf-liquid, 0)))' : 'rgba(255, 255, 255, .15)';
        const blur = cur('cardGlass') === false ? '' : `
    -webkit-backdrop-filter: blur(10px) saturate(var(--nf-g-sat, 1.2));
    backdrop-filter: blur(10px) saturate(var(--nf-g-sat, 1.2));`;
        return `/* 头像气泡（Palette）：跟着楼层卡片的玻璃走 */
#chat .mes .mesAvatarWrapper::before {
    background: var(--nf-g-sheen, none), linear-gradient(${over}, ${over}) !important;${blur}
}`;
    }
    const GROUPS = [
        ['glass', '质感 & 背景'],
        ['top', '顶栏'],
        ['color', '颜色'],
        ['ice', '引用样式'],
        ['profile', '楼层资料'],
        ['text', '正文 · 思考框 · 设置页'],
        ['font', '字体'],
        ['misc', '其他'],
    ];
    const C = [
        { g: 'glass', id: 'liquid', label: '玻璃质感', hint: '左 毛玻璃 · 右 液态玻璃', v: '--nf-liquid', t: 'range', min: 0, max: 1, step: 0.05, d: 0 },
        { g: 'glass', id: 'bgBlur', label: '背景图模糊', v: '--nf-bg-blur', t: 'range', min: 0, max: 30, step: 1, unit: 'px', d: 6 },
        { g: 'glass', id: 'bgBright', label: '背景图亮度', labelDay: '背景图浓度', hintDay: '0 = 纯白 · 1 = 原图', v: '--nf-bg-bright', t: 'range', min: 0, max: 1, step: 0.05, d: 0.55, dd: 0.5, m: 1 },
        { g: 'glass', id: 'glassBlur', label: '磨砂强度', v: '--nf-glass-blur', t: 'range', min: 0, max: 48, step: 1, unit: 'px', d: 24 },
        { g: 'glass', id: 'cardGlass', label: '楼层卡片也磨砂', hint: '手机卡顿就关掉', v: '--nf-card-glass', t: 'toggle', on: '1', off: '0', d: true },

        { g: 'top', id: 'topHide', label: '顶栏自动隐藏', v: '--nf-topbar-hide', t: 'toggle', on: '1', off: '0', d: true },
        { g: 'top', id: 'handleText', label: '小把手上的字', hint: '比如 · MENU · 或 🌙，空着就不显示', v: '--nf-handle-text', t: 'text', d: '' },
        { g: 'top', id: 'handleBar', label: '小把手的横条', hint: '换成字以后一般关掉', v: '--nf-handle-bar', t: 'toggle', on: '1', off: '0', d: true },

        { g: 'color', id: 'bodyColor', label: '正文字色', hint: '↺ = 跟回酒馆主题颜色里的「正文文本」', v: '--nf-body-color', t: 'color', d: '#f5f5f5', dd: '#262626', m: 1 },
        { g: 'color', id: 'qColor', label: '“引用” 字色', hint: '↺ = 跟回「引用文本」', v: '--nf-q-color', t: 'color', d: '#bed2ff', dd: '#3d5a99', m: 1 },
        { g: 'color', id: 'emColor', label: '*心声* 字色', hint: '↺ = 跟回「斜体文本」', v: '--nf-em-color', t: 'color', d: '#a8a8a8', dd: '#7c7c80', m: 1 },
        { g: 'color', id: 'emStyle', label: '心声用斜体', v: '--nf-em-style', t: 'toggle', on: 'italic', off: 'normal', d: true },
        { g: 'color', id: 'accent', label: '主题色', hint: '圆按钮、开关、高亮；↺ = 跟引用字同色', v: '--nf-accent', t: 'color', d: '#bed2ff', dd: '#3d5a99', m: 1 },

        { g: 'ice', id: 'qTint', label: '底块颜色', hint: '↺ = 跟引用字同色', v: '--nf-q-tint', t: 'color', d: '#bed2ff', dd: '#3d5a99', m: 1 },
        { g: 'ice', id: 'qBg', label: '底色浓度', v: '--nf-q-bg', t: 'range', min: 0, max: 60, step: 1, unit: '%', d: 20, dd: 14, m: 1,
          css: x => +x === 0 ? 'none' : `linear-gradient(180deg, color-mix(in srgb, var(--nf-q-tint) ${x}%, transparent), color-mix(in srgb, var(--nf-q-tint) ${Math.round(x * 0.35)}%, transparent))`,
          parse: v => pct(v, 20) },
        { g: 'ice', id: 'qEdge', label: '边框', v: '--nf-q-edge', t: 'range', min: 0, max: 80, step: 1, unit: '%', d: 32, dd: 24, m: 1,
          css: x => +x === 0 ? 'transparent' : `color-mix(in srgb, var(--nf-q-tint) ${x}%, transparent)`,
          parse: v => pct(v, 32) },
        { g: 'ice', id: 'qShade', label: '高光和阴影', v: '--nf-q-shade', t: 'toggle', on: SHADE, onDay: SHADE_DAY, off: 'none', d: true, m: 1,
          parse: v => String(v).trim() !== 'none' },
        { g: 'ice', id: 'qGlow', label: '字发光', v: '--nf-q-glow', t: 'range', min: 0, max: 100, step: 1, unit: '%', d: 40, dd: 0, m: 1,
          css: x => +x === 0 ? 'none' : `0 0 9px color-mix(in srgb, var(--nf-q-color) ${x}%, transparent)`,
          parse: v => pct(v, 40) },
        { g: 'ice', id: 'qLine', label: '下划线', v: '--nf-q-line', t: 'select', d: 'none', m: 1,
          options: [['不要', 'none'], ['直线', 'underline'], ['波浪线', 'underline wavy'], ['虚线', 'underline dashed'], ['点点', 'underline dotted']] },
        { g: 'ice', id: 'qRadius', label: '圆角', v: '--nf-q-radius', t: 'range', min: 0, max: 14, step: 1, unit: 'px', d: 7, m: 1 },
        { g: 'ice', id: 'qPad', label: '留边', hint: '只要下划线 / 发光时可以关掉', v: '--nf-q-pad', t: 'toggle', on: '1px 5px', off: '0', d: true, m: 1,
          parse: v => String(v).trim() !== '0' && String(v).trim() !== '0px' },

        { g: 'profile', id: 'charPronoun', label: 'char 人称代词', v: '--nf-char-pronoun', t: 'text', d: 'she/her' },
        { g: 'profile', id: 'charBio', label: 'char 个性签名', v: '--nf-char-bio', t: 'textarea', d: '今天也在等你回消息。' },
        { g: 'profile', id: 'charNote', label: 'char 头像气泡', v: '--nf-char-note', t: 'text', d: '🌙' },
        { g: 'profile', id: 'userPronoun', label: 'user 人称代词', v: '--nf-user-pronoun', t: 'text', d: '' },
        { g: 'profile', id: 'userBio', label: 'user 个性签名', v: '--nf-user-bio', t: 'textarea', d: '' },
        { g: 'profile', id: 'userNote', label: 'user 头像气泡', v: '--nf-user-note', t: 'text', d: '(｡•́︿•̀｡)' },
        { g: 'profile', id: 'lPosts', label: '楼层数下面的字', v: '--nf-label-posts', t: 'text', d: '篇帖子' },
        { g: 'profile', id: 'lFollowing', label: '思考时间下面的字', v: '--nf-label-following', t: 'text', d: '关注' },
        { g: 'profile', id: 'lFollowers', label: 'token 数下面的字', v: '--nf-label-followers', t: 'text', d: '位粉丝' },
        { g: 'profile', id: 'lLayout', label: '这三行字放在数字', v: '--nf-label-layout', t: 'select', d: 'block', options: [['下面', 'block'], ['右边', 'inline']] },
        { g: 'profile', id: 'avatar', label: '头像大小', v: '--nf-avatar', t: 'range', min: 44, max: 96, step: 1, unit: 'px', d: 64 },
        { g: 'profile', id: 'ring', label: '头像外圈', v: '--nf-ring', t: 'select', d: RINGS[0][1], options: RINGS, m: 1,
          css: x => x === 'custom' ? ringCss(cur('ringColor'), cur('ringGrad')) : String(x) },
        { g: 'profile', id: 'ringColor', label: '外圈颜色', v: '--nf-ring-color', t: 'color', d: '#ff8fb1', m: 1,
          showIf: () => cur('ring') === 'custom' },
        { g: 'profile', id: 'ringGrad', label: '外圈渐变', hint: '关掉 = 纯色', v: '--nf-ring-grad', t: 'toggle', on: '1', off: '0', d: true, m: 1,
          showIf: () => cur('ring') === 'custom' },
        { g: 'profile', id: 'ringGap', label: '外圈和头像之间留缝', hint: '关掉 = 外圈贴着头像，头像大一圈', v: '--nf-ring-gap', t: 'toggle', on: '1', off: '0', d: true,
          showIf: () => cur('ring') !== 'transparent' },

        { g: 'text', id: 'textSize', label: '正文字号', hint: '输入框的字也跟着变', v: '--nf-text-size', t: 'range', min: 12, max: 22, step: 0.5, unit: 'px', d: 15 },
        { g: 'text', id: 'thinkH', label: '思考框高度', v: '--nf-think-h', t: 'range', min: 120, max: 520, step: 10, unit: 'px', d: 220 },
        { g: 'text', id: 'placeholder', label: '输入框提示字', v: '--nf-placeholder', t: 'text', d: 'Message...' },
        { g: 'text', id: 'panelText', label: '设置页字号', hint: '顶栏点开的那些面板', v: '--nf-panel-text', t: 'range', min: 10, max: 16, step: 0.5, unit: 'px', d: 11.5 },

        { g: 'font', id: 'font', label: '全局字体', hint: '填字体名，比如 "Songti SC", serif；空着 = 默认', v: '--nf-font', t: 'raw', d: '' },
        { g: 'font', id: 'qFont', label: '引用字体', v: '--nf-q-font', t: 'raw', d: '' },
        { g: 'font', id: 'emFont', label: '心声字体', v: '--nf-em-font', t: 'raw', d: '' },
    ];

    /* ---------------- 日间 / 夜间：看当前主题 CSS 里的 --nf-mode ---------------- */
    function detectMode() {
        const m = P.getComputedStyle(D.documentElement).getPropertyValue('--nf-mode').trim().replace(/['"]/g, '');
        return m === 'day' ? 'day' : 'night';
    }
    let mode = detectMode();
    const isDay = () => mode === 'day';
    // 现在用的是不是 Night / Day Scroll（各个版本都有 --nf-text，Palette 自己不写它）；换成别的主题时不动它的头像
    const isScroll = () => !!P.getComputedStyle(D.documentElement).getPropertyValue('--nf-text').trim();
    let scroll = isScroll();
    const ctl = id => C.find(x => x.id === id);
    // 带 m 的项目（颜色、引用样式、背景浓度）日间 / 夜间各存一份；其余两边共用
    const bag = c => (c && c.m && isDay()) ? state.d.v : state.v;
    const iceSt = () => (isDay() ? state.d.ice : state.ice);
    const labelOf = c => (isDay() && c.labelDay) || c.label;
    const hintOf = c => (isDay() && c.hintDay) || c.hint;
    const presetVals = i => (isDay() && ICE_PRESETS[i][2]) || ICE_PRESETS[i][1];
    const presetName = i => (isDay() && ICE_PRESETS[i][3]) || ICE_PRESETS[i][0];

    function cssValue(c, x) {
        if (c.css) return c.css(x);
        switch (c.t) {
            case 'range': return x + (c.unit && c.unit !== '%' ? c.unit : '');
            case 'toggle': return x ? ((isDay() && c.onDay) || c.on) : c.off;
            case 'text':
            case 'textarea': return cssStr(x);
            case 'raw': return String(x).trim();
            default: return String(x);
        }
    }

    /* 主题本身（不算 Palette）的值，用来显示初始状态和「↺」 */
    let base = {};
    function readBase() {
        const st = D.getElementById(ID.vars);
        if (st) st.disabled = true;
        const cs = P.getComputedStyle(D.documentElement);
        base = {};
        for (const c of C) {
            const raw = cs.getPropertyValue(c.v);
            let x;
            if (c.parse) x = c.parse(raw);
            else if (c.t === 'range') { x = parseFloat(raw); if (isNaN(x)) x = (isDay() && c.dd != null) ? c.dd : c.d; }
            else if (c.t === 'toggle') x = raw.trim() === '' ? c.d : raw.trim() === ((isDay() && c.onDay) || c.on);
            else if (c.t === 'text' || c.t === 'textarea') x = raw.trim() === '' ? c.d : parseStr(raw);
            else if (c.t === 'color') x = raw.trim() ? toHex(raw.trim()) : ((isDay() && c.dd) || c.d);
            else if (c.t === 'select') {
                const r = raw.trim().replace(/\s+/g, ' ');
                const hit = c.options.find(o => o[1].replace(/\s+/g, ' ') === r);
                x = hit ? hit[1] : (r || c.d);
            } else if (c.t === 'raw') x = '';
            base[c.id] = x;
        }
        if (st) st.disabled = false;
    }
    const cur = id => { const b = bag(ctl(id)); return id in b ? b[id] : base[id]; };

    /* ---------------- 把改动写进页面 ---------------- */
    function buildVars(important) {
        const bang = important ? ' !important' : '';
        const lines = [];
        for (const c of C) {
            const b = bag(c);
            if (!(c.id in b)) continue;
            if (c.t === 'raw' && !String(b[c.id]).trim()) continue;
            if (c.showIf && !c.showIf()) continue; // 没用上的项目（比如没选「自选颜色」时的外圈颜色）不写出来
            lines.push(`    ${c.v}: ${cssValue(c, b[c.id])}${bang};`);
        }
        const cb = isDay() ? state.d.v : state.v;
        const acc = cb.accent || cb.qColor;
        if (acc) lines.push(`    --nf-on-accent: ${luminance(acc) > 0.4 ? '#10131a' : '#ffffff'}${bang};`);
        let out = lines.length ? ':root {\n' + lines.join('\n') + '\n}' : '';
        // 旧版主题（1.3.4 及以前）正文颜色是写死的，这一行让它也能跟着「正文字色」走
        if ('bodyColor' in cb) out += `\n#chat .mes .mes_text {\n    color: var(--nf-body-color)${bang};\n}`;
        if (scroll) out += (out ? '\n' : '') + ringBlock(cur('ring') === 'transparent' ? 0 : (cur('ringGap') ? 2 : 1)) + '\n' + INPUT_CSS + '\n' + bubbleBlock();
        return out;
    }
    function apply() {
        let st = D.getElementById(ID.vars);
        if (!st) {
            st = el('style', { id: ID.vars });
            D.head.appendChild(st);
        }
        st.textContent = buildVars(true);
    }

    /* ---------------- 「#12」「345t」「8.2s」后面的字母：脚本直接去掉 ---------------- */
    let chatObs = null;
    let stripTimer = 0;
    function stripNow() {
        stripTimer = 0;
        D.querySelectorAll('#chat .mesIDDisplay, #chat .mes_timer, #chat .tokenCounterDisplay').forEach(e => {
            const t = e.textContent;
            if (!t) return;
            let n = t;
            if (e.classList.contains('mesIDDisplay')) n = t.replace(/^#/, '');
            else if (e.classList.contains('mes_timer')) n = t.replace(/s$/, '');
            else n = t.replace(/t$/, '');
            if (n !== t) e.textContent = n;
        });
    }
    function startStrip() {
        if (chatObs || !state.strip) return;
        const chat = D.getElementById('chat');
        if (!chat) return;
        chatObs = new P.MutationObserver(() => {
            if (!stripTimer) stripTimer = P.setTimeout(stripNow, 150);
        });
        chatObs.observe(chat, { childList: true, subtree: true, characterData: true });
        stripNow();
    }
    function stopStrip() {
        if (chatObs) chatObs.disconnect();
        chatObs = null;
    }

    /* ---------------- Palette 界面 ---------------- */
    const UI_CSS = `
#${ID.sheet}{--ps-fg:#f5f5f5;--ps-fg2:#a8a8a8;--ps-fg3:#8e8e93;--ps-mask:rgba(0,0,0,.35);--ps-bg:#121214;--ps-edge:rgba(255,255,255,.1);--ps-shadow:0 -12px 40px rgba(0,0,0,.55);--ps-line:rgba(255,255,255,.08);--ps-line2:rgba(255,255,255,.06);--ps-btn:rgba(255,255,255,.1);--ps-btn-on:rgba(255,255,255,.18);--ps-card:rgba(255,255,255,.045);--ps-field:rgba(255,255,255,.08);--ps-focus:rgba(255,255,255,.28);--ps-swatch:rgba(255,255,255,.15);--ps-opt:#1c1c1e;position:fixed;top:0;left:0;width:100vw;height:100vh;height:100dvh;z-index:40050;display:none;font-family:var(--nf-font,-apple-system,sans-serif);color:var(--ps-fg);font-size:13px;line-height:1.45;text-align:left}
#${ID.sheet}.nf-day{--ps-fg:#262626;--ps-fg2:#737373;--ps-fg3:#8e8e8e;--ps-mask:rgba(0,0,0,.18);--ps-bg:#f4f4f6;--ps-edge:rgba(0,0,0,.06);--ps-shadow:0 -12px 40px rgba(0,0,0,.14);--ps-line:rgba(0,0,0,.07);--ps-line2:rgba(0,0,0,.055);--ps-btn:rgba(0,0,0,.06);--ps-btn-on:rgba(0,0,0,.12);--ps-card:#fff;--ps-field:rgba(0,0,0,.05);--ps-focus:rgba(0,0,0,.22);--ps-swatch:rgba(0,0,0,.12);--ps-opt:#fff}
#${ID.sheet}.nf-open{display:block}
#${ID.sheet} *{box-sizing:border-box}
#${ID.sheet} .nf-mask{position:absolute;inset:0;background:var(--ps-mask)}
#${ID.sheet} .nf-panel{position:absolute;left:0;right:0;bottom:0;margin:0 auto;max-width:560px;max-height:min(84dvh,760px);display:flex;flex-direction:column;border-radius:22px 22px 0 0;background:var(--ps-bg);border:1px solid var(--ps-edge);border-bottom:0;box-shadow:var(--ps-shadow);padding-bottom:env(safe-area-inset-bottom)}
#${ID.sheet} .nf-head{display:flex;align-items:center;gap:8px;padding:12px 14px 10px;border-bottom:1px solid var(--ps-line)}
#${ID.sheet} .nf-head b{flex:1;font-size:15px;letter-spacing:.3px}
#${ID.sheet} .nf-head .nf-ver{margin-left:6px;font-size:11px;font-weight:500;letter-spacing:0;color:var(--ps-fg3)}
#${ID.sheet} .nf-btn{appearance:none;-webkit-appearance:none;border:0;border-radius:10px;background:var(--ps-btn);color:var(--ps-fg);font:inherit;font-weight:600;padding:7px 12px;cursor:pointer}
#${ID.sheet} .nf-btn:active{background:var(--ps-btn-on)}
#${ID.sheet} .nf-x{width:30px;height:30px;padding:0;border-radius:50%;font-size:14px}
#${ID.sheet} .nf-preview{margin:10px 12px 2px;padding:10px 12px;border-radius:14px;background:var(--ps-card);color:var(--nf-body-color,var(--ps-fg));font-size:var(--nf-text-size,15px);line-height:1.75}
#${ID.sheet} .nf-preview q{color:var(--nf-q-color);font-family:var(--nf-q-font);padding:var(--nf-q-pad);margin:0 1px;border:1px solid var(--nf-q-edge);border-radius:var(--nf-q-radius);background:var(--nf-q-bg);box-shadow:var(--nf-q-shade);text-shadow:var(--nf-q-glow);text-decoration:var(--nf-q-line);text-underline-offset:4px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
#${ID.sheet} .nf-preview q::before,#${ID.sheet} .nf-preview q::after{content:''}
#${ID.sheet} .nf-preview em{color:var(--nf-em-color);font-style:var(--nf-em-style);font-family:var(--nf-em-font)}
#${ID.sheet} .nf-body{flex:1;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:2px 12px 12px}
#${ID.sheet} details.nf-sec{margin-top:8px;border-radius:14px;background:var(--ps-card);overflow:hidden}
#${ID.sheet} details.nf-sec>summary{list-style:none;display:flex;align-items:center;justify-content:space-between;padding:10px 12px;font-weight:600;cursor:pointer;user-select:none}
#${ID.sheet} details.nf-sec>summary::-webkit-details-marker{display:none}
#${ID.sheet} details.nf-sec>summary::after{content:'';width:7px;height:7px;border-right:1.6px solid var(--ps-fg2);border-bottom:1.6px solid var(--ps-fg2);transform:rotate(45deg);margin:-3px 4px 0}
#${ID.sheet} details.nf-sec[open]>summary::after{transform:rotate(-135deg);margin-top:3px}
#${ID.sheet} .nf-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:8px 12px;border-top:1px solid var(--ps-line2)}
#${ID.sheet} .nf-row[hidden]{display:none}
#${ID.sheet} .nf-l{flex:1 1 auto;min-width:0}
#${ID.sheet} .nf-l small{display:block;color:var(--ps-fg3);font-size:11px;line-height:1.3}
#${ID.sheet} .nf-val{color:var(--ps-fg2);font-weight:400;margin-left:6px;font-variant-numeric:tabular-nums}
#${ID.sheet} .nf-ctl{display:flex;align-items:center;gap:6px}
#${ID.sheet} .nf-wide{flex:0 0 100%}
#${ID.sheet} .nf-wide input[type=range]{width:100%;margin:4px 0}
#${ID.sheet} input[type=text],#${ID.sheet} textarea,#${ID.sheet} select{width:100%;background:var(--ps-field);border:1px solid transparent;border-radius:10px;color:var(--ps-fg);font:inherit;padding:6px 10px;margin:0;outline:none}
#${ID.sheet} textarea{resize:vertical;min-height:2.6em}
#${ID.sheet} select{min-width:7.5em;width:auto;padding-right:28px;-webkit-appearance:none;appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23a8a8a8' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6.5 9.5 12 15l5.5-5.5'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 8px center;background-size:13px 13px}
#${ID.sheet} select option{background:var(--ps-opt);color:var(--ps-fg)}
#${ID.sheet} input:focus,#${ID.sheet} textarea:focus,#${ID.sheet} select:focus{border-color:var(--ps-focus)}
#${ID.sheet} input[type=color]{-webkit-appearance:none;appearance:none;width:44px;height:28px;padding:0;border:1px solid var(--ps-swatch);border-radius:9px;background:none;cursor:pointer}
#${ID.sheet} input[type=color]::-webkit-color-swatch-wrapper{padding:0}
#${ID.sheet} input[type=color]::-webkit-color-swatch{border:0;border-radius:8px}
#${ID.sheet} .nf-reset{appearance:none;-webkit-appearance:none;border:0;background:none;color:var(--ps-fg2);font-size:15px;padding:0 2px;cursor:pointer;visibility:hidden}
#${ID.sheet} .nf-row.nf-changed .nf-reset{visibility:visible}
#${ID.sheet} .nf-presets{display:flex;flex-wrap:wrap;gap:6px;padding:8px 12px 10px;border-top:1px solid var(--ps-line2)}
#${ID.sheet} .nf-presets .nf-btn{padding:5px 11px;border-radius:999px;font-weight:500}
#${ID.sheet} .nf-presets .nf-btn.nf-on{background:color-mix(in srgb,var(--nf-accent,#bed2ff) 22%,transparent);color:var(--nf-accent,#bed2ff);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--nf-accent,#bed2ff) 45%,transparent)}
#${ID.sheet} .nf-link{appearance:none;-webkit-appearance:none;border:0;background:none;color:var(--ps-fg3);font:inherit;font-size:12px;padding:5px 4px;margin-left:auto;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
#${ID.sheet} .nf-foot{display:flex;gap:8px;padding:10px 12px 12px;border-top:1px solid var(--ps-line)}
#${ID.sheet} .nf-foot .nf-btn{flex:1;padding:8px 6px}
#${ID.sheet} .nf-full{width:100%;margin-top:2px}
#${ID.sheet} .nf-sync{color:var(--ps-fg2) !important;margin-top:2px}
#${ID.sheet} .nf-took{color:var(--nf-accent,#bed2ff) !important;margin-top:2px}
#${ID.sheet} .nf-took:empty{display:none}
#${ID.sheet} .nf-out{display:none;width:calc(100% - 24px);margin:0 12px 10px;height:7.5em;font-family:ui-monospace,Menlo,monospace;font-size:11px}
#${ID.sheet} .nf-out.nf-show{display:block}
`;

    let sheet = null;
    function rowHtml(c) {
        const hint = hintOf(c) ? `<small>${esc(hintOf(c))}</small>` : '';
        const reset = '<button class="nf-reset" title="恢复这一项" data-reset>↺</button>';
        const x = cur(c.id);
        switch (c.t) {
            case 'range':
                return `<div class="nf-l">${esc(labelOf(c))}<span class="nf-val"></span>${hint}</div>${reset}
                    <div class="nf-wide"><input type="range" min="${c.min}" max="${c.max}" step="${c.step}" value="${x}"></div>`;
            case 'toggle':
                return `<label class="nf-l" for="nf-t-${c.id}">${esc(labelOf(c))}${hint}</label>${reset}
                    <div class="nf-ctl"><input type="checkbox" id="nf-t-${c.id}" ${x ? 'checked' : ''}></div>`;
            case 'color':
                return `<div class="nf-l">${esc(labelOf(c))}${hint}</div>${reset}<div class="nf-ctl"><input type="color" value="${esc(x)}"></div>`;
            case 'select': {
                const opts = c.options.slice();
                if (!opts.some(o => o[1] === x)) opts.push(['自定义（CSS 里写的）', x]);
                return `<div class="nf-l">${esc(labelOf(c))}${hint}</div>${reset}<div class="nf-ctl"><select>${opts.map(o =>
                    `<option value="${esc(o[1])}" ${o[1] === x ? 'selected' : ''}>${esc(o[0])}</option>`).join('')}</select></div>`;
            }
            case 'textarea':
                return `<div class="nf-l">${esc(labelOf(c))}${hint}</div>${reset}<div class="nf-wide"><textarea rows="2">${esc(x)}</textarea></div>`;
            default:
                return `<div class="nf-l">${esc(labelOf(c))}${hint}</div>${reset}<div class="nf-wide"><input type="text" value="${esc(x)}" placeholder="${c.t === 'raw' ? '默认' : '空着 = 不显示'}"></div>`;
        }
    }
    // 只在需要时出现的项目（外圈颜色：头像外圈选了「自选颜色」才出现）
    function syncVis() {
        if (!sheet) return;
        sheet.querySelectorAll('.nf-row[data-id]').forEach(row => {
            const c = ctl(row.dataset.id);
            if (c && c.showIf) row.hidden = !c.showIf();
        });
    }
    function syncRow(row, c) {
        row.classList.toggle('nf-changed', c.id in bag(c));
        const x = cur(c.id);
        const val = row.querySelector('.nf-val');
        if (val) val.textContent = (c.unit === '%' ? x + '%' : x + (c.unit || ''));
    }
    function setControl(row, c) {
        const x = cur(c.id);
        const inp = row.querySelector('input, select, textarea');
        if (!inp) return;
        if (c.t === 'toggle') inp.checked = !!x;
        else inp.value = x;
        syncRow(row, c);
    }
    function readControl(row, c) {
        const inp = row.querySelector('input, select, textarea');
        if (c.t === 'toggle') return inp.checked;
        if (c.t === 'range') return +inp.value;
        return inp.value;
    }
    function changed() {
        state.t = Date.now();
        apply();
        saveLocal();
        schedulePush();
    }

    /* ---------------- 多设备同步：存成酒馆服务器上的一个小文件 ---------------- */
    const sync = { status: '', at: 0, timer: 0, lastPull: 0 };
    function stCtx() {
        try { return (P.SillyTavern && P.SillyTavern.getContext) ? P.SillyTavern.getContext() : null; } catch (e) { return null; }
    }
    function reqHeaders() {
        try {
            const c = stCtx();
            if (c && typeof c.getRequestHeaders === 'function') return c.getRequestHeaders();
        } catch (e) { /* 拿不到就用最普通的 */ }
        return { 'Content-Type': 'application/json' };
    }
    function toB64(str) {
        const bytes = new TextEncoder().encode(str);
        let bin = '';
        for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        return P.btoa(bin);
    }
    async function pull() {
        try {
            const r = await P.fetch('/user/files/' + SYNC_FILE + '?t=' + Date.now(), { cache: 'no-store' });
            if (r.status === 404) return { none: true };
            if (!r.ok) return { error: true };
            return { data: await r.json() };
        } catch (e) {
            return { error: true };
        }
    }
    async function push() {
        P.clearTimeout(sync.timer);
        sync.timer = 0;
        try {
            const r = await P.fetch('/api/files/upload', {
                method: 'POST',
                headers: reqHeaders(),
                body: JSON.stringify({ name: SYNC_FILE, data: toB64(JSON.stringify(state)) }),
            });
            setSync(r.ok ? 'ok' : 'fail');
            return r.ok;
        } catch (e) {
            setSync('fail');
            return false;
        }
    }
    function schedulePush() {
        P.clearTimeout(sync.timer);
        sync.timer = P.setTimeout(push, 900);
    }
    function adopt(remote) {
        const r = normalize(remote);
        if (r.t <= state.t) return false;
        const stripWas = state.strip;
        Object.assign(state, r);
        saveLocal();
        apply();
        if (state.strip !== stripWas) { if (state.strip) startStrip(); else stopStrip(); }
        refreshSheet();
        return true;
    }
    async function syncNow(force) {
        const now = Date.now();
        if (!force && now - sync.lastPull < 2500) return;
        sync.lastPull = now;
        const res = await pull();
        if (res.error) { setSync('offline'); return; }
        if (res.none) {
            if (state.t > 0) await push(); else setSync('idle');
            return;
        }
        if (adopt(res.data)) { setSync('ok'); return; }
        if (state.t > (+(res.data && res.data.t) || 0)) await push(); else setSync('ok');
    }
    function setSync(st) {
        sync.status = st;
        sync.at = Date.now();
        const elx = sheet && sheet.querySelector('.nf-sync');
        if (elx) elx.textContent = syncText();
    }
    function syncText() {
        const d = new Date(sync.at);
        const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
        return ({
            ok: '已同步 · ' + hm,
            fail: '同步失败，先存在这台设备上了（下次改动会再试）',
            offline: '暂时连不上酒馆服务器，先用这台设备上的设置',
            idle: '还没同步过：在任意一台设备上改一下，就会开始同步',
        })[sync.status] || '正在检查…';
    }

    /* ---------------- 存进 Palette：把主题代码里手改过的值收进来（更新主题之前用） ---------------- */
    const FONT_DEFAULT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", sans-serif';
    const norm = v => String(v ?? '').replace(/'/g, '"').replace(/\s+/g, ' ').replace(/\s*,\s*/g, ',').trim().toLowerCase();
    function adoptTheme() {
        readBase();
        const st = D.getElementById(ID.vars);
        if (st) st.disabled = true;
        const cs = P.getComputedStyle(D.documentElement);
        const raws = {};
        C.forEach(c => { if (c.t === 'raw') raws[c.id] = cs.getPropertyValue(c.v).trim(); });
        if (st) st.disabled = false;
        const took = [];
        for (const c of C) {
            const b = bag(c);
            if (c.id in b) continue; // Palette 里已经改过的，以 Palette 为准
            let x = base[c.id];
            let def = (isDay() && c.dd != null) ? c.dd : c.d;
            if (c.id === 'qTint' || c.id === 'accent') def = base.qColor; // 这两个默认跟着引用字色走
            if (c.t === 'raw') {
                const v = raws[c.id];
                if (!v || norm(v) === norm(c.id === 'font' ? FONT_DEFAULT : raws.font)) continue;
                x = v;
            } else if (c.t === 'range') {
                if (Math.abs(+x - +def) < 1e-6) continue;
            } else if (c.t === 'color') {
                if (String(x).toLowerCase() === String(def).toLowerCase()) continue;
            } else if (c.t === 'select') {
                if (norm(x) === norm(def)) continue;
            } else if (x === def) {
                continue;
            }
            b[c.id] = x;
            took.push(labelOf(c));
        }
        if (took.length) {
            if (ICE_IDS.some(id => id in bag(ctl(id)))) rememberIce();
            changed();
            refreshAll();
        }
        return took;
    }

    /* ---------------- 下载主题：把现在的样子打包成酒馆主题文件 ---------------- */
    const MARK_A = '/* ===== Palette 存档 · 开始（这一段是 Palette 生成的，再导出一次会整段替换） ===== */';
    const MARK_B = '/* ===== Palette 存档 · 结束 ===== */';
    const MARK_RE = /\n*\/\* ===== Palette 存档 · 开始[\s\S]*?\/\* ===== Palette 存档 · 结束 ===== \*\/\n*/g;
    const THEME_KEYS = ['blur_strength', 'main_text_color', 'italics_text_color', 'underline_text_color', 'quote_text_color',
        'blur_tint_color', 'chat_tint_color', 'user_mes_blur_tint_color', 'bot_mes_blur_tint_color', 'shadow_color', 'shadow_width',
        'border_color', 'font_scale', 'fast_ui_mode', 'waifuMode', 'avatar_style', 'chat_display', 'toastr_position', 'noShadows',
        'chat_width', 'timer_enabled', 'timestamps_enabled', 'timestamp_model_icon', 'mesIDDisplay_enabled', 'hideChatAvatars_enabled',
        'message_token_count_enabled', 'expand_message_actions', 'enableZenSliders', 'enableLabMode', 'hotswap_enabled', 'bogus_folders',
        'zoomed_avatar_magnification', 'reduced_motion', 'compact_input_area', 'show_swipe_num_all_messages', 'click_to_edit', 'media_display'];
    function paletteBlock() {
        const css = buildVars(false);
        return css ? MARK_A + '\n' + css + '\n' + MARK_B + '\n' : '';
    }
    function currentCustomCss() {
        const c = stCtx();
        const pu = c && c.powerUserSettings;
        if (pu && typeof pu.custom_css === 'string') return pu.custom_css;
        const ta = D.getElementById('customCSS');
        if (ta && typeof ta.value === 'string') return ta.value;
        const st = D.getElementById('custom-style');
        return st ? st.textContent : '';
    }
    function themeFile() {
        const d = new Date();
        const p2 = n => String(n).padStart(2, '0');
        const name = `${isDay() ? 'Day Scroll' : 'Night Scroll'} ${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}`;
        const c = stCtx();
        const pu = (c && c.powerUserSettings) || {};
        const o = { name };
        THEME_KEYS.forEach(k => { if (pu[k] !== undefined) o[k] = pu[k]; });
        const base = currentCustomCss().replace(MARK_RE, '\n').replace(/\s+$/, '');
        const block = paletteBlock();
        o.custom_css = block ? base + '\n\n' + block : base + '\n';
        return o;
    }
    function downloadText(fileName, text) {
        const blob = new P.Blob([text], { type: 'application/json' });
        const url = P.URL.createObjectURL(blob);
        const a = D.createElement('a');
        a.href = url;
        a.download = fileName;
        a.style.display = 'none';
        D.body.appendChild(a);
        a.click();
        P.setTimeout(() => { P.URL.revokeObjectURL(url); a.remove(); }, 4000);
    }

    /* 引用样式：当前预设的改动随时记下来；切预设时先存、再读 */
    function pickIce() {
        const o = {};
        const b = bag(ctl(ICE_IDS[0]));
        ICE_IDS.forEach(id => { if (id in b) o[id] = b[id]; });
        return o;
    }
    function rememberIce() {
        const ice = iceSt();
        ice.saved[ice.cur] = pickIce();
    }
    function loadIce(i) {
        const b = bag(ctl(ICE_IDS[0]));
        ICE_IDS.forEach(id => { delete b[id]; });
        Object.assign(b, iceSt().saved[i] || presetVals(i));
    }
    function markPreset() {
        if (!sheet) return;
        sheet.querySelectorAll('[data-preset]').forEach(b => b.classList.toggle('nf-on', +b.dataset.preset === iceSt().cur));
    }

    function buildSheet() {
        if (sheet) return sheet;
        if (!D.getElementById(ID.ui)) D.head.appendChild(el('style', { id: ID.ui }, UI_CSS));
        sheet = el('div', { id: ID.sheet, class: isDay() ? 'nf-day' : '' });
        sheet.innerHTML = `<div class="nf-mask"></div><div class="nf-panel">
            <div class="nf-head"><b>Palette<span class="nf-ver">v${VERSION}</span></b><button class="nf-btn nf-x" data-close title="关闭">✕</button></div>
            <div class="nf-preview">这是正文字体。<q>“这是引用字体。”</q><em>这是心声字体，</em>改动会马上出现在聊天里。</div>
            <div class="nf-body"></div>
            <textarea class="nf-out" readonly></textarea>
            <div class="nf-foot"><button class="nf-btn" data-act="reset">恢复默认</button><button class="nf-btn" data-act="copy">复制 CSS</button><button class="nf-btn" data-act="download">下载主题</button></div>
        </div>`;
        const body = sheet.querySelector('.nf-body');
        for (const [g, title, open] of GROUPS) {
            const sec = el('details', { class: 'nf-sec' });
            if (open) sec.open = true;
            sec.appendChild(el('summary', null, esc(title)));
            if (g === 'ice') {
                const pre = el('div', { class: 'nf-presets' });
                ICE_PRESETS.forEach((p, i) => pre.appendChild(el('button', { class: 'nf-btn', 'data-preset': i }, esc(presetName(i)))));
                pre.appendChild(el('button', { class: 'nf-link', 'data-restore': '', title: '把当前这个预设还原成最初的样子' }, '还原这个预设'));
                sec.appendChild(pre);
            }
            if (g === 'misc') {
                const row = el('div', { class: 'nf-row' });
                row.innerHTML = `<label class="nf-l" for="nf-t-strip">去掉数字后面的 # / s / t<small>「#12」「8.2s」「345t」只留数字</small></label>
                    <div class="nf-ctl"><input type="checkbox" id="nf-t-strip" ${state.strip ? 'checked' : ''}></div>`;
                row.querySelector('input').addEventListener('change', e => {
                    state.strip = e.target.checked;
                    state.t = Date.now();
                    saveLocal();
                    schedulePush();
                    if (state.strip) startStrip(); else stopStrip();
                });
                sec.appendChild(row);
                const arow = el('div', { class: 'nf-row' });
                arow.innerHTML = `<div class="nf-l">把主题代码里改过的地方存进 Palette<small>直接在「自定义 CSS」里改过签名、颜色、数值的，更新主题之前点一下，换成新主题后会自动套回来</small>
                    <small class="nf-took"></small></div>
                    <div class="nf-wide"><button class="nf-btn nf-full" data-act="adopt">存进 Palette</button></div>`;
                arow.querySelector('[data-act="adopt"]').addEventListener('click', e => {
                    const b = e.currentTarget;
                    const took = adoptTheme();
                    b.textContent = took.length ? `存好了 ${took.length} 项 ✓` : '没找到改过的地方，不用存';
                    arow.querySelector('.nf-took').textContent = took.length ? '存进去的：' + took.join('、') : '';
                    P.setTimeout(() => { b.textContent = '存进 Palette'; }, 2600);
                });
                sec.appendChild(arow);
                const srow = el('div', { class: 'nf-row' });
                srow.innerHTML = `<div class="nf-l">多设备同步<small>同一个酒馆账号的手机、电脑共用一份设置；别的设备改过，切回这边就会跟上</small>
                    <small class="nf-sync">${esc(syncText())}</small></div>
                    <div class="nf-wide"><button class="nf-btn nf-full" data-act="pushhere">以这台设备为准，同步到其它设备</button></div>`;
                srow.querySelector('[data-act="pushhere"]').addEventListener('click', async e => {
                    const b = e.currentTarget;
                    state.t = Date.now();
                    saveLocal();
                    b.textContent = '同步中…';
                    const ok = await push();
                    b.textContent = ok ? '已同步到其它设备 ✓' : '同步失败，等会儿再试';
                    P.setTimeout(() => { b.textContent = '以这台设备为准，同步到其它设备'; }, 2600);
                });
                sec.appendChild(srow);
            }
            for (const c of C.filter(c => c.g === g)) {
                const row = el('div', { class: 'nf-row', 'data-id': c.id }, rowHtml(c));
                const inp = row.querySelector('input, select, textarea');
                const ev = (c.t === 'toggle' || c.t === 'select' || c.t === 'color') ? 'change' : 'input';
                const isIce = ICE_IDS.includes(c.id);
                inp.addEventListener(ev, () => {
                    const val = readControl(row, c);
                    if (c.t === 'raw' && !String(val).trim()) delete bag(c)[c.id];
                    else bag(c)[c.id] = val;
                    if (isIce) rememberIce();
                    syncRow(row, c);
                    syncVis();
                    changed();
                });
                if (c.t === 'color') inp.addEventListener('input', () => {
                    bag(c)[c.id] = readControl(row, c);
                    if (isIce) rememberIce();
                    syncRow(row, c);
                    apply();
                });
                row.querySelector('[data-reset]').addEventListener('click', () => {
                    delete bag(c)[c.id];
                    if (isIce) rememberIce();
                    setControl(row, c);
                    syncVis();
                    changed();
                });
                syncRow(row, c);
                if (c.showIf) row.hidden = !c.showIf();
                sec.appendChild(row);
            }
            body.appendChild(sec);
        }
        sheet.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => {
            const i = +b.dataset.preset;
            if (i !== iceSt().cur) {
                rememberIce();
                iceSt().cur = i;
                loadIce(i);
            }
            markPreset();
            refreshAll();
            changed();
        }));
        sheet.querySelector('[data-restore]').addEventListener('click', () => {
            delete iceSt().saved[iceSt().cur];
            loadIce(iceSt().cur);
            rememberIce();
            refreshAll();
            changed();
        });
        sheet.querySelector('.nf-mask').addEventListener('click', closeSheet);
        sheet.querySelector('[data-close]').addEventListener('click', closeSheet);
        let armed = 0;
        sheet.querySelector('[data-act="reset"]').addEventListener('click', e => {
            const b = e.currentTarget;
            if (!armed) {
                b.textContent = '再点一次确认';
                armed = P.setTimeout(() => { armed = 0; b.textContent = '恢复默认'; }, 2600);
                return;
            }
            P.clearTimeout(armed);
            armed = 0;
            b.textContent = '恢复默认';
            // 恢复默认：共用的项目 + 当前这一版（日间 / 夜间）的颜色和引用样式；另一版的不动
            if (isDay()) {
                C.forEach(c => { if (!c.m) delete state.v[c.id]; });
                state.d = { v: {}, ice: { cur: 0, saved: {} } };
            } else {
                state.v = {};
                state.ice = { cur: 0, saved: {} };
            }
            markPreset();
            refreshAll();
            changed();
        });
        sheet.querySelector('[data-act="copy"]').addEventListener('click', async e => {
            const b = e.currentTarget;
            const block = paletteBlock();
            const text = block
                ? '/* 粘到自定义 CSS 的最后面 */\n' + block
                : '/* Palette 里还没有改过任何东西 */\n';
            const out = sheet.querySelector('.nf-out');
            out.value = text;
            try {
                await P.navigator.clipboard.writeText(text);
                b.textContent = '已复制 ✓';
            } catch (err) {
                out.classList.add('nf-show');
                out.focus();
                out.select();
                b.textContent = '请手动复制下面的内容';
            }
            P.setTimeout(() => { b.textContent = '复制 CSS'; }, 2400);
        });
        sheet.querySelector('[data-act="download"]').addEventListener('click', e => {
            const b = e.currentTarget;
            const theme = themeFile();
            const text = JSON.stringify(theme, null, 4);
            try {
                downloadText(theme.name + '.json', text);
                b.textContent = '已下载 ✓';
            } catch (err) {
                const out = sheet.querySelector('.nf-out');
                out.value = text;
                out.classList.add('nf-show');
                out.focus();
                out.select();
                b.textContent = '下载不了，手动复制';
            }
            P.setTimeout(() => { b.textContent = '下载主题'; }, 2400);
        });
        D.body.appendChild(sheet);
        markPreset();
        return sheet;
    }
    function refreshAll() {
        if (!sheet) return;
        sheet.querySelectorAll('.nf-row[data-id]').forEach(row => {
            const c = C.find(x => x.id === row.dataset.id);
            if (c) setControl(row, c);
        });
        syncVis();
    }
    function refreshSheet() {
        if (!sheet) return;
        refreshAll();
        markPreset();
        const sw = sheet.querySelector('#nf-t-strip');
        if (sw) sw.checked = state.strip;
    }
    function openSheet() {
        const m = detectMode();
        const s = isScroll();
        const changedTheme = m !== mode || s !== scroll;
        mode = m;
        scroll = s;
        readBase();
        if (changedTheme) apply();
        if (sheet) { sheet.remove(); sheet = null; }
        buildSheet().classList.add('nf-open');
        syncNow(false);
    }
    function closeSheet() {
        if (sheet) sheet.classList.remove('nf-open');
    }

    /* ---------------- 魔棒菜单里的入口 ---------------- */
    function ensureMenu() {
        const menu = D.getElementById('extensionsMenu');
        if (!menu || D.getElementById(ID.menu)) return !!menu;
        const item = el('div', { id: ID.menu, class: 'list-group-item flex-container flexGap5 interactable', tabindex: '0' },
            '<div class="fa-solid fa-palette extensionsMenuExtensionButton"></div><span>Palette</span>');
        item.addEventListener('click', () => P.setTimeout(openSheet, 0));
        menu.prepend(item);
        const wand = D.getElementById('extensionsMenuButton');
        if (wand) wand.style.display = 'flex';
        return true;
    }

    /* ---------------- 启动 & 收尾 ---------------- */
    readBase(); // 先认一下主题本身的值（头像外圈要用）
    apply();
    let tries = 0;
    const boot = P.setInterval(() => {
        tries++;
        const ok = ensureMenu();
        if (state.strip) startStrip();
        if ((ok && (chatObs || !state.strip)) || tries > 120) P.clearInterval(boot);
    }, 500);
    const bodyObs = new P.MutationObserver(() => { ensureMenu(); });
    bodyObs.observe(D.body, { childList: true });

    // 在 用户设置 → 主题 里切换日间 / 夜间版时，自动换成那一版的设置
    let modeTimer = 0;
    function checkMode() {
        modeTimer = 0;
        if (!D.getElementById(ID.vars)) apply(); // 被别的脚本顺手删掉了就补回来
        const m = detectMode();
        const s = isScroll();
        if (m === mode && s === scroll) return;
        const modeChanged = m !== mode;
        mode = m;
        scroll = s;
        readBase();
        apply();
        if (modeChanged && sheet) {
            const wasOpen = sheet.classList.contains('nf-open');
            sheet.remove();
            sheet = null;
            if (wasOpen) openSheet();
        }
    }
    const headObs = new P.MutationObserver(() => { if (!modeTimer) modeTimer = P.setTimeout(checkMode, 300); });
    headObs.observe(D.head, { childList: true, subtree: true, characterData: true });

    // 打开页面时、从别的 App 切回来时，看看别的设备有没有改过
    syncNow(true);
    const onVisible = () => { if (D.visibilityState === 'visible') syncNow(false); };
    D.addEventListener('visibilitychange', onVisible);

    try {
        // 酒馆助手的脚本按钮（默认不显示；在脚本设置里把按钮打开，输入栏上方就会多一个「Palette」）
        if (typeof eventOn === 'function' && typeof getButtonEvent === 'function') {
            eventOn(getButtonEvent('Palette'), openSheet);
        }
    } catch (e) { /* 不是在酒馆助手里运行，忽略 */ }

    window.addEventListener('pagehide', () => {
        if (P.__nightScrollPalette === window) delete P.__nightScrollPalette;
        P.clearInterval(boot);
        bodyObs.disconnect();
        headObs.disconnect();
        P.clearTimeout(modeTimer);
        D.removeEventListener('visibilitychange', onVisible);
        P.clearTimeout(sync.timer);
        stopStrip();
        [ID.vars, ID.ui, ID.menu, ID.sheet].forEach(id => D.getElementById(id)?.remove());
    });
})();
