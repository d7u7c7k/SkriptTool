export type {
  AddonAvailability,
  AddonCategory,
  AddonCompatibility,
  AddonPackage,
  CustomAddonEntry,
  EnvironmentConfig,
  MinecraftVersion,
  SkriptRelease,
  SkriptVersion,
  VersionRangeSpec
} from "./types";
export { addonPackages, findAddonPackage } from "./addons";
export {
  MAX_CUSTOM_ADDONS,
  MAX_CUSTOM_SYNTAXES,
  addCustomAddon,
  createCustomAddonId,
  customAddonAvailability,
  customAddonPackage,
  customSyntaxPattern,
  customSyntaxSnippet,
  customSyntaxWhere,
  enabledCustomAddons,
  findCustomAddon,
  normalizeCustomAddon,
  normalizeCustomAddons,
  normalizeCustomSyntaxes,
  removeCustomAddon,
  toggleCustomAddon,
  updateCustomAddon,
  type CustomAddonInput,
  type CustomAddonMutation
} from "./customAddons";
export {
  addonNameFromFileName,
  manifestFromPluginYaml,
  parsePluginYaml,
  readAddonJar,
  type ParsedAddonJar,
  type PluginManifest
} from "./jarParser";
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
export {
  environmentSupportsRule,
  findNewerSyntaxRule,
  newerMinecraftSyntax,
  newerSkriptSyntax,
  newerSyntaxHits,
  versionRequirementLabel,
  versionSyntaxSummary,
  type NewerSyntaxRule
} from "./versionSyntax";
export { atLeast, compareVersions, expandWildcardVersion, isWildcardVersion } from "./versions";
export {
  checkInGameVersionLabel,
  createDefaultEnvironment,
  findEnvironmentAddon,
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
