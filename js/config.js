/* Market Square - settings you may change.
   theme: "purple" = the portfolio colours, "flag" = green / yellow / red from the logo.
   Never put passwords, API tokens or secret keys in this file - everyone can read it. */
window.MS_CONFIG = {
  theme: "purple",
  mode: "live",           /* "demo" = everything stays in the visitor's browser. "live" = real site using the Cloudflare backend. */
  allowDemoAdmin: false   /* demo admin (any 6 digits) only works on localhost unless you set this to true for a private preview */
};
(function () { try {
  var t = new URLSearchParams(location.search).get('theme') || localStorage.getItem('ms_theme') || (window.MS_CONFIG && window.MS_CONFIG.theme);
  if (t === 'flag') document.documentElement.setAttribute('data-theme', 'flag'); else document.documentElement.removeAttribute('data-theme');
} catch (e) { /* ignore */ } })();
