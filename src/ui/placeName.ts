/**
 * Two-line stop name splitter (v3.3.1).
 *
 * Long venue names read faster when the qualifier sits on its own muted line:
 *   Bukchon Hanok Village
 *   Red Zone
 * The name is split at an existing separator only — no word is added, removed
 * or reworded, and the full official name stays in the title / aria labels.
 */

export interface SplitPlaceName {
  /** Bold first line. */
  primary: string;
  /** Smaller muted second line, or null when the name fits on one line. */
  secondary: string | null;
}

/** Names that need a hand-chosen break (same wording, just a clearer line split). */
const CURATED_SPLITS: Record<string, [string, string]> = {
  'N Seoul Tower Observatory': ['N Seoul Tower', 'Observatory'],
  'Lotte World Tower Seoul Sky': ['Lotte World Tower', 'Seoul Sky'],
};

export function splitPlaceName(name: string): SplitPlaceName {
  const curated = CURATED_SPLITS[name];
  if (curated) return { primary: curated[0], secondary: curated[1] };

  for (const separator of [' — ', ' & ', ' → ']) {
    const index = name.indexOf(separator);
    if (index > 0) {
      const primary = name.slice(0, index).trim();
      const secondary = name.slice(index + separator.length).trim();
      if (primary && secondary) return { primary, secondary };
    }
  }

  // "Sungnyemun Gate (Namdaemun)" → "Sungnyemun Gate" / "Namdaemun"
  const paren = name.indexOf(' (');
  if (paren > 0 && name.endsWith(')')) {
    const primary = name.slice(0, paren).trim();
    const secondary = name.slice(paren + 2, -1).trim();
    if (primary && secondary) return { primary, secondary };
  }

  return { primary: name, secondary: null };
}
