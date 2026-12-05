export type {
  AddonAvailability,
  AddonCategory,
  AddonCompatibility,
  AddonPackage,
  EnvironmentConfig,
  MinecraftVersion,
  SkriptRelease,
  SkriptVersion,
  VersionRangeSpec
} from "./types";
export { addonPackages, findAddonPackage } from "./addons";
export { addonSyntax, syntaxForAddon, type AddonSyntaxRule } from "./addonSyntax";
export { addonSnippets, addonSnippetsFor, allAddonSnippets } from "./addonSnippets";
export { coreSnippets } from "./snippets";
export {
  inVersionRange,
  resolveSnippet,
  snippetAvailableForEnvironment,
  type ResolvedSnippet,
  type SnippetDefinition,
  type SnippetGroup,
  type SnippetPlace,
  type SnippetVariant,
  type VersionRange
} from "./snippetTypes";
export {
  defaultMinecraftVersion,
  isSupportedMinecraftVersion,
  isYearBasedVersion,
  latestMinecraftVersion,
  minecraftVersionGroups,
  minecraftVersionOptionLabel,
  minecraftVersions,
  openYearLineMax,
  type MinecraftVersionGroup
} from "./minecraft";
export { skriptReleases } from "./skript";
export { activeLegacyRules, legacyRules, type LegacyRule } from "./legacy";
export { atLeast, compareVersions, expandWildcardVersion, isWildcardVersion } from "./versions";
export {
  checkInGameVersionLabel,
  createDefaultEnvironment,
  getAddonAvailability,
  getCompatibleAddons,
  getCompatibleSkriptReleases,
  getRecommendedSkriptVersion,
  inGameRangeIsOpen,
  inGameRangeTop,
  inGameVersionLabel,
  inVersionSpec,
  legacyAndLatestHint,
  listAddonAvailability,
  parseInGameRange,
  releaseSupportsMinecraft,
  resolveEnvironmentOnMinecraftChange,
  resolveEnvironmentOnSkriptChange,
  toggleAddon,
  versionRangeLabel
} from "./resolve";
