import { downloadText, readTextFile, sanitizeFilename } from '$lib/data/file-io'
import { importTheme, type ThemeImportResult, themeToJson } from '$lib/data/theme-store'
import type { CustomTheme, ThemeSpec } from '$lib/types'

export type { Theme, ThemeImportResult } from '$lib/data/theme-store'
export {
  isCustomThemeId,
  loadCustomThemes,
  loadTheme,
  nextCustomThemeId,
  SPACE_CHROMA,
  SPACE_LIGHTNESS,
  THEME_BASES,
  THEME_LINE_WIDTHS,
  THEME_NAME_MAX,
  THEME_ON_PRIMARY,
  THEME_RADIUS_MAX,
  THEME_SHADOWS,
  THEMES,
} from '$lib/data/theme-store'

export function exportTheme(spec: ThemeSpec): void {
  downloadText(themeToJson(spec), `${sanitizeFilename(spec.name) || 'theme'}.formula-theme.json`)
}

export async function importThemeFromFile(
  file: File,
  existing: CustomTheme[],
): Promise<ThemeImportResult> {
  return importTheme(await readTextFile(file), existing)
}
