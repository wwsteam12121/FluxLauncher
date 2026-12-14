# FluxLauncher

This is the initial FluxLauncher desktop UI project.

## Important
This project currently contains the launcher interface, settings storage, and a Minecraft release-version list.
It does NOT yet implement Microsoft OAuth, Minecraft game installation/launching, modpacks, or skin management.

## Build a Windows installer without installing build tools on your PC
The included GitHub Actions workflow builds the Windows `.exe` installer on a GitHub-hosted Windows machine.

1. Create a new repository on GitHub.
2. Upload the contents of this folder to the repository, keeping `.github/workflows/build-windows.yml`.
3. Open the repository's Actions tab.
4. Open "Build FluxLauncher for Windows" and run it, or wait for the first push build.
5. When the run finishes, open it and download the "FluxLauncher-Windows-Setup" artifact.

This requires a GitHub account and internet access, but does not require installing Node.js or typing commands on your Windows PC.
