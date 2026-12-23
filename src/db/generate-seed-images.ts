import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

interface SceneSpec {
  filename: string;
  width: number;
  height: number;
  svg: string;
}

const SCENES: SceneSpec[] = [
  {
    filename: "sunset-coast.webp",
    width: 1080,
    height: 1080,
    svg: `<svg width="1080" height="1080" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1e1b4b"/>
          <stop offset="40%" stop-color="#9d174d"/>
          <stop offset="72%" stop-color="#f97316"/>
          <stop offset="100%" stop-color="#fde047"/>
        </linearGradient>
        <radialGradient id="sun" cx="50%" cy="62%" r="22%">
          <stop offset="0%" stop-color="#fffbeb" stop-opacity="1"/>
          <stop offset="45%" stop-color="#fbbf24" stop-opacity="0.9"/>
          <stop offset="100%" stop-color="#f97316" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#7c2d12"/>
          <stop offset="50%" stop-color="#311042"/>
          <stop offset="100%" stop-color="#0f172a"/>
        </linearGradient>
      </defs>
      <rect width="1080" height="720" fill="url(#sky)"/>
      <circle cx="540" cy="640" r="240" fill="url(#sun)"/>
      <circle cx="540" cy="640" r="95" fill="#fff7ed" opacity="0.92"/>
      <path d="M0 680 Q220 590 420 660 T820 640 L1080 685 L1080 730 L0 730 Z" fill="#1e1b4b" opacity="0.55"/>
      <rect y="700" width="1080" height="380" fill="url(#sea)"/>
      <ellipse cx="540" cy="760" rx="220" ry="18" fill="#fb923c" opacity="0.55"/>
      <ellipse cx="540" cy="820" rx="160" ry="12" fill="#fdba74" opacity="0.45"/>
      <ellipse cx="540" cy="880" rx="100" ry="8" fill="#fef08a" opacity="0.35"/>
      <path d="M0 720 Q180 695 360 720 T720 720 T1080 720" stroke="#fb923c" stroke-width="3" fill="none" opacity="0.4"/>
    </svg>`,
  },
  {
    filename: "alpine-mist.webp",
    width: 1080,
    height: 1350,
    svg: `<svg width="1080" height="1350" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0f172a"/>
          <stop offset="45%" stop-color="#334155"/>
          <stop offset="100%" stop-color="#cbd5e1"/>
        </linearGradient>
      </defs>
      <rect width="1080" height="1350" fill="url(#g)"/>
      <circle cx="820" cy="260" r="78" fill="#f8fafc" opacity="0.88"/>
      <polygon points="-50,1050 280,520 590,1050" fill="#1e293b"/>
      <polygon points="280,520 355,660 220,680" fill="#e2e8f0" opacity="0.85"/>
      <polygon points="340,1150 740,420 1140,1150" fill="#0f172a"/>
      <polygon points="740,420 845,620 670,635" fill="#f1f5f9" opacity="0.9"/>
      <rect y="940" width="1080" height="410" fill="#020617" opacity="0.72"/>
      <ellipse cx="540" cy="960" rx="640" ry="90" fill="#cbd5e1" opacity="0.28"/>
      <ellipse cx="420" cy="1060" rx="520" ry="60" fill="#94a3b8" opacity="0.2"/>
    </svg>`,
  },
  {
    filename: "urban-neon.webp",
    width: 1080,
    height: 1080,
    svg: `<svg width="1080" height="1080" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#09090b"/>
          <stop offset="50%" stop-color="#1e1b4b"/>
          <stop offset="100%" stop-color="#4c0519"/>
        </linearGradient>
      </defs>
      <rect width="1080" height="1080" fill="url(#bg)"/>
      <rect x="90" y="210" width="220" height="870" fill="#0f172a" stroke="#38bdf8" stroke-width="3" opacity="0.9"/>
      <rect x="350" y="120" width="290" height="960" fill="#09090b" stroke="#f43f5e" stroke-width="3" opacity="0.95"/>
      <rect x="690" y="280" width="270" height="800" fill="#111827" stroke="#a855f7" stroke-width="3" opacity="0.9"/>
      <circle cx="200" cy="360" r="54" fill="#38bdf8" opacity="0.35"/>
      <circle cx="500" cy="310" r="85" fill="#f43f5e" opacity="0.4"/>
      <circle cx="820" cy="480" r="68" fill="#c084fc" opacity="0.35"/>
      <rect x="410" y="240" width="170" height="18" rx="9" fill="#fb7185"/>
      <rect x="410" y="290" width="120" height="14" rx="7" fill="#38bdf8"/>
      <rect x="130" y="470" width="140" height="12" rx="6" fill="#22d3ee" opacity="0.8"/>
      <rect x="740" y="560" width="160" height="14" rx="7" fill="#e879f9" opacity="0.8"/>
      <path d="M0 950 L1080 950" stroke="#f43f5e" stroke-width="6" opacity="0.7"/>
      <path d="M0 980 L1080 980" stroke="#38bdf8" stroke-width="4" opacity="0.5"/>
    </svg>`,
  },
  {
    filename: "coffee-minimal.webp",
    width: 1080,
    height: 1080,
    svg: `<svg width="1080" height="1080" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="table" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f5ebe0"/>
          <stop offset="100%" stop-color="#d5bdaf"/>
        </linearGradient>
      </defs>
      <rect width="1080" height="1080" fill="url(#table)"/>
      <circle cx="540" cy="540" r="290" fill="#e3d5ca"/>
      <circle cx="540" cy="540" r="230" fill="#fffaf5" stroke="#d6ccc2" stroke-width="10"/>
      <circle cx="540" cy="540" r="185" fill="#6f4e37"/>
      <circle cx="540" cy="540" r="165" fill="#8b5e3c"/>
      <path d="M540 430 C590 480 610 530 540 620 C470 530 490 480 540 430 Z" fill="#f5ebe0" opacity="0.92"/>
      <path d="M540 465 C570 505 582 535 540 595 C498 535 510 505 540 465 Z" fill="#8b5e3c" opacity="0.65"/>
      <rect x="755" y="510" width="90" height="60" rx="30" fill="none" stroke="#fffaf5" stroke-width="24"/>
      <rect x="120" y="130" width="220" height="290" rx="18" fill="#ffffff" opacity="0.7" transform="rotate(-8 230 275)"/>
      <rect x="155" y="180" width="150" height="16" rx="8" fill="#a98467" opacity="0.5" transform="rotate(-8 230 275)"/>
      <rect x="155" y="218" width="110" height="12" rx="6" fill="#a98467" opacity="0.35" transform="rotate(-8 230 275)"/>
    </svg>`,
  },
  {
    filename: "architecture-arch.webp",
    width: 1080,
    height: 1350,
    svg: `<svg width="1080" height="1350" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="wall" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f9dcc4"/>
          <stop offset="100%" stop-color="#e07a5f"/>
        </linearGradient>
        <linearGradient id="sky2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0284c7"/>
          <stop offset="100%" stop-color="#bae6fd"/>
        </linearGradient>
      </defs>
      <rect width="1080" height="1350" fill="url(#wall)"/>
      <path d="M220 1350 L220 560 A320 320 0 0 1 860 560 L860 1350 Z" fill="url(#sky2)"/>
      <path d="M310 1350 L310 610 A230 230 0 0 1 770 610 L770 1350 Z" fill="#fef3c7" opacity="0.35"/>
      <polygon points="0,0 1080,0 1080,320 0,680" fill="#7c2d12" opacity="0.16"/>
      <rect x="220" y="1060" width="640" height="290" fill="#d97706" opacity="0.22"/>
    </svg>`,
  },
  {
    filename: "botanical-green.webp",
    width: 1080,
    height: 1080,
    svg: `<svg width="1080" height="1080" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="leafBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#052e16"/>
          <stop offset="60%" stop-color="#14532d"/>
          <stop offset="100%" stop-color="#166534"/>
        </linearGradient>
      </defs>
      <rect width="1080" height="1080" fill="url(#leafBg)"/>
      <ellipse cx="320" cy="420" rx="260" ry="120" fill="#22c55e" opacity="0.38" transform="rotate(-32 320 420)"/>
      <ellipse cx="740" cy="360" rx="290" ry="135" fill="#4ade80" opacity="0.3" transform="rotate(28 740 360)"/>
      <ellipse cx="560" cy="700" rx="340" ry="150" fill="#16a34a" opacity="0.45" transform="rotate(-14 560 700)"/>
      <ellipse cx="540" cy="540" rx="220" ry="340" fill="#15803d" opacity="0.72" transform="rotate(18 540 540)"/>
      <line x1="430" y1="860" x2="650" y2="220" stroke="#bbf7d0" stroke-width="6" opacity="0.6"/>
      <circle cx="480" cy="440" r="14" fill="#dcfce7" opacity="0.8"/>
      <circle cx="620" cy="560" r="10" fill="#dcfce7" opacity="0.7"/>
      <circle cx="520" cy="640" r="8" fill="#dcfce7" opacity="0.65"/>
    </svg>`,
  },
  {
    filename: "desert-dunes.webp",
    width: 1080,
    height: 1080,
    svg: `<svg width="1080" height="1080" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="dSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0ea5e9"/>
          <stop offset="65%" stop-color="#fde68a"/>
          <stop offset="100%" stop-color="#fb923c"/>
        </linearGradient>
      </defs>
      <rect width="1080" height="650" fill="url(#dSky)"/>
      <path d="M0 590 Q280 430 560 560 T1080 510 L1080 1080 L0 1080 Z" fill="#f59e0b"/>
      <path d="M0 710 Q340 550 680 710 T1080 650 L1080 1080 L0 1080 Z" fill="#d97706"/>
      <path d="M0 840 Q420 710 820 860 T1080 820 L1080 1080 L0 1080 Z" fill="#92400e"/>
      <circle cx="840" cy="210" r="72" fill="#fffbeb" opacity="0.9"/>
    </svg>`,
  },
  {
    filename: "golden-portrait.webp",
    width: 1080,
    height: 1080,
    svg: `<svg width="1080" height="1080" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="gGlow" cx="65%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#fef08a"/>
          <stop offset="45%" stop-color="#fb923c"/>
          <stop offset="100%" stop-color="#451a03"/>
        </radialGradient>
      </defs>
      <rect width="1080" height="1080" fill="url(#gGlow)"/>
      <circle cx="540" cy="430" r="155" fill="#1c1917" opacity="0.88"/>
      <path d="M230 1080 C250 760 360 640 540 640 C720 640 830 760 850 1080 Z" fill="#1c1917" opacity="0.9"/>
      <circle cx="770" cy="240" r="140" fill="#fef9c3" opacity="0.32"/>
      <circle cx="240" cy="760" r="90" fill="#fed7aa" opacity="0.22"/>
    </svg>`,
  },
  {
    filename: "ocean-aerial.webp",
    width: 1080,
    height: 1080,
    svg: `<svg width="1080" height="1080" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="oc" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#082f49"/>
          <stop offset="55%" stop-color="#0284c7"/>
          <stop offset="100%" stop-color="#2dd4bf"/>
        </linearGradient>
      </defs>
      <rect width="1080" height="1080" fill="url(#oc)"/>
      <path d="M0 780 Q240 660 480 760 T1080 680 L1080 1080 L0 1080 Z" fill="#fef3c7" opacity="0.9"/>
      <path d="M0 740 Q240 620 480 720 T1080 640" stroke="#ffffff" stroke-width="24" fill="none" opacity="0.85"/>
      <path d="M0 640 Q270 530 540 620 T1080 540" stroke="#e0f2fe" stroke-width="14" fill="none" opacity="0.6"/>
      <path d="M0 500 Q300 410 600 490 T1080 420" stroke="#bae6fd" stroke-width="8" fill="none" opacity="0.4"/>
    </svg>`,
  },
  {
    filename: "studio-camera.webp",
    width: 1080,
    height: 1080,
    svg: `<svg width="1080" height="1080" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="st" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#18181b"/>
          <stop offset="100%" stop-color="#3f3f46"/>
        </linearGradient>
      </defs>
      <rect width="1080" height="1080" fill="url(#st)"/>
      <rect x="190" y="310" width="700" height="470" rx="56" fill="#27272a" stroke="#71717a" stroke-width="8"/>
      <rect x="330" y="240" width="210" height="80" rx="22" fill="#3f3f46"/>
      <circle cx="540" cy="545" r="185" fill="#09090b" stroke="#a1a1aa" stroke-width="14"/>
      <circle cx="540" cy="545" r="130" fill="#1e1b4b" stroke="#6366f1" stroke-width="6"/>
      <circle cx="540" cy="545" r="76" fill="#0f172a"/>
      <circle cx="495" cy="495" r="28" fill="#38bdf8" opacity="0.65"/>
      <circle cx="785" cy="400" r="22" fill="#f43f5e"/>
    </svg>`,
  },
  {
    filename: "story-golden.webp",
    width: 720,
    height: 1280,
    svg: `<svg width="720" height="1280" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="sg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#7c2d12"/>
          <stop offset="45%" stop-color="#ea580c"/>
          <stop offset="100%" stop-color="#fde047"/>
        </linearGradient>
      </defs>
      <rect width="720" height="1280" fill="url(#sg)"/>
      <circle cx="360" cy="520" r="170" fill="#fff7ed" opacity="0.88"/>
      <path d="M0 940 Q220 820 440 920 T720 870 L720 1280 L0 1280 Z" fill="#1c1917" opacity="0.82"/>
    </svg>`,
  },
  {
    filename: "story-night.webp",
    width: 720,
    height: 1280,
    svg: `<svg width="720" height="1280" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="sn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#020617"/>
          <stop offset="60%" stop-color="#312e81"/>
          <stop offset="100%" stop-color="#be185d"/>
        </linearGradient>
      </defs>
      <rect width="720" height="1280" fill="url(#sn)"/>
      <circle cx="520" cy="240" r="64" fill="#f8fafc" opacity="0.9"/>
      <circle cx="160" cy="310" r="4" fill="#fff"/>
      <circle cx="290" cy="180" r="5" fill="#fff"/>
      <circle cx="420" cy="340" r="3" fill="#fff"/>
      <rect x="60" y="760" width="140" height="520" fill="#09090b"/>
      <rect x="240" y="640" width="190" height="640" fill="#0f172a"/>
      <rect x="470" y="710" width="190" height="570" fill="#09090b"/>
    </svg>`,
  },
];

const AVATARS = [
  { filename: "avatar-camila.webp", c1: "#f97316", c2: "#db2777", initials: "CL" },
  { filename: "avatar-mateo.webp", c1: "#0ea5e9", c2: "#6366f1", initials: "MF" },
  { filename: "avatar-sofia.webp", c1: "#10b981", c2: "#0d9488", initials: "SB" },
  { filename: "avatar-diego.webp", c1: "#f59e0b", c2: "#ef4444", initials: "DN" },
  { filename: "avatar-valeria.webp", c1: "#8b5cf6", c2: "#ec4899", initials: "VS" },
  { filename: "avatar-admin.webp", c1: "#18181b", c2: "#52525b", initials: "AL" },
];

async function main() {
  const outDir = path.join(process.cwd(), "public", "seed");
  await fs.mkdir(outDir, { recursive: true });

  for (const scene of SCENES) {
    const outPath = path.join(outDir, scene.filename);
    await sharp(Buffer.from(scene.svg))
      .resize(scene.width, scene.height)
      .webp({ quality: 84 })
      .toFile(outPath);
  }

  for (const av of AVATARS) {
    const svg = `<svg width="320" height="320" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="av" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${av.c1}"/>
          <stop offset="100%" stop-color="${av.c2}"/>
        </linearGradient>
      </defs>
      <rect width="320" height="320" fill="url(#av)"/>
      <circle cx="160" cy="126" r="56" fill="#ffffff" opacity="0.22"/>
      <path d="M64 320 C76 228 112 196 160 196 C208 196 244 228 256 320 Z" fill="#ffffff" opacity="0.22"/>
      <text x="160" y="182" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="76" fill="#ffffff">${av.initials}</text>
    </svg>`;
    await sharp(Buffer.from(svg))
      .resize(320, 320)
      .webp({ quality: 88 })
      .toFile(path.join(outDir, av.filename));
  }

  console.log(`Generated ${SCENES.length + AVATARS.length} seed WebP images in public/seed/`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
