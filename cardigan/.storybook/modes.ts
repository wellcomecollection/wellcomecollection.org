/**
 * Chromatic modes: each one adds a snapshot of every story it applies to.
 * https://www.chromatic.com/docs/modes/
 *
 * Applied to every story by the project-wide `chromatic.modes` parameter in
 * preview.jsx.
 *
 * The names match what Chromatic called these viewports before we moved to
 * modes, so the baselines carry over. Renaming one starts its history again.
 */
export const allModes = {
  // Between `md` (1024px) and `lg` (1440px)
  '1200px': { viewport: 1200 },
} as const;
