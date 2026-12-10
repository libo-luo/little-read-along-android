// The published HTML also carries a tested package link for networks where the API is slow.
(async function selectLatestPackage() {
  const repo = 'libo-luo/little-read-along-android';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch('https://api.github.com/repos/' + repo + '/releases/latest', {signal: controller.signal});
    if (!response.ok) return;
    const release = await response.json();
    const packages = release.assets.filter(asset => asset.state === 'uploaded' && asset.name.endsWith('.apk'));
    if (packages.length !== 1) return;
    const pkg = packages[0];
    const url = new URL(pkg.browser_download_url);
    if (url.origin !== 'https://github.com' || !url.pathname.startsWith('/' + repo + '/releases/download/')) return;
    document.getElementById('apk').href = 'https://gh-proxy.org/' + url.href;
    document.getElementById('version').textContent = release.tag_name + ' · ' + Math.round(pkg.size / 1000000) + ' MB';
  } catch {
    // The package embedded in this page remains downloadable.
  } finally {
    clearTimeout(timer);
  }
})();
