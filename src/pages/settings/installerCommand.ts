// The command that builds an agent installer.
// Windows: the agent without a tray app of its own. The tray icon is Indie Services, which Fleet
// installs from the App catalog. macOS: Fleet's own command, with Fleet's tray app, until Indie
// Services runs on Macs.
// Both carry the lab's certificate, which agents need to trust the server.

// Paths on the machine that builds installers: the fleet folder in the admin PC's WSL.
const BUILD_MACHINE = {
  fleetctl: './build/fleetctl',
  serverCertificate: '/mnt/c/Users/admin/fleet-deployment/rootCA.pem',
  windowsOutfile: '/mnt/c/Users/admin/Downloads/fleet-custom.msi',
}

export type InstallerPlatform = 'windows' | 'macos'

export function installerCommand(platform: InstallerPlatform, { serverUrl, secret, scripts }: { serverUrl: string; secret: string; scripts: boolean }) {
  const common = scripts ? '--enable-scripts ' : ''
  const target = `--fleet-url=${serverUrl} --enroll-secret=${secret} --fleet-certificate=${BUILD_MACHINE.serverCertificate}`
  if (platform === 'windows') {
    const { fleetctl, windowsOutfile } = BUILD_MACHINE
    return {
      text: `${fleetctl} package --type=msi ${common}${target} --outfile ${windowsOutfile}`,
      help: `Run it in the Linux (WSL) terminal on the admin PC, from the fleet folder, with Docker running. It builds the agent without a tray icon: that comes with Indie Services, from the App catalog. The agent keeps itself up to date from Fleet's own update server. The installer is saved as ${windowsOutfile}.`,
    }
  }
  return {
    text: `fleetctl package --type=pkg ${common}--fleet-desktop ${target}`,
    help: "Fleet's own command: the installer has Fleet's tray app and updates itself. It is saved as fleet-osquery.pkg in the folder you run it from.",
  }
}
