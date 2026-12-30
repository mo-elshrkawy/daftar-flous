// Generates the two Bubblewrap TWA projects in CI (or any normal machine).
// Icons are downloaded from the live PWAs and served locally during
// generation; the saved twa-manifest.json keeps the real public URLs.
// Signing key: $KEYSTORE_PATH or ./private/daftar-release.keystore, alias "daftar".
const { TwaManifest, TwaGenerator, ConsoleLog, fetchUtils } = require('@bubblewrap/core');
const path = require('path');
const fs = require('fs');
const http = require('http');
const https = require('https');
const crypto = require('crypto');

const APPS = [
  {
    dir: 'baramji',
    packageId: 'com.moelshrkawy.baramji',
    name: 'برامجي',
    startUrl: '/daftar-flous/baramji/#daftar',
    webManifestUrl: 'https://mo-elshrkawy.github.io/daftar-flous/baramji/manifest.webmanifest',
    realIconUrl: 'https://mo-elshrkawy.github.io/daftar-flous/baramji/icon.svg',
  },
  {
    dir: 'dahab',
    packageId: 'com.moelshrkawy.dahab',
    name: 'الدهب والعملة',
    startUrl: '/daftar-flous/dahab/',
    webManifestUrl: 'https://mo-elshrkawy.github.io/daftar-flous/dahab/manifest.webmanifest',
    realIconUrl: 'https://mo-elshrkawy.github.io/daftar-flous/dahab/icon.svg',
  },
];

function download(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks)));
    }).on('error', reject);
  });
}

(async () => {
  fetchUtils.setFetchEngine('node-fetch');
  const icons = {};
  for (const app of APPS) icons[app.dir] = await download(app.realIconUrl);
  const server = http.createServer((req, res) => {
    const app = APPS.find((a) => req.url === '/' + a.dir + '/icon.svg');
    if (!app) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
    res.end(icons[app.dir]);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const keystore = process.env.KEYSTORE_PATH ||
    path.join(__dirname, 'private', 'daftar-release.keystore');

  for (const app of APPS) {
    const target = path.join(__dirname, app.dir);
    fs.mkdirSync(target, { recursive: true });
    const localIconUrl = `http://127.0.0.1:${server.address().port}/${app.dir}/icon.svg`;
    const m = new TwaManifest({
      packageId: app.packageId,
      host: 'mo-elshrkawy.github.io',
      name: app.name,
      launcherName: app.name,
      display: 'standalone',
      themeColor: '#0A1626',
      themeColorDark: '#0A1626',
      navigationColor: '#0A1626',
      navigationColorDark: '#0A1626',
      navigationDividerColor: '#00000000',
      navigationDividerColorDark: '#00000000',
      backgroundColor: '#0A1626',
      enableNotifications: false,
      startUrl: app.startUrl,
      iconUrl: localIconUrl,
      maskableIconUrl: localIconUrl,
      splashScreenFadeOutDuration: 300,
      signingKey: { path: keystore, alias: 'daftar' },
      appVersion: process.env.APP_VERSION_NAME || '1.0.0',
      appVersionCode: parseInt(process.env.APP_VERSION_CODE || '1', 10),
      shortcuts: [],
      generatorApp: 'bubblewrap-cli',
      webManifestUrl: app.webManifestUrl,
      fallbackType: 'customtabs',
      features: {},
      alphaDependencies: { enabled: false },
      enableSiteSettingsShortcut: true,
      isChromeOSOnly: false,
      isMetaQuest: false,
      minSdkVersion: 24,
      orientation: 'default',
      fingerprints: [],
      additionalTrustedOrigins: [],
      retainedBundles: [],
    });
    const err = m.validate();
    if (err) throw new Error(app.dir + ' validate: ' + err);
    await new TwaGenerator().createTwaProject(target, m, new ConsoleLog('gen-' + app.dir));
    m.iconUrl = app.realIconUrl;
    m.maskableIconUrl = app.realIconUrl;
    const manifestFile = path.join(target, 'twa-manifest.json');
    await m.saveToFile(manifestFile);
    const sum = crypto.createHash('sha1').update(fs.readFileSync(manifestFile)).digest('hex');
    fs.writeFileSync(path.join(target, 'manifest-checksum.txt'), sum);
    console.log('generated', app.dir, app.packageId);
  }
  server.close();
})().catch((e) => { console.error(e); process.exit(1); });
