/* AquaSolve desktop shell — injected before any app script (Tauri initialization script).
   Purpose (Boa's signed condition, 2026-12-10): the desktop app always opens on the
   LOCAL bundled export; if a live feature needs the network and there is none, the
   user sees a clear in-app message — never a dead screen or a browser error page. */
(function () {
  'use strict';
  var BANNER_ID = 'aquasolve-offline-banner';
  var WATCHDOG_MS = 25000;

  function bannerEl() {
    return document.getElementById(BANNER_ID);
  }

  function showBanner(text) {
    try {
      var b = bannerEl();
      if (!b) {
        b = document.createElement('div');
        b.id = BANNER_ID;
        b.setAttribute('role', 'alert');
        b.style.cssText = [
          'position:fixed', 'top:0', 'left:0', 'right:0', 'z-index:2147483647',
          'background:#0A2147', 'color:#ffffff',
          'font:600 14px/1.45 -apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif',
          'padding:10px 16px', 'text-align:center', 'box-shadow:0 2px 10px rgba(0,0,0,.35)'
        ].join(';');
        (document.body || document.documentElement).appendChild(b);
      }
      b.textContent = text;
      b.style.display = 'block';
    } catch (e) { /* never break the app over the banner */ }
  }

  function hideBanner() {
    try {
      var b = bannerEl();
      if (b) b.style.display = 'none';
    } catch (e) {}
  }

  var OFFLINE_TEXT = 'You are offline. AquaSolve stays open with your local information — live features resume automatically when the connection returns.';
  var ERROR_TEXT = 'The live service could not be reached. AquaSolve stays open with your local information — check your connection and try again.';

  function refreshForOnlineState() {
    if (navigator.onLine === false) showBanner(OFFLINE_TEXT);
    else hideBanner();
  }

  window.addEventListener('offline', function () { showBanner(OFFLINE_TEXT); });
  window.addEventListener('online', hideBanner);
  document.addEventListener('DOMContentLoaded', refreshForOnlineState);

  /* Watch live calls: a rejected fetch to a remote host (network down, DNS,
     service unreachable) surfaces the in-app banner instead of failing silently. */
  if (window.fetch) {
    var origFetch = window.fetch;
    window.fetch = function () {
      var p = origFetch.apply(this, arguments);
      if (p && typeof p.catch === 'function') {
        p.catch(function () {
          if (navigator.onLine === false) showBanner(OFFLINE_TEXT);
          else showBanner(ERROR_TEXT);
        });
      }
      return p;
    };
  }

  /* Watchdog: content is local, so the app must always paint. If the splash is
     still up after the timeout (script failure), replace it with a clear,
     actionable message and a reload button — never a frozen spinner. */
  setTimeout(function () {
    try {
      var splash = document.getElementById('app-splash');
      var root = document.getElementById('root');
      var mounted = root && root.childElementCount > 0;
      if (splash && !mounted) {
        splash.innerHTML = '';
        var title = document.createElement('div');
        title.textContent = 'AquaSolve could not start on this computer.';
        title.style.cssText = 'font:700 20px/1.4 -apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#0A2147;max-width:420px;text-align:center;';
        var sub = document.createElement('div');
        sub.textContent = 'Close and reopen the app. If the problem continues, reinstall AquaSolve or contact hola@aquasolveapp.com.';
        sub.style.cssText = 'font:400 14px/1.5 -apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#445;max-width:420px;text-align:center;';
        var btn = document.createElement('button');
        btn.textContent = 'Reload';
        btn.style.cssText = 'margin-top:8px;background:#0A84C6;color:#fff;border:0;border-radius:10px;padding:12px 28px;font:600 15px -apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;cursor:pointer;';
        btn.addEventListener('click', function () { window.location.reload(); });
        splash.appendChild(title);
        splash.appendChild(sub);
        splash.appendChild(btn);
      }
    } catch (e) {}
  }, WATCHDOG_MS);

  /* Desktop integration: external http(s) links and window.open targets go to
     the system browser via the Tauri opener plugin, not inside the app window. */
  function openExternal(url) {
    try {
      if (window.__TAURI__ && window.__TAURI__.opener && typeof window.__TAURI__.opener.openUrl === 'function') {
        window.__TAURI__.opener.openUrl(url);
        return true;
      }
    } catch (e) {}
    return false;
  }

  document.addEventListener('click', function (ev) {
    try {
      var a = ev.target && ev.target.closest ? ev.target.closest('a[target="_blank"]') : null;
      if (a && /^https?:\/\//i.test(a.href)) {
        if (openExternal(a.href)) ev.preventDefault();
      }
    } catch (e) {}
  }, true);

  var origOpen = window.open;
  window.open = function (url) {
    if (url && /^https?:\/\//i.test(String(url))) {
      if (openExternal(String(url))) return null;
    }
    return origOpen ? origOpen.apply(window, arguments) : null;
  };
})();
