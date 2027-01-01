"use client";

import React from "react";

/**
 * Signature Full-Viewport Botanical & Handcrafted Embroidery System.
 * Renders at z-0 over html's warm ivory canvas (#F7F2E7) and directly behind
 * the z-10 application shell so layered sage, celadon, muted teal, and
 * restrained dusty-blush botanical illustrations remain visibly woven across
 * every screen without obscuring clinical legibility.
 */
export function BotanicalBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#F5EDE0]"
    >
      {/* Multi-layered warm ivory, sage, celadon & restrained blush washes */}
      <div
        className="absolute inset-0"
        style={{
          background: [
            "radial-gradient(1100px 760px at 6% 8%, rgba(169, 200, 173, 0.58) 0%, rgba(245, 237, 224, 0) 64%)",
            "radial-gradient(1040px 780px at 94% 14%, rgba(138, 194, 196, 0.48) 0%, rgba(245, 237, 224, 0) 62%)",
            "radial-gradient(960px 700px at 14% 94%, rgba(224, 178, 174, 0.46) 0%, rgba(245, 237, 224, 0) 62%)",
            "radial-gradient(880px 640px at 86% 90%, rgba(176, 203, 179, 0.44) 0%, rgba(245, 237, 224, 0) 64%)",
            "radial-gradient(760px 520px at 50% 48%, rgba(255, 252, 245, 0.62) 0%, rgba(245, 237, 224, 0) 74%)",
          ].join(", "),
        }}
      />

      {/* Tactile heirloom linen weave & subtle cross-stitch texture */}
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.46]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="botanical-linen-weave"
            width="44"
            height="44"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 11H44M0 33H44M11 0V44M33 0V44"
              stroke="#C4B9A2"
              strokeWidth="0.5"
              strokeOpacity="0.32"
            />
            <circle cx="11" cy="11" r="0.95" fill="#5A7A60" opacity="0.38" />
            <circle cx="33" cy="33" r="0.85" fill="#00696D" opacity="0.30" />
            <path
              d="M31.4 11H34.6M33 9.4V12.6"
              stroke="#C88D89"
              strokeWidth="0.75"
              opacity="0.40"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#botanical-linen-weave)" />
      </svg>

      {/* Full-canvas botanical branches, layered leaves, florals & embroidered threads */}
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1440 960"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="sage-silk-ribbon" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#AFC7B2" stopOpacity="0.32" />
            <stop offset="50%" stopColor="#93C7C9" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#DFB9B5" stopOpacity="0.28" />
          </linearGradient>
        </defs>

        {/* Flowing organic silk ribbon & double embroidery stitch path */}
        <path
          d="M-100 810C220 635 490 705 780 485C1070 265 1260 135 1560 185"
          stroke="url(#sage-silk-ribbon)"
          strokeWidth="92"
          strokeLinecap="round"
        />
        <path
          d="M-90 818C230 643 500 713 790 493C1080 273 1270 143 1570 193"
          stroke="#5A7A60"
          strokeWidth="1.3"
          strokeDasharray="6 6"
          strokeOpacity="0.52"
        />
        <path
          d="M-82 827C238 652 508 722 798 502C1088 282 1278 152 1578 202"
          stroke="#00696D"
          strokeWidth="0.95"
          strokeDasharray="2 5"
          strokeOpacity="0.36"
        />

        {/* Secondary stitched stem sweeping softly across the middle field */}
        <path
          d="M120 -30C310 155 270 375 495 510C740 655 1045 605 1365 935"
          stroke="#5A7A60"
          strokeWidth="1.2"
          strokeDasharray="4 5"
          strokeOpacity="0.38"
        />

        {/* Subtle mid-canvas translucent botanical silhouette leaves (depth layer) */}
        <g opacity="0.34">
          <path
            d="M455 220C505 170 572 168 612 206C566 248 500 252 455 220Z"
            fill="#C7DBC8"
            stroke="#5A7A60"
            strokeWidth="1"
          />
          <path
            d="M660 660C614 606 544 596 496 632C542 680 612 692 660 660Z"
            fill="#C2E3E4"
            stroke="#00696D"
            strokeWidth="1"
          />
          <path
            d="M785 150C834 114 894 118 932 156C884 192 824 190 785 150Z"
            fill="#DCE7DC"
            stroke="#5A7A60"
            strokeWidth="1"
          />
        </g>

        {/* UPPER-LEFT BOTANICAL BRANCH */}
        <g opacity="0.92">
          <path
            d="M-24 164C88 142 186 108 292 40C336 12 374 -8 408 -26"
            stroke="#1B4332"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M-18 172C94 150 192 116 298 48"
            stroke="#5A7A60"
            strokeWidth="1.05"
            strokeDasharray="4 4"
          />
          <path
            d="M158 120C214 146 270 144 316 118"
            stroke="#1B4332"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <path
            d="M74 142C44 100 50 56 88 34C120 64 114 108 74 142Z"
            fill="#BBD4BE"
            fillOpacity="0.82"
            stroke="#1B4332"
            strokeWidth="1.35"
          />
          <path
            d="M76 134L84 48"
            stroke="#1B4332"
            strokeWidth="0.95"
            strokeDasharray="3 2.5"
          />
          <path
            d="M164 106C142 62 158 24 198 10C226 44 210 86 164 106Z"
            fill="#B6DDE0"
            fillOpacity="0.74"
            stroke="#00696D"
            strokeWidth="1.35"
          />
          <path
            d="M168 99L192 24"
            stroke="#00696D"
            strokeWidth="0.9"
            strokeDasharray="3 2.5"
          />
          <path
            d="M196 132C228 164 274 170 310 146C280 114 234 110 196 132Z"
            fill="#D4E4D5"
            fillOpacity="0.82"
            stroke="#5A7A60"
            strokeWidth="1.25"
          />
          <path
            d="M206 134L296 144"
            stroke="#5A7A60"
            strokeWidth="0.9"
            strokeDasharray="2.5 2.5"
          />
          <g transform="translate(292 40)">
            <circle cx="0" cy="-10" r="6" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.15" />
            <circle cx="9.5" cy="-3" r="6" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.15" />
            <circle cx="6" cy="8.5" r="6" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.15" />
            <circle cx="-6" cy="8.5" r="6" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.15" />
            <circle cx="-9.5" cy="-3" r="6" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.15" />
            <circle cx="0" cy="0" r="3.8" fill="#C88D89" />
            <circle cx="0" cy="0" r="1.5" fill="#6E3B39" />
          </g>
          <circle cx="316" cy="118" r="4.8" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.1" />
        </g>

        {/* GRAND RIGHT-CANVAS BOTANICAL BOUGH */}
        <g opacity="0.95">
          <path
            d="M1414 -28C1318 82 1268 188 1260 308C1252 434 1184 558 1068 672C1018 720 962 762 898 794"
            stroke="#1B4332"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <path
            d="M1402 -20C1306 90 1256 196 1248 316C1240 442 1172 566 1056 680"
            stroke="#5A7A60"
            strokeWidth="1.2"
            strokeDasharray="4.5 4"
            strokeLinecap="round"
          />

          <path
            d="M1264 252C1186 220 1112 224 1044 264"
            stroke="#1B4332"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M1238 398C1294 374 1354 384 1412 424"
            stroke="#1B4332"
            strokeWidth="1.45"
            strokeLinecap="round"
          />
          <path
            d="M1168 552C1096 534 1030 548 972 592"
            stroke="#1B4332"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M1210 510C1278 526 1338 564 1384 618"
            stroke="#00696D"
            strokeWidth="1.35"
            strokeLinecap="round"
          />

          {/* Layered eucalyptus & sage leaves */}
          <g>
            <path
              d="M1324 88C1266 56 1206 72 1176 118C1232 148 1292 132 1324 88Z"
              fill="#BBD4BE"
              fillOpacity="0.84"
              stroke="#1B4332"
              strokeWidth="1.45"
            />
            <path
              d="M1316 92L1192 114"
              stroke="#1B4332"
              strokeWidth="1.05"
              strokeDasharray="3.5 2.5"
            />
            <path
              d="M1274 98L1254 78M1248 103L1224 86M1264 101L1248 122"
              stroke="#1B4332"
              strokeWidth="0.85"
              strokeOpacity="0.6"
            />
          </g>

          <g>
            <path
              d="M1276 196C1334 162 1396 172 1432 214C1378 248 1316 238 1276 196Z"
              fill="#B6DDE0"
              fillOpacity="0.78"
              stroke="#00696D"
              strokeWidth="1.45"
            />
            <path
              d="M1286 198L1416 211"
              stroke="#00696D"
              strokeWidth="1.05"
              strokeDasharray="3.5 2.5"
            />
          </g>

          <g>
            <path
              d="M1196 236C1144 196 1084 198 1044 236C1096 274 1156 272 1196 236Z"
              fill="#D4E4D5"
              fillOpacity="0.82"
              stroke="#1B4332"
              strokeWidth="1.4"
            />
            <path
              d="M1186 236L1058 236"
              stroke="#5A7A60"
              strokeWidth="1"
              strokeDasharray="3 2.5"
            />
          </g>

          <g>
            <path
              d="M1254 334C1192 308 1132 322 1094 364C1154 394 1216 378 1254 334Z"
              fill="#BBD4BE"
              fillOpacity="0.84"
              stroke="#1B4332"
              strokeWidth="1.45"
            />
            <path
              d="M1244 337L1110 361"
              stroke="#1B4332"
              strokeWidth="1"
              strokeDasharray="3 2.5"
            />
          </g>

          <g>
            <path
              d="M1274 420C1328 408 1376 428 1402 468C1348 486 1296 466 1274 420Z"
              fill="#D4E4D5"
              fillOpacity="0.82"
              stroke="#5A7A60"
              strokeWidth="1.35"
            />
            <path
              d="M1282 426L1388 462"
              stroke="#5A7A60"
              strokeWidth="0.95"
              strokeDasharray="2.5 2.5"
            />
          </g>

          <g>
            <path
              d="M1156 516C1104 490 1046 498 1012 536C1064 566 1122 558 1156 516Z"
              fill="#B6DDE0"
              fillOpacity="0.75"
              stroke="#00696D"
              strokeWidth="1.35"
            />
            <path
              d="M1146 518L1026 534"
              stroke="#00696D"
              strokeWidth="0.95"
              strokeDasharray="3 2.5"
            />
          </g>

          <g>
            <path
              d="M1070 662C1018 640 966 654 940 694C992 718 1044 704 1070 662Z"
              fill="#BBD4BE"
              fillOpacity="0.80"
              stroke="#1B4332"
              strokeWidth="1.35"
            />
          </g>

          {/* Blush Apothecary Blossoms & Embroidered Knots */}
          <g transform="translate(1044 264)">
            <circle cx="0" cy="-11" r="6.5" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.25" />
            <circle cx="10.5" cy="-3.5" r="6.5" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.25" />
            <circle cx="6.5" cy="9" r="6.5" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.25" />
            <circle cx="-6.5" cy="9" r="6.5" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.25" />
            <circle cx="-10.5" cy="-3.5" r="6.5" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.25" />
            <circle cx="0" cy="0" r="4.5" fill="#D49C98" stroke="#6E3B39" strokeWidth="0.85" />
            <circle cx="-1.5" cy="-1" r="1" fill="#6E3B39" />
            <circle cx="1.6" cy="1.2" r="1" fill="#6E3B39" />
          </g>

          <g transform="translate(972 592)">
            <circle cx="0" cy="-9" r="5.5" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.2" />
            <circle cx="8.5" cy="-2.5" r="5.5" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.2" />
            <circle cx="5.2" cy="7.5" r="5.5" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.2" />
            <circle cx="-5.2" cy="7.5" r="5.5" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.2" />
            <circle cx="-8.5" cy="-2.5" r="5.5" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.2" />
            <circle cx="0" cy="0" r="3.6" fill="#C88D89" />
          </g>

          <g transform="translate(1384 618)">
            <circle cx="0" cy="0" r="8" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.2" />
            <circle cx="0" cy="0" r="3.2" fill="#C88D89" />
          </g>

          <circle cx="898" cy="794" r="6" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.25" />
          <circle cx="1172" cy="154" r="3.2" fill="#C88D89" />
          <circle cx="1310" cy="348" r="3.2" fill="#5A7A60" />
          <circle cx="1116" cy="602" r="3" fill="#00696D" />
        </g>

        {/* BOTTOM-LEFT ASCENDING BOTANICAL BOUGH */}
        <g opacity="0.92">
          <path
            d="M24 980C102 854 148 734 162 602C174 484 246 392 358 332C398 310 434 294 468 282"
            stroke="#1B4332"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M36 974C114 848 160 728 174 596C186 478 258 386 370 326"
            stroke="#5A7A60"
            strokeWidth="1.15"
            strokeDasharray="4.5 4"
          />
          <path
            d="M154 662C222 652 288 674 342 722"
            stroke="#1B4332"
            strokeWidth="1.45"
            strokeLinecap="round"
          />
          <path
            d="M198 486C136 462 84 468 38 498"
            stroke="#00696D"
            strokeWidth="1.35"
            strokeLinecap="round"
          />

          <g>
            <path
              d="M114 812C54 784 18 734 26 682C76 704 110 752 114 812Z"
              fill="#BBD4BE"
              fillOpacity="0.82"
              stroke="#1B4332"
              strokeWidth="1.4"
            />
            <path
              d="M106 800L36 696"
              stroke="#1B4332"
              strokeWidth="1"
              strokeDasharray="3.5 2.5"
            />
          </g>

          <g>
            <path
              d="M168 628C228 608 284 624 316 666C260 690 204 674 168 628Z"
              fill="#B6DDE0"
              fillOpacity="0.76"
              stroke="#00696D"
              strokeWidth="1.4"
            />
            <path
              d="M178 632L302 660"
              stroke="#00696D"
              strokeWidth="1"
              strokeDasharray="3.5 2.5"
            />
          </g>

          <g>
            <path
              d="M204 494C158 446 144 394 164 344C212 378 226 434 204 494Z"
              fill="#D4E4D5"
              fillOpacity="0.82"
              stroke="#5A7A60"
              strokeWidth="1.35"
            />
            <path
              d="M200 482L168 358"
              stroke="#5A7A60"
              strokeWidth="0.95"
              strokeDasharray="3 2.5"
            />
          </g>

          <g>
            <path
              d="M276 382C324 374 366 392 388 428C342 442 300 424 276 382Z"
              fill="#BBD4BE"
              fillOpacity="0.78"
              stroke="#1B4332"
              strokeWidth="1.3"
            />
          </g>

          <g transform="translate(342 722)">
            <circle cx="0" cy="-9" r="5.5" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.2" />
            <circle cx="8.5" cy="-2.5" r="5.5" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.2" />
            <circle cx="5.2" cy="7.5" r="5.5" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.2" />
            <circle cx="-5.2" cy="7.5" r="5.5" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.2" />
            <circle cx="-8.5" cy="-2.5" r="5.5" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.2" />
            <circle cx="0" cy="0" r="3.4" fill="#C88D89" />
          </g>

          <g transform="translate(468 282)">
            <circle cx="0" cy="0" r="7" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.2" />
            <circle cx="0" cy="0" r="2.8" fill="#C88D89" />
          </g>

          <circle cx="38" cy="498" r="5.5" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.15" />
        </g>

        {/* LOWER-RIGHT DELICATE FERNS & EMBROIDERY KNOTS */}
        <g opacity="0.80">
          <path
            d="M1460 884C1370 842 1286 824 1188 836"
            stroke="#1B4332"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M1320 838C1294 802 1260 784 1222 786C1244 820 1278 838 1320 838Z"
            fill="#BBD4BE"
            fillOpacity="0.74"
            stroke="#1B4332"
            strokeWidth="1.2"
          />
          <path
            d="M1264 832C1246 864 1218 886 1184 892C1206 858 1234 838 1264 832Z"
            fill="#B6DDE0"
            fillOpacity="0.68"
            stroke="#00696D"
            strokeWidth="1.2"
          />
          <circle cx="1188" cy="836" r="5" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.15" />
        </g>
      </svg>

      {/* Heirloom double-stitched viewport frame */}
      <div className="absolute inset-2.5 sm:inset-4 rounded-[22px] border border-dashed border-[#5A7A60]/42" />
      <div className="absolute inset-4 sm:inset-6 rounded-[18px] border border-[#1B4332]/14" />
    </div>
  );
}
