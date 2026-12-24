/* 地殼剖面圖（示意）。岩性花紋參考地質圖慣用圖例：磚紋=石灰岩、點=砂岩、十字=花崗岩、波浪=變質岩 */
window.renderSection = function (types) {
  const surf = 'M318 262 L345 184 L372 152 L400 142 L436 132 L470 96 L490 52 L500 58 L510 52 L532 96 L572 126 L600 122 L650 122 L678 98 L704 66 L730 92 L770 56 L800 108 L830 142 L950 142 L990 134 L1200 130';
  const spots = Object.entries(types).sort((a, b) => a[1].x - b[1].x).map(([k, t], i) =>
    `<g class="spot" role="button" tabindex="0" data-type="${k}" aria-pressed="false" aria-label="${i + 1} ${t.zh}" transform="translate(${t.x} ${t.y})"><title>${t.zh}</title><circle r="14"/><text y="5">${i + 1}</text></g>`).join('');
  return `<svg viewBox="0 0 1200 560" role="group" aria-label="地殼剖面示意圖">
<defs>
<pattern id="lime" width="28" height="16" patternUnits="userSpaceOnUse"><rect width="28" height="16" fill="#9fc3d6"/><path d="M0 0H28M0 8H28M7 0V8M21 8V16" stroke="#6f9bb2" fill="none"/></pattern>
<pattern id="sand" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#ecd592"/><circle cx="3" cy="3" r="1.1" fill="#b3954a"/><circle cx="9" cy="8" r="1.1" fill="#b3954a"/></pattern>
<pattern id="gran" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="#eba793"/><path d="M5 2v6M2 5h6M16 13v6M13 16h6" stroke="#c2705c" fill="none"/></pattern>
<pattern id="meta" width="30" height="14" patternUnits="userSpaceOnUse"><rect width="30" height="14" fill="#c6b2cf"/><path d="M0 7q7.500-7 15 0t15 0" stroke="#987fa6" fill="none"/></pattern>
<pattern id="crat" width="34" height="18" patternUnits="userSpaceOnUse"><rect width="34" height="18" fill="#dfa9b4"/><path d="M0 9q8.500-8 17 0t17 0" stroke="#b97a88" fill="none"/></pattern>
<pattern id="stripe" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#c8543c"/><rect width="8" height="3.500" fill="#5d5250"/></pattern>
<pattern id="lay" width="10" height="16" patternUnits="userSpaceOnUse"><rect width="10" height="16" fill="#8fa58a"/><rect width="10" height="4" y="3" fill="#3f4d43"/><rect width="10" height="2" y="11" fill="#d9e0cf"/></pattern>
<clipPath id="basin"><path d="M796 104 L830 142 L950 142 L990 134 L984 200 Q960 330 885 340 Q812 330 796 200Z"/></clipPath>
</defs>
<rect width="1200" height="560" fill="#dfeaec"/>
<rect y="150" width="374" height="140" fill="#7fb4cb"/>
<path d="M0 420H430V345H1200V560H0Z" fill="#e8956a"/>
<path d="M0 250 Q70 246 100 214 L128 200 L156 214 Q190 246 318 262 L760 560 H640 L300 330 Q200 316 128 262 Q70 312 0 318Z" fill="#54707a"/>
<path d="M0 318 Q70 312 128 262 Q200 316 300 330 L640 560 H0Z" fill="#e8956a"/>
<path d="M112 420 Q128 340 128 214 Q128 340 146 420Z" fill="#d6452b"/>
<path d="${surf} V350 H449 Z" fill="url(#meta)"/>
<path d="M318 262 L345 184 L372 152 L400 142 L418 137 L436 340Z" fill="#a9b3a2"/>
<path d="M360 200 L398 186 L412 262 L380 268Z" fill="#4c6b4d"/>
<path d="M768 350 L790 350 L800 480 Q900 520 1000 505 L1200 510 V130 L990 134 L960 240 L800 300 L782 350Z" fill="url(#crat)"/>
<path d="M534 100 L572 126 L600 122 L612 122 L604 262 L548 258Z" fill="url(#lime)"/>
<path d="M590 122 H662 Q648 142 626 142 Q602 142 590 122Z" fill="#fbfbf4" stroke="#c9cdbb"/>
<path d="M470 96 L490 52 L500 58 L510 52 L532 96 L572 126 L440 134Z" fill="#8f7f78"/>
<path d="M455 340 Q452 226 500 176 Q548 226 552 340 Q500 372 455 340Z" fill="url(#gran)"/>
<path d="M494 178 L497 58 H503 L506 178Z" fill="#d6452b"/>
<path d="M462 338 Q500 290 544 338 Q530 366 540 404 L516 388 Q484 368 462 338Z" fill="#d6452b"/>
<path d="M600 350 Q596 280 640 236 Q690 282 688 350Z" fill="url(#gran)"/>
<path d="M660 262 L702 196 M668 280 L722 222" stroke="#fff3e6" stroke-width="7"/>
<path d="M678 98 L704 66 L730 92 L770 56 L800 108" fill="none" stroke="#7b6388" stroke-width="5"/>
<path d="M676 160 Q704 96 732 150 Q768 92 798 158M672 188 Q704 128 732 180 Q768 122 798 190" fill="none" stroke="#7b6388" stroke-width="3"/>
<path d="M786 78 Q764 190 772 348" stroke="#26363c" stroke-width="3" stroke-dasharray="9 5" fill="none"/>
<path d="M776 100 L760 172 M770 170 L752 210" stroke="#f3c545" stroke-width="5"/>
<path d="M698 84 L710 170" stroke="#f7f3e6" stroke-width="5"/>
<g clip-path="url(#basin)">
<rect x="780" y="100" width="230" height="250" fill="#6d6a78"/>
<path d="M780 100H1010V190Q890 330 780 190Z" fill="#f0ece6"/>
<path d="M780 100H1010V176Q890 296 780 176Z" fill="url(#lime)"/>
<path d="M780 100H1010V150Q890 232 780 150Z" fill="url(#sand)"/>
<path d="M780 128Q890 194 1010 128V138Q890 206 780 138Z" fill="#2d3236"/>
</g>
<path d="M940 256 Q962 240 972 262 Q960 290 936 284Z" fill="#fff" stroke="#bbb"/>
<path d="M990 134 L1058 132 L1050 174 L1000 176Z" fill="url(#stripe)"/>
<path d="M992 214 L1030 208 L1024 262 L1000 268Z" fill="#8c3f35"/>
<path d="M976 306 Q1034 288 1094 306 L1078 354 Q1034 370 992 354Z" fill="url(#lay)"/>
<path d="M1070 131 H1102 L1090 330 L1087 560 H1083 L1080 330Z" fill="#40566b"/>
<path d="M1100 262 Q1126 246 1150 268 L1140 316 Q1122 326 1106 312Z" fill="#4d5a40"/><path d="M1120 318 L1112 510 H1126 L1130 318Z" fill="#d6452b"/>
<path d="M1140 130 H1174 L1164 300 L1160 510 H1152 L1150 300Z" fill="#f2e3a0" stroke="#c2a94c"/>
<path d="M412 139 L436 132 L456 111" stroke="#c0492b" stroke-width="11" fill="none"/>
<path d="${surf}" fill="none" stroke="#26363c" stroke-width="2"/>
<g class="labs">
<text class="lab" x="128" y="138">中洋脊</text><text class="lab" x="250" y="138">海洋</text><text class="lab" x="312" y="292" style="fill:#fff">海溝</text>
<text class="lab" x="500" y="36">火山弧</text><text class="lab" x="625" y="84">乾燥高原</text><text class="lab" x="738" y="40">造山帶</text><text class="lab" x="884" y="122">沉積盆地</text><text class="lab" x="1050" y="112">古老克拉通</text><text class="lab" x="1160" y="112">裂谷</text>
<text class="lab lt" transform="translate(496 432) rotate(34)">隱沒的海洋板塊</text><text class="lab" x="900" y="545">地幔</text>
</g>${spots}</svg>`;
};
