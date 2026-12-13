// Generates 6 wide course banners (1600x640) as SVG, then renders them to PNG with sharp.
const fs = require('fs'), path = require('path'), sharp = require('sharp')
const OUT = process.argv[2]
const W = 1600, H = 640

const bar = (x, y, w, h, c, o = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${c}" opacity="${o}"/>`
const win = (x, y, w, h, { fill = '#F7FAF9', top = '#E4EEEB', r = 18 } = {}) => `
  <g filter="url(#shadow)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/></g>
  <path d="M${x} ${y + r}a${r} ${r} 0 0 1 ${r}-${r}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${34 - r}h-${w}z" fill="${top}"/>
  <circle cx="${x + 22}" cy="${y + 17}" r="5.5" fill="#FF6B6B"/><circle cx="${x + 40}" cy="${y + 17}" r="5.5" fill="#FFC857"/><circle cx="${x + 58}" cy="${y + 17}" r="5.5" fill="#4ADE80"/>`
const plus = (x, y, s = 9, c = '#65D9B5', o = .55) => `<path d="M${x - s} ${y}h${2 * s}M${x} ${y - s}v${2 * s}" stroke="${c}" stroke-width="3" stroke-linecap="round" opacity="${o}"/>`
const ring = (x, y, r, c = '#65D9B5', o = .5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="3" opacity="${o}"/>`

const frame = (accent, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0A2226"/><stop offset=".55" stop-color="#16393F"/><stop offset="1" stop-color="#1D7563"/></linearGradient>
  <radialGradient id="g1" cx=".8" cy=".15" r=".6"><stop offset="0" stop-color="#65D9B5" stop-opacity=".42"/><stop offset="1" stop-color="#65D9B5" stop-opacity="0"/></radialGradient>
  <radialGradient id="g2" cx=".1" cy=".95" r=".55"><stop offset="0" stop-color="${accent}" stop-opacity=".38"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>
  <pattern id="dots" width="34" height="34" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.5" fill="#fff" opacity=".11"/></pattern>
  <linearGradient id="mint" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7FF0CB"/><stop offset="1" stop-color="#269079"/></linearGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE08A"/><stop offset="1" stop-color="#F2A93B"/></linearGradient>
  <linearGradient id="blue" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7CC4FF"/><stop offset="1" stop-color="#3C6FD9"/></linearGradient>
  <linearGradient id="pink" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF9DB5"/><stop offset="1" stop-color="#E5486E"/></linearGradient>
  <linearGradient id="violet" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C4B0FF"/><stop offset="1" stop-color="#7A4FE0"/></linearGradient>
  <linearGradient id="dark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#143238"/><stop offset="1" stop-color="#0B2226"/></linearGradient>
  <filter id="shadow" x="-25%" y="-25%" width="150%" height="170%"><feDropShadow dx="0" dy="20" stdDeviation="20" flood-color="#021315" flood-opacity=".55"/></filter>
  <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#021315" flood-opacity=".4"/></filter>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/><rect width="${W}" height="${H}" fill="url(#g1)"/><rect width="${W}" height="${H}" fill="url(#g2)"/><rect width="${W}" height="${H}" fill="url(#dots)"/>
${body}
</svg>`

const scenes = {}

// ---------------- 1. Web Development ----------------
scenes['web-development'] = frame('#7CC4FF', `
  ${win(520, 150, 570, 350)}
  <rect x="540" y="200" width="112" height="282" rx="12" fill="#E8F3F0"/>
  ${bar(556, 222, 60, 11, '#269079')}${bar(556, 250, 80, 9, '#B6D2CB')}${bar(556, 274, 68, 9, '#B6D2CB')}${bar(556, 298, 76, 9, '#B6D2CB')}${bar(556, 322, 56, 9, '#B6D2CB')}
  <rect x="668" y="200" width="402" height="124" rx="14" fill="url(#mint)"/>
  ${bar(692, 226, 180, 15, '#fff', .96)}${bar(692, 256, 250, 9, '#fff', .62)}${bar(692, 274, 205, 9, '#fff', .62)}
  <rect x="692" y="294" width="92" height="22" rx="11" fill="#F2C14E"/>
  <circle cx="990" cy="262" r="38" fill="#fff" opacity=".22"/><circle cx="990" cy="262" r="20" fill="#fff" opacity=".35"/>
  ${[0, 1, 2].map((i) => `<g transform="translate(${668 + i * 138},340)"><rect width="126" height="130" rx="12" fill="#fff" stroke="#D3E5E0"/>
    <rect x="10" y="10" width="106" height="58" rx="8" fill="url(#${['blue', 'gold', 'pink'][i]})" opacity=".9"/>${bar(12, 82, 84, 9, '#183D43', .85)}${bar(12, 100, 60, 7, '#9DB8B2')}</g>`).join('')}
  <g transform="translate(0,12)">${win(900, 262, 340, 240, { fill: '#0E2A2F', top: '#173A40' })}
  ${[[0, 70, '#65D9B5'], [26, 120, '#F2C14E'], [26, 60, '#FF8FA3'], [52, 150, '#7CC4FF'], [52, 80, '#9DB8B2'], [26, 100, '#F2C14E'], [0, 60, '#65D9B5']]
    .map(([ind, w, c], i) => bar(926 + ind, 322 + i * 25, w, 10, c)).join('')}</g>
  <g filter="url(#soft)"><circle cx="402" cy="332" r="76" fill="url(#dark)" stroke="#65D9B5" stroke-width="3" stroke-opacity=".7"/></g>
  <g fill="none" stroke="#65D9B5" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"><polyline points="384,306 356,332 384,358"/><polyline points="420,306 448,332 420,358"/><path d="M411 300 393 364" stroke="#F2C14E"/></g>
  <g transform="translate(1390,268)" fill="none" stroke="#7CC4FF" stroke-width="5" filter="url(#glow)"><ellipse rx="62" ry="23"/><ellipse rx="62" ry="23" transform="rotate(60)"/><ellipse rx="62" ry="23" transform="rotate(120)"/><circle r="9" fill="#7CC4FF"/></g>
  ${plus(300, 190)}${plus(1250, 180, 10, '#F2C14E')}${plus(1480, 430)}${plus(250, 470, 8, '#7CC4FF')}${ring(1180, 140, 14)}${ring(330, 520, 10, '#F2C14E')}`)

// ---------------- 2. Python Programming ----------------
scenes['python-programming'] = frame('#F2C14E', `
  ${win(500, 150, 610, 350, { fill: '#0E2A2F', top: '#173A40' })}
  ${[
    [0, [['#F2C14E', 90], ['#E8F3F0', 150], ['#65D9B5', 70]], true],
    [0, [['#5F7C80', 240]]],
    [0, [['#F2C14E', 52], ['#7CC4FF', 120], ['#E8F3F0', 80]]],
    [30, [['#65D9B5', 76], ['#E8F3F0', 170]]],
    [30, [['#F2C14E', 62], ['#E8F3F0', 130], ['#FF8FA3', 54]]],
    [60, [['#E8F3F0', 200]]],
    [0, [], true],
  ].map(([ind, parts, prompt], i) => {
    const y = 214 + i * 33; let x = 536 + ind; let out = ''
    if (prompt) out += `<polyline points="532,${y - 7} 546,${y} 532,${y + 7}" fill="none" stroke="#65D9B5" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`
    if (prompt) x += 26
    for (const [c, w] of parts) { out += bar(x, y - 5, w, 11, c); x += w + 14 }
    if (i === 6) out += `<rect x="562" y="${y - 12}" width="14" height="24" rx="3" fill="#65D9B5"/>`
    return out
  }).join('')}
  <rect x="524" y="438" width="562" height="48" rx="12" fill="#173A40"/><circle cx="552" cy="462" r="12" fill="#4ADE80"/><path d="M546 462l5 5 9-10" stroke="#0E2A2F" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${bar(578, 457, 160, 10, '#65D9B5', .8)}${bar(750, 457, 90, 10, '#5F7C80')}
  <g filter="url(#soft)"><rect x="282" y="232" width="150" height="150" rx="38" fill="url(#blue)"/><rect x="352" y="302" width="150" height="150" rx="38" fill="url(#gold)" opacity=".96"/></g>
  <circle cx="330" cy="276" r="11" fill="#fff" opacity=".9"/><circle cx="448" cy="408" r="11" fill="#fff" opacity=".9"/>
  <path d="M312 348c24-26 52 26 76 0" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round" opacity=".85"/>
  <g filter="url(#soft)"><rect x="1160" y="226" width="262" height="214" rx="20" fill="#F7FAF9"/></g>
  ${bar(1184, 252, 90, 11, '#183D43', .85)}${bar(1184, 272, 60, 8, '#9DB8B2')}
  ${[70, 110, 84, 138, 100, 154].map((h, i) => `<rect x="${1190 + i * 36}" y="${420 - h}" width="22" height="${h}" rx="7" fill="url(#${i % 2 ? 'mint' : 'blue'})"/>`).join('')}
  <g transform="translate(1440,176)" fill="none" stroke="#F2C14E" stroke-width="7" filter="url(#glow)"><circle r="22"/>${[0, 45, 90, 135].map((a) => `<rect x="-6" y="-36" width="12" height="72" rx="5" fill="#F2C14E" stroke="none" transform="rotate(${a})"/>`).join('')}<circle r="11" fill="#16393F" stroke="none"/></g>
  ${plus(250, 190, 10, '#F2C14E')}${plus(1200, 160)}${ring(1500, 470, 12, '#7CC4FF')}${plus(420, 520, 8)}${ring(1060, 540, 9, '#F2C14E')}`)

// ---------------- 3. Graphic Designing ----------------
scenes['graphic-designing'] = frame('#FF6B8B', `
  <g transform="rotate(-4 770 325)"><g filter="url(#shadow)"><rect x="560" y="160" width="420" height="330" rx="22" fill="#FBFDFC"/></g>
    <circle cx="700" cy="296" r="58" fill="url(#pink)"/><rect x="722" y="262" width="104" height="104" rx="26" fill="url(#mint)" opacity=".92" transform="rotate(14 774 314)"/><polygon points="700,236 770,350 630,350" fill="url(#gold)" opacity=".9"/>
    ${bar(620, 406, 240, 15, '#183D43', .9)}${bar(620, 432, 170, 9, '#9DB8B2')}${bar(840, 432, 70, 9, '#F2C14E')}
    <rect x="610" y="224" width="236" height="152" fill="none" stroke="#4F8CFF" stroke-width="2.5" stroke-dasharray="8 6"/>
    ${[[610, 224], [846, 224], [610, 376], [846, 376]].map(([x, y]) => `<rect x="${x - 6}" y="${y - 6}" width="12" height="12" rx="2" fill="#fff" stroke="#4F8CFF" stroke-width="2.5"/>`).join('')}
  </g>
  <g filter="url(#soft)"><path d="M352 452 C328 404 292 366 298 304 L312 236 H392 L406 304 C412 366 376 404 352 452 Z" fill="url(#gold)"/></g>
  <rect x="306" y="222" width="92" height="24" rx="8" fill="#F5C766" stroke="#B9731A" stroke-width="2" stroke-opacity=".5"/>
  <path d="M352 322 V440" stroke="#B9731A" stroke-width="4" stroke-linecap="round" opacity=".75"/><circle cx="352" cy="312" r="13" fill="#0E2A2F"/>
  <path d="M322 268 C318 300 326 340 342 372" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="4" stroke-linecap="round"/>
  <path d="M1040 440 C1130 160 1260 540 1420 250" fill="none" stroke="#FFC857" stroke-width="8" stroke-linecap="round" filter="url(#glow)"/>
  <g stroke="#fff" stroke-opacity=".75" stroke-width="2"><line x1="1040" y1="440" x2="1090" y2="332"/><line x1="1420" y1="250" x2="1352" y2="368"/></g>
  <g fill="#fff" stroke="#0E2A2F" stroke-width="3"><rect x="1028" y="428" width="24" height="24" rx="3"/><rect x="1408" y="238" width="24" height="24" rx="3"/></g>
  <g fill="#FF6B8B" stroke="#fff" stroke-width="3"><circle cx="1090" cy="332" r="9"/><circle cx="1352" cy="368" r="9"/></g>
  ${[['#FF6B8B', 1100], ['#FFC857', 1160], ['#65D9B5', 1220], ['#7CC4FF', 1280], ['#A78BFA', 1340]].map(([c, x]) => `<g filter="url(#soft)"><circle cx="${x}" cy="478" r="23" fill="${c}" stroke="#fff" stroke-width="5"/></g>`).join('')}
  ${plus(240, 190, 10, '#FF9DB5')}${plus(1250, 170, 10, '#FFC857')}${ring(500, 520, 11, '#FF9DB5')}${plus(1500, 430)}${ring(1130, 150, 12)}`)

// ---------------- 4. Cyber Security ----------------
scenes['cyber-security'] = frame('#F2A93B', `
  ${[260, 200, 140].map((r, i) => ring(800, 320, r, '#65D9B5', [.16, .26, .4][i])).join('')}
  <path d="M800 320 L800 60 A260 260 0 0 1 1020 180 Z" fill="#65D9B5" opacity=".1"/>
  ${[['M680 300H520L470 250H330', 330, 250], ['M680 340H560L500 400H360', 360, 400], ['M920 300H1080L1130 250H1270', 1270, 250], ['M920 340H1040L1100 400H1240', 1240, 400]]
    .map(([d, x, y]) => `<path d="${d}" fill="none" stroke="#65D9B5" stroke-width="3.5" opacity=".6"/><circle cx="${x}" cy="${y}" r="9" fill="#0E2A2F" stroke="#65D9B5" stroke-width="3.5"/>`).join('')}
  ${Array.from({ length: 9 }, (_, i) => `<rect x="${250 + i * 16}" y="${150 + (i % 4) * 20}" width="7" height="${28 + (i % 3) * 14}" rx="2.5" fill="#65D9B5" opacity=".28"/>`).join('')}${Array.from({ length: 9 }, (_, i) => `<rect x="${1210 + i * 16}" y="${440 + (i % 3) * 14}" width="7" height="${30 + (i % 4) * 12}" rx="2.5" fill="#65D9B5" opacity=".28"/>`).join('')}
  <g filter="url(#shadow)"><path d="M800 160 L930 208 V320 C930 404 876 458 800 490 C724 458 670 404 670 320 V208 Z" fill="url(#mint)"/></g>
  <path d="M800 182 L912 222 V320 C912 392 866 440 800 468 C734 440 688 392 688 320 V222 Z" fill="#0E2A2F" opacity=".32"/>
  <path d="M800 160 L930 208 V320 C930 404 876 458 800 490" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="3"/>
  <g filter="url(#soft)"><rect x="764" y="312" width="72" height="62" rx="12" fill="#fff"/></g>
  <path d="M778 312v-20a22 22 0 0 1 44 0v20" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/>
  <circle cx="800" cy="338" r="8" fill="#1F7A66"/><rect x="796" y="340" width="8" height="18" rx="4" fill="#1F7A66"/>
  <g transform="translate(262,432)" filter="url(#soft)"><path d="M0 -42 L46 36 H-46 Z" fill="url(#gold)" stroke="#F2A93B" stroke-width="6" stroke-linejoin="round"/><rect x="-4" y="-14" width="8" height="30" rx="4" fill="#0E2A2F"/><circle cy="26" r="5" fill="#0E2A2F"/></g>
  <g transform="translate(1338,218)" filter="url(#soft)"><rect x="-44" y="-34" width="88" height="68" rx="14" fill="url(#dark)" stroke="#65D9B5" stroke-opacity=".7" stroke-width="3"/><polyline points="-24,-8 -8,2 -24,12" fill="none" stroke="#65D9B5" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>${bar(2, 8, 28, 6, '#F2C14E')}</g>
  ${plus(210, 300, 10)}${plus(1420, 330, 10, '#F2A93B')}${ring(1000, 540, 10)}${ring(560, 130, 12, '#F2A93B')}`)

// ---------------- 5. Mobile App Development ----------------
const phone = (x, y, rot, ui) => `<g transform="rotate(${rot} ${x + 95} ${y + 175})"><g filter="url(#shadow)"><rect x="${x}" y="${y}" width="190" height="350" rx="34" fill="#0B2226" stroke="#35666D" stroke-width="4"/></g>
  <rect x="${x + 10}" y="${y + 10}" width="170" height="330" rx="26" fill="#F7FAF9"/><rect x="${x + 68}" y="${y + 16}" width="54" height="12" rx="6" fill="#0B2226"/>${ui}</g>`
scenes['mobile-app-development'] = frame('#A78BFA', `
  ${phone(500, 150, -9, `<rect x="510" y="168" width="170" height="104" rx="20" fill="url(#violet)"/>${bar(526, 196, 80, 11, '#fff')}${bar(526, 218, 54, 8, '#fff', .6)}
    <path d="M520 340 L554 312 L586 330 L620 288 L670 304" fill="none" stroke="#7A4FE0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    ${[0, 1, 2, 3].map((i) => `<rect x="${545 + i * 36}" y="${468 - (i + 1) * 18}" width="22" height="${(i + 1) * 18}" rx="6" fill="url(#${['blue', 'mint', 'gold', 'pink'][i]})"/>`).join('')}`)}
  ${phone(705, 138, 0, `<rect x="715" y="156" width="170" height="82" rx="18" fill="url(#mint)"/><circle cx="745" cy="196" r="17" fill="#fff" opacity=".9"/>${bar(772, 184, 80, 11, '#fff')}${bar(772, 204, 56, 8, '#fff', .65)}
    ${[0, 1, 2].map((i) => `<rect x="725" y="${254 + i * 56}" width="150" height="46" rx="12" fill="#fff" stroke="#D3E5E0"/><rect x="735" y="${264 + i * 56}" width="26" height="26" rx="8" fill="url(#${['blue', 'gold', 'pink'][i]})"/>${bar(772, 268 + i * 56, 80, 9, '#183D43', .85)}${bar(772, 284 + i * 56, 54, 7, '#9DB8B2')}`).join('')}
    <rect x="715" y="436" width="170" height="44" fill="#fff"/>${[0, 1, 2, 3].map((i) => `<circle cx="${740 + i * 40}" cy="458" r="${i === 0 ? 8 : 6}" fill="${i === 0 ? '#269079' : '#B6D2CB'}"/>`).join('')}`)}
  ${phone(910, 150, 9, `<rect x="920" y="168" width="170" height="60" rx="16" fill="url(#blue)"/>${bar(936, 190, 70, 10, '#fff')}
    ${[0, 1, 2, 3].map((i) => `<rect x="${912 + (i % 2) * 76}" y="${244 + Math.floor(i / 2) * 96}" width="68" height="84" rx="14" fill="url(#${['pink', 'gold', 'mint', 'violet'][i]})" opacity=".92"/>`).join('')}
    ${bar(932, 442, 140, 10, '#183D43', .8)}${bar(932, 462, 96, 8, '#9DB8B2')}`)}
  <g filter="url(#soft)"><path d="M1160 190h150a20 20 0 0 1 20 20v50a20 20 0 0 1-20 20h-96l-24 22v-22h-30a20 20 0 0 1-20-20v-50a20 20 0 0 1 20-20z" fill="#F7FAF9"/></g>${bar(1182, 218, 110, 10, '#183D43', .85)}${bar(1182, 240, 78, 8, '#9DB8B2')}<circle cx="1330" cy="190" r="14" fill="#FF6B8B" stroke="#0E2A2F" stroke-width="4"/>
  <g transform="translate(400,250)" filter="url(#soft)"><circle r="40" fill="url(#pink)"/><path d="M0 18C-30-4-24-26-8-24 0-22 0-14 0-14S0-22 8-24C24-26 30-4 0 18z" fill="#fff"/></g>
  <g transform="translate(1270,420)" filter="url(#soft)"><rect x="-60" y="-24" width="120" height="48" rx="24" fill="#0E2A2F" stroke="#65D9B5" stroke-opacity=".7" stroke-width="3"/><circle cx="-34" cy="0" r="14" fill="url(#mint)"/>${bar(-12, -8, 52, 8, '#E8F3F0')}${bar(-12, 6, 34, 6, '#5F7C80')}</g>
  ${plus(300, 160, 10, '#C4B0FF')}${plus(1480, 250, 10)}${ring(360, 480, 12, '#A78BFA')}${ring(1120, 520, 10)}${plus(1450, 480, 8, '#C4B0FF')}`)

// ---------------- 6. Computer Networking ----------------
const link = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="#65D9B5" stroke-width="3.5" stroke-dasharray="3 11" stroke-linecap="round" opacity=".75"/>`
scenes['computer-networking'] = frame('#7CC4FF', `
  <ellipse cx="800" cy="320" rx="300" ry="96" fill="none" stroke="#65D9B5" stroke-width="2.5" stroke-dasharray="6 10" opacity=".4" transform="rotate(-14 800 320)"/>
  ${link(470, 245, 700, 290)}${link(470, 420, 705, 360)}${link(1130, 240, 900, 292)}${link(1130, 412, 895, 360)}${link(800, 200, 800, 160)}
  <g filter="url(#shadow)"><circle cx="800" cy="320" r="124" fill="url(#dark)" stroke="#65D9B5" stroke-width="3.5" stroke-opacity=".8"/></g>
  <g fill="none" stroke="#65D9B5" stroke-width="2.5" opacity=".42"><ellipse cx="800" cy="320" rx="124" ry="40"/><ellipse cx="800" cy="320" rx="124" ry="80"/><ellipse cx="800" cy="320" rx="46" ry="124"/><ellipse cx="800" cy="320" rx="92" ry="124"/><line x1="676" y1="320" x2="924" y2="320"/></g>
  <path d="M740 262c26-18 60-14 74 6 10 16-8 28-26 30-24 4-30 22-18 38-30-8-50-40-30-74z" fill="url(#mint)" opacity=".85"/><path d="M850 330c18-4 40 6 42 22-6 20-26 30-44 26 6-16-2-34 2-48z" fill="url(#mint)" opacity=".85"/>
  <g transform="translate(410,248)" filter="url(#soft)"><rect x="-58" y="-40" width="116" height="76" rx="10" fill="#F7FAF9"/><rect x="-48" y="-30" width="96" height="56" rx="6" fill="url(#blue)"/>${bar(-36, -16, 50, 8, '#fff')}${bar(-36, 2, 70, 6, '#fff', .6)}<path d="M-76 46H76L66 56H-66z" fill="#CFE0DB"/></g>
  <g transform="translate(410,430)" filter="url(#soft)">${[0, 1, 2].map((i) => `<rect x="-52" y="${-44 + i * 30}" width="104" height="24" rx="8" fill="#F7FAF9"/><circle cx="-34" cy="${-32 + i * 30}" r="5" fill="${['#4ADE80', '#F2C14E', '#4ADE80'][i]}"/>${bar(-14, -36 + i * 30, 52, 8, '#9DB8B2')}`).join('')}</g>
  <g transform="translate(1190,236)" filter="url(#soft)"><path d="M-52 40a30 30 0 0 1-10-54 30 30 0 0 1 12-6 40 40 0 0 1 74-14 32 32 0 0 1 44 34 26 26 0 0 1-8 40z" fill="#F7FAF9"/><path d="M-26 8l12 12 24-26" stroke="#269079" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
  <g transform="translate(1190,430)" filter="url(#soft)"><rect x="-66" y="-14" width="132" height="32" rx="12" fill="#F7FAF9"/>${[0, 1, 2, 3].map((i) => `<circle cx="${-42 + i * 18}" cy="2" r="4.5" fill="${['#4ADE80', '#4ADE80', '#F2C14E', '#7CC4FF'][i]}"/>`).join('')}${bar(34, -2, 22, 8, '#9DB8B2')}<g stroke="#F7FAF9" stroke-width="6" stroke-linecap="round"><line x1="-44" y1="-14" x2="-58" y2="-46"/><line x1="44" y1="-14" x2="58" y2="-46"/></g></g>
  <g transform="translate(800,160)" filter="url(#glow)"><circle r="16" fill="#65D9B5"/><circle r="6" fill="#0E2A2F"/></g>
  ${plus(280, 170, 10)}${plus(1400, 160, 10, '#7CC4FF')}${ring(1460, 440, 12)}${ring(260, 500, 10, '#7CC4FF')}${plus(1020, 548, 8)}`)

;(async () => {
  fs.mkdirSync(path.join(OUT, 'source'), { recursive: true })
  for (const [name, svg] of Object.entries(scenes)) {
    fs.writeFileSync(path.join(OUT, 'source', `${name}.svg`), svg)
    await sharp(Buffer.from(svg), { density: 144 }).resize(2400, 960).png({ compressionLevel: 9 }).toFile(path.join(OUT, `${name}.png`))
    console.log(name, (fs.statSync(path.join(OUT, `${name}.png`)).size / 1024).toFixed(0) + ' KB')
  }
})()
