// The command that builds an agent installer, as the fork's Add hosts dialog gives it.
// Windows: our own fleetctl with our tray app inside, so agent updates are off (Fleet's agent would
// replace the tray app with Fleet's). macOS: Fleet's own command (our Mac tray app is not built yet).
// Both carry the lab's certificate, which agents need to trust the server.

// Paths on the machine that builds installers: the fleet folder in the admin PC's WSL.
const BUILD_MACHINE = {
  fleetctl: './build/fleetctl',
  windowsTrayApp: 'build/custom/fleet-desktop.exe',
  serverCertificate: '/mnt/c/Users/admin/fleet-deployment/rootCA.pem',
  windowsOutfile: '/mnt/c/Users/admin/Downloads/fleet-custom.msi',
}

export type InstallerPlatform = 'windows' | 'macos'

export function installerCommand(platform: InstallerPlatform, { serverUrl, secret, scripts }: { serverUrl: string; secret: string; scripts: boolean }) {
  const common = `${scripts ? '--enable-scripts ' : ''}--fleet-desktop`
  const target = `--fleet-url=${serverUrl} --enroll-secret=${secret} --fleet-certificate=${BUILD_MACHINE.serverCertificate}`
  if (platform === 'windows') {
    const { fleetctl, windowsTrayApp, windowsOutfile } = BUILD_MACHINE
    return {
      text: `CUSTOM_FLEET_DESKTOP=${windowsTrayApp} ${fleetctl} package --type=msi ${common} --disable-updates ${target} --outfile ${windowsOutfile}`,
      help: `Run it in the Linux (WSL) terminal on the admin PC, from the fleet folder, with Docker running. It builds the agent with our tray app; that agent does not update itself. The installer is saved as ${windowsOutfile}.`,
    }
  }
  return {
    text: `fleetctl package --type=pkg ${common} ${target}`,
    help: "Fleet's own command: the installer has Fleet's tray app and updates itself. It is saved as fleet-osquery.pkg in the folder you run it from.",
  }
}
