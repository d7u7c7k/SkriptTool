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
export { defaultMinecraftVersion, isYearBasedVersion, latestMinecraftVersion, minecraftVersions } from "./minecraft";
export { skriptReleases } from "./skript";
export { activeLegacyRules, legacyRules, type LegacyRule } from "./legacy";
export { atLeast, compareVersions } from "./versions";
export {
  createDefaultEnvironment,
  getAddonAvailability,
  getCompatibleAddons,
  getCompatibleSkriptReleases,
  getRecommendedSkriptVersion,
  inGameVersionLabel,
  inVersionSpec,
  legacyAndLatestHint,
  listAddonAvailability,
  parseInGameRange,
  resolveEnvironmentOnMinecraftChange,
  resolveEnvironmentOnSkriptChange,
  toggleAddon,
  versionRangeLabel
} from "./resolve";
