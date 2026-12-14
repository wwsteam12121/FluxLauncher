FLUXLAUNCHER 0.2.0

This build is designed for Minecraft Java Edition accounts that own the game.
It uses Microsoft authentication through minecraft-launcher-core and downloads
official game version files from Mojang services when a selected version is
launched for the first time.

BUILD ON WINDOWS:
1. Install Node.js 22 LTS.
2. Open this folder in PowerShell.
3. Run: npm install
4. Run: npm start

BUILD INSTALLER:
npm run dist

IMPORTANT:
- A Microsoft account with Minecraft: Java Edition entitlement is required.
- This project does not bypass Microsoft authentication or game ownership.
- The first launch downloads game assets and may take several minutes.
- Java installation and Microsoft authentication depend on the upstream
  minecraft-launcher-core library and have not been runtime-tested here.
- If login or launch fails, copy the complete error from the launch log.
