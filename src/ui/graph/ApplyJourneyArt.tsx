/** A small illustration for the Ready To Apply box: a student walking up the path to the university, with graduation caps thrown in the air. Pure
 * decoration, so hidden from screen readers; the walk and the flying caps stop for anyone who prefers reduced motion (see index.css). */
export function ApplyJourneyArt() {
  return (
    <svg className="apply-art" viewBox="0 0 600 170" role="presentation" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="apply-art-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7cc8ff" />
          <stop offset="0.7" stopColor="#ffe2c0" />
          <stop offset="1" stopColor="#ffd2a1" />
        </linearGradient>
        <radialGradient id="apply-art-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff6b0" />
          <stop offset="1" stopColor="#ffd23f" />
        </radialGradient>
      </defs>
      <rect width="600" height="170" fill="url(#apply-art-sky)" />
      <circle cx="96" cy="46" r="26" fill="url(#apply-art-sun)" />
      <circle cx="96" cy="46" r="38" fill="#fff6b0" opacity="0.35" />
      <g fill="#fff" opacity="0.9">
        <ellipse cx="250" cy="34" rx="30" ry="9" />
        <ellipse cx="270" cy="28" rx="20" ry="9" />
        <ellipse cx="520" cy="24" rx="26" ry="8" />
        <ellipse cx="538" cy="19" rx="16" ry="8" />
      </g>

      {/* hills and the path up to the university */}
      <path d="M0 128 Q120 96 250 122 T470 112 L600 120 L600 170 L0 170 Z" fill="#8fd18c" />
      <path d="M0 144 Q160 118 330 140 T600 136 L600 170 L0 170 Z" fill="#6fbf73" />
      <path d="M-10 170 C120 150 250 150 360 138 C420 131 450 128 470 124 L492 124 C470 134 440 140 380 150 C300 164 160 170 60 170 Z" fill="#f6e3bd" />
      <path d="M40 164 C150 156 260 152 360 142 C410 137 440 133 468 128" fill="none" stroke="#e8c98f" strokeWidth="2" strokeDasharray="6 7" strokeLinecap="round" />

      {/* the university */}
      <g>
        <rect x="396" y="70" width="168" height="58" fill="#f9ecd0" />
        <polygon points="388,72 480,34 572,72" fill="#b52436" />
        <polygon points="404,70 480,40 556,70" fill="#d6334b" />
        <circle cx="480" cy="58" r="7" fill="#fff6d6" stroke="#b52436" strokeWidth="2" />
        <g fill="#fffaf0" stroke="#e5cfa0" strokeWidth="1">
          <rect x="406" y="74" width="10" height="54" />
          <rect x="432" y="74" width="10" height="54" />
          <rect x="518" y="74" width="10" height="54" />
          <rect x="544" y="74" width="10" height="54" />
        </g>
        <rect x="462" y="92" width="36" height="36" rx="18" ry="18" fill="#7a3b1d" />
        <rect x="462" y="108" width="36" height="20" fill="#7a3b1d" />
        <rect x="474" y="96" width="12" height="32" fill="#a35a2c" />
        <rect x="452" y="128" width="56" height="5" fill="#e5cfa0" />
        <rect x="444" y="133" width="72" height="5" fill="#dcc08a" />
        <line x1="480" y1="34" x2="480" y2="14" stroke="#6b5a3a" strokeWidth="2" />
        <polygon points="480,14 500,19 480,25" fill="#ffd23f" />
      </g>

      {/* the student, walking */}
      <g className="apply-art__student">
        <ellipse cx="206" cy="146" rx="20" ry="4" fill="#000" opacity="0.14" />
        <line x1="203" y1="124" x2="196" y2="144" stroke="#2b2d42" strokeWidth="5" strokeLinecap="round" />
        <line x1="212" y1="124" x2="221" y2="143" stroke="#2b2d42" strokeWidth="5" strokeLinecap="round" />
        <ellipse cx="194" cy="146" rx="7" ry="3.5" fill="#fff" stroke="#2b2d42" strokeWidth="1.5" />
        <ellipse cx="224" cy="145" rx="7" ry="3.5" fill="#fff" stroke="#2b2d42" strokeWidth="1.5" />
        <rect x="186" y="96" width="12" height="26" rx="6" fill="#ff8a3d" />
        <rect x="193" y="92" width="28" height="36" rx="12" fill="#6d3bff" />
        <line x1="212" y1="102" x2="228" y2="112" stroke="#6d3bff" strokeWidth="6" strokeLinecap="round" />
        <circle cx="229" cy="113" r="4" fill="#f2c49b" />
        <circle cx="207" cy="80" r="13" fill="#f2c49b" />
        <path d="M194 79 C194 64 220 62 220 79 C214 72 202 72 194 79 Z" fill="#2b2d42" />
        <circle cx="212" cy="82" r="1.8" fill="#2b2d42" />
        <path d="M209 88 Q213 91 217 88" fill="none" stroke="#b5654a" strokeWidth="1.6" strokeLinecap="round" />
      </g>

      {/* graduation caps in the air */}
      <g className="apply-art__cap apply-art__cap--a">
        <polygon points="0,-6 18,0 0,6 -18,0" fill="#1f1f2e" transform="translate(412 26) rotate(-14)" />
        <path d="M-9 3 L-9 9 Q0 13 9 9 L9 3" fill="#2b2d42" transform="translate(412 26) rotate(-14)" />
        <line x1="0" y1="0" x2="14" y2="8" stroke="#ffd23f" strokeWidth="2" transform="translate(412 26) rotate(-14)" />
      </g>
      <g className="apply-art__cap apply-art__cap--b">
        <polygon points="0,-6 18,0 0,6 -18,0" fill="#1f1f2e" transform="translate(556 40) rotate(16)" />
        <path d="M-9 3 L-9 9 Q0 13 9 9 L9 3" fill="#2b2d42" transform="translate(556 40) rotate(16)" />
        <line x1="0" y1="0" x2="14" y2="8" stroke="#ffd23f" strokeWidth="2" transform="translate(556 40) rotate(16)" />
      </g>
      <g className="apply-art__cap apply-art__cap--c">
        <polygon points="0,-6 18,0 0,6 -18,0" fill="#b52436" transform="translate(350 58) rotate(-8)" />
        <path d="M-9 3 L-9 9 Q0 13 9 9 L9 3" fill="#8a1c2a" transform="translate(350 58) rotate(-8)" />
        <line x1="0" y1="0" x2="14" y2="8" stroke="#ffd23f" strokeWidth="2" transform="translate(350 58) rotate(-8)" />
      </g>

      {/* confetti and sparkles */}
      <g className="apply-art__confetti">
        <rect x="372" y="20" width="6" height="10" fill="#ff5d73" transform="rotate(20 375 25)" />
        <rect x="450" y="14" width="6" height="10" fill="#ffd23f" transform="rotate(-25 453 19)" />
        <rect x="520" y="52" width="6" height="10" fill="#4cc9a8" transform="rotate(35 523 57)" />
        <rect x="330" y="36" width="6" height="10" fill="#6d3bff" transform="rotate(-12 333 41)" />
        <rect x="586" y="64" width="6" height="10" fill="#ff8a3d" transform="rotate(28 589 69)" />
        <circle cx="395" cy="48" r="3" fill="#4cc9a8" />
        <circle cx="500" cy="22" r="3" fill="#ff5d73" />
        <circle cx="304" cy="64" r="3" fill="#ffd23f" />
      </g>
    </svg>
  );
}
