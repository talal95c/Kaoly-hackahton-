// Dépendance optionnelle : les commandes de recherche n'importent pas ce module.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';

// Installation de Playwright par utilisateur, commune à tous les projets.
export const INSTALLATION = path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'art-direct-frontend');

export async function lancerNavigateur({ logiciel = false } = {}) {
  let chromium;
  // Ordre : le projet, le skill (et ses parents, dont la racine du plugin), puis l'installation par utilisateur,
  // qui survit aux mises à jour du plugin.
  for (const depuis of [process.cwd(), import.meta.dirname, INSTALLATION]) {
    try { chromium = createRequire(path.join(depuis, 'resolution.cjs'))('playwright').chromium; break; } catch {}
  }
  if (!chromium) throw new Error(`Playwright introuvable. Une fois pour tous les projets : npm i --prefix "${INSTALLATION}" playwright && npx --prefix "${INSTALLATION}" playwright install chromium (ou npm i -D playwright dans le projet)`);
  const cache = process.env.PLAYWRIGHT_BROWSERS_PATH && process.env.PLAYWRIGHT_BROWSERS_PATH !== '0'
    ? process.env.PLAYWRIGHT_BROWSERS_PATH
    : process.platform === 'win32' ? path.join(process.env.LOCALAPPDATA ?? os.homedir(), 'ms-playwright')
    : process.platform === 'darwin' ? path.join(os.homedir(), 'Library/Caches/ms-playwright') : path.join(os.homedir(), '.cache/ms-playwright');
  let executablePath = process.env.ART_DIRECT_CHROMIUM;
  if (executablePath && !fs.existsSync(executablePath)) throw new Error(`Chromium introuvable : ${executablePath}`);
  if (!executablePath && !fs.existsSync(chromium.executablePath()) && fs.existsSync(cache)) {
    for (const d of fs.readdirSync(cache).filter(x => /^chromium-\d+$/.test(x)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))) {
      const candidat = ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium', 'chrome-win64/chrome.exe', 'chrome-win/chrome.exe'].map(p => path.join(cache, d, p)).find(p => fs.existsSync(p));
      if (candidat) { executablePath = candidat; break; }
    }
  }
  return chromium.launch({ ...(executablePath ? { executablePath } : {}), ...(logiciel ? {
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  } : {}) });
}

export async function fermerRessources(nav, serveur) {
  try { await nav?.close(); } finally {
    if (serveur?.listening) {
      serveur.closeAllConnections?.();
      await new Promise(resolve => serveur.close(resolve));
    }
  }
}
