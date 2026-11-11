// Live previews: every [data-live][data-src] gets a non-interactive, scaled iframe of the real site.
// Created when the element is near the viewport and removed when it is far away (saves memory).
(function () {
  var W = 1280, H = 800;
  function mount(el) {
    if (el.__f) return;
    var f = document.createElement('iframe');
    f.src = el.getAttribute('data-src'); f.loading = 'lazy'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true');
    f.setAttribute('referrerpolicy', 'no-referrer'); f.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    f.style.cssText = 'position:absolute;left:0;top:0;width:' + W + 'px;height:' + H + 'px;border:0;pointer-events:none;transform-origin:0 0;opacity:0;transition:opacity .5s';
    f.addEventListener('load', function () { f.style.opacity = '1'; });
    el.appendChild(f); el.__f = f; fit(el);
  }
  function fit(el) {
    var f = el.__f; if (!f) return;
    var s = el.clientWidth / W; f.style.transform = 'scale(' + s + ')'; f.style.height = Math.ceil(el.clientHeight / s) + 'px';
  }
  function unmount(el) { if (el.__f) { el.__f.remove(); el.__f = null; } }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { e.isIntersecting ? mount(e.target) : unmount(e.target); });
  }, { rootMargin: '400px' });
  var ro = new ResizeObserver(function (es) { es.forEach(function (e) { fit(e.target); }); });
  function scan(root) {
    (root.querySelectorAll ? root.querySelectorAll('[data-live]:not([data-live-bound])') : []).forEach(function (el) {
      el.setAttribute('data-live-bound', ''); io.observe(el); ro.observe(el);
    });
  }
  scan(document);
  new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) { if (n.hasAttribute && n.hasAttribute('data-live') && !n.hasAttribute('data-live-bound')) { n.setAttribute('data-live-bound', ''); io.observe(n); ro.observe(n); } scan(n); } }); }); })
    .observe(document.documentElement, { childList: true, subtree: true });
})();
