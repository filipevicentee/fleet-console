// Fleet's software sources, in words. Several sources can be one type to people.
const SOFTWARE_SOURCES: Record<string, string> = {
  programs: 'Program',
  apps: 'App',
  chrome_extensions: 'Browser extension',
  firefox_addons: 'Browser extension',
  safari_extensions: 'Browser extension',
  ie_extensions: 'Browser extension',
  vscode_extensions: 'VS Code extension',
  jetbrains_plugins: 'JetBrains plugin',
  adobe_plugins: 'Adobe plugin',
  homebrew_packages: 'Homebrew',
  pkg_packages: 'Package',
  chocolatey_packages: 'Chocolatey package',
  python_packages: 'Python package',
  npm_packages: 'npm package',
  go_binaries: 'Go program',
}
export const softwareSource = (source: string) => SOFTWARE_SOURCES[source] ?? source

export const SOFTWARE_TYPES = [...new Set(Object.values(SOFTWARE_SOURCES))].sort((a, b) => a.localeCompare(b))
export const sourcesOf = (types: string[]) => Object.keys(SOFTWARE_SOURCES).filter((s) => types.includes(SOFTWARE_SOURCES[s]))
