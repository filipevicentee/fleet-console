// Fleet's software sources, in words.
export const SOFTWARE_SOURCES: Record<string, string> = {
  programs: 'Program',
  apps: 'App',
  chrome_extensions: 'Browser extension',
  firefox_addons: 'Browser extension',
  safari_extensions: 'Browser extension',
  vscode_extensions: 'VS Code extension',
  homebrew_packages: 'Homebrew',
  pkg_packages: 'Package',
  ie_extensions: 'Browser extension',
}
export const softwareSource = (source: string) => SOFTWARE_SOURCES[source] ?? source
