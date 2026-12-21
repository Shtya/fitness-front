import { L } from './i18n';

/**
 * The code the owner puts on their website. It tells Meta's browser code and our server about the same
 * event with the same id, so it is counted once. Nothing identifying is sent before the visitor agrees.
 */
export function trackingSnippet({ endpoint, pixelId }) {
	return `<!-- ${L('قياس مدير التسويق', 'Marketing manager tracking')} -->
<script>
(function () {
  var URL_ = ${JSON.stringify(endpoint)}, PIXEL = ${JSON.stringify(pixelId || '')};
  function ok() { try { return localStorage.getItem('mkt_consent') === 'yes'; } catch (e) { return false; } }
  function cookie(n) { var m = document.cookie.match('(?:^|; )' + n + '=([^;]*)'); return m ? decodeURIComponent(m[1]) : ''; }
  function pixel() {
    if (!PIXEL || window.fbq) return;
    var n = window.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
    window._fbq = n; n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
    var s = document.createElement('script'); s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(s); window.fbq('init', PIXEL);
  }
  window.mktTrack = function (name, data) {
    data = data || {};
    var id = data.id || Date.now() + '-' + Math.random().toString(36).slice(2, 12);
    var agreed = ok(), test = /[?&]mkt_test=1/.test(location.search);
    if (agreed && !test) { pixel(); if (window.fbq) window.fbq('track', name, data.value ? { value: data.value, currency: data.currency } : {}, { eventID: String(id) }); }
    var body = { event_name: name, event_id: id, url: location.origin + location.pathname, consent: agreed, test: test };
    if (data.value) { body.value = data.value; body.currency = data.currency; }
    if (agreed) { body.fbp = cookie('_fbp'); body.fbc = cookie('_fbc'); if (data.email) body.email = data.email; if (data.phone) body.phone = data.phone; }
    navigator.sendBeacon(URL_, new URLSearchParams(body));
  };
  // ${L('نادِ عليها لما الزائر يوافق أو يرفض في رسالة الموافقة بتاعة موقعك', 'Call this when the visitor accepts or declines in your consent banner')}
  window.mktConsent = function (yes) { localStorage.setItem('mkt_consent', yes ? 'yes' : 'no'); if (yes) window.mktTrack('PageView'); };
  window.mktTrack('PageView');
})();
</script>`;
}
export const purchaseSnippet = currency => `<script>mktTrack('Purchase', { id: '${L('رقم-الطلب', 'order-id')}', value: 1200, currency: '${currency}' });</script>`;
