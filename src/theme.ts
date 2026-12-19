// Design tokens. Token names are unchanged so existing screens keep working.

export const colors = {
  bg: "#000000",
  surface: "#141416",
  surfaceElevated: "#1C1C1F",
  surfaceGlass: "rgba(22, 22, 26, 0.88)",
  glassBorder: "rgba(255, 255, 255, 0.12)",

  ink: "#F5F7F6",
  foreground: "#E8ECEA",
  muted: "#8E9692",
  mutedSoft: "#1F2220",
  timeMuted: "#6F7873",

  line: "rgba(255, 255, 255, 0.08)",
  border: "rgba(255, 255, 255, 0.12)",

  green: "#00B85C",
  green2: "#16C96E",
  greenDark: "#5EEAA0", // high-contrast foreground on dark mint/tinted pills
  buttonGreen: "#00A651",
  mint: "rgba(0, 184, 92, 0.18)",
  mintPale: "#1C1C1F",
  accent: "rgba(0, 184, 92, 0.14)",

  chipBg: "#1C1C1F",
  chipBorder: "rgba(255, 255, 255, 0.09)",
  chipActiveBg: "#00B85C",
  chipActiveText: "#04140B",
  iconBtnBg: "#1C1C1F",

  destructive: "#F05B66",
  online: "#22C55E",
  bubbleOther: "#1C1C1F",
  bubbleOwn: "#008A45",
  bubbleOwnText: "#FFFFFF",

  navIdle: "#8A928E",
  tabActiveBg: "rgba(0, 184, 92, 0.22)",
  tabActiveFg: "#5EEAA0",

  placeholder: "#6A736E",
  badgeText: "#04140B",
};

// Manrope everywhere (loaded from assets/fonts via react-native.config.js).
export const font = {
  regular: "Manrope-Regular",
  medium: "Manrope-Medium",
  semibold: "Manrope-SemiBold",
  bold: "Manrope-Bold",
  extrabold: "Manrope-ExtraBold",
} as const;

export function fontForWeight(w: 400 | 500 | 600 | 700 | 800 | 750) {
  switch (w) {
    case 400:
      return font.regular;
    case 500:
      return font.medium;
    case 600:
      return font.semibold;
    case 800:
      return font.extrabold;
    default:
      return font.bold; // 700 + the web's 750
  }
}

export const type = {
  pageTitle: { fontFamily: font.extrabold, fontSize: 32, letterSpacing: -0.9 },
  sectionTitle: { fontFamily: font.bold, fontSize: 22, letterSpacing: -0.5 },
  kicker: {
    fontFamily: font.extrabold,
    fontSize: 10,
    letterSpacing: 1.6,
    color: colors.green,
  },
  roomName: { fontFamily: font.bold, fontSize: 15.5, color: colors.ink },
  preview: { fontFamily: font.medium, fontSize: 13.5, color: colors.muted },
  body: { fontFamily: font.regular, fontSize: 15, color: colors.ink },
  caption: { fontFamily: font.medium, fontSize: 11.5, color: colors.timeMuted },
} as const;

// Avatar colors tuned for dark surfaces. Same hash count as before,
// so a person keeps their color.
export const AV_PALETTES = [
  { bg: "#2E2114", fg: "#F5B869" },
  { bg: "#1B233D", fg: "#8AA8FF" },
  { bg: "#271F3A", fg: "#C0A3F7" },
  { bg: "#381B1E", fg: "#F48F97" },
  { bg: "#152E22", fg: "#5EEAA0" },
] as const;

export function paletteFor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return AV_PALETTES[h % AV_PALETTES.length];
}

// Same letters-only initials as the web's src/lib/initials.ts.
export function initialsOf(name: string | null | undefined): string {
  if (!name) return "?";
  const words = name
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}]+/u, ""))
    .filter((w) => /\p{L}/u.test(w));
  if (words.length === 0) return "?";
  const first = [...words[0]][0];
  if (words.length === 1) return first.toUpperCase();
  const last = [...words[words.length - 1]][0];
  return (first + last).toUpperCase();
}
