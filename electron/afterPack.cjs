const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;

  // Ensure backend/node_modules is present inside app.asar.unpacked/backend
  const srcBackendModules = path.join(context.packager.projectDir, 'backend', 'node_modules');
  const destBackendModules = path.join(context.appOutDir, 'resources', 'app.asar.unpacked', 'backend', 'node_modules');
  if (fs.existsSync(srcBackendModules) && !fs.existsSync(destBackendModules)) {
    fs.cpSync(srcBackendModules, destBackendModules, { recursive: true, dereference: true });
    console.log('Copied backend/node_modules into:', destBackendModules);
  }

  const exePath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.exe`);
  const icoPath = path.join(context.packager.projectDir, 'electron', 'icon.ico');
  if (!fs.existsSync(exePath) || !fs.existsSync(icoPath)) return;

  // Prefer bundled rcedit npm binary so icon embedding works on CI and local machines alike
  const localRcedit = path.join(context.packager.projectDir, 'node_modules', 'rcedit', 'bin', 'rcedit-x64.exe');
  if (fs.existsSync(localRcedit)) {
    execFileSync(localRcedit, [exePath, '--set-icon', icoPath]);
    console.log('Embedded custom icon via rcedit into:', exePath);
    return;
  }

  const cacheDir = path.join(process.env.LOCALAPPDATA || '', 'electron-builder', 'Cache', 'winCodeSign');
  if (!fs.existsSync(cacheDir)) return;

  for (const dir of fs.readdirSync(cacheDir)) {
    const rcedit = path.join(cacheDir, dir, 'rcedit-x64.exe');
    if (fs.existsSync(rcedit)) {
      execFileSync(rcedit, [exePath, '--set-icon', icoPath]);
      console.log('Embedded custom icon into:', exePath);
      return;
    }
  }
};
