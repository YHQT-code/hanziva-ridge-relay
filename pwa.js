if (window.top === window && window.isSecureContext && /^https?:$/.test(location.protocol)
    && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).catch(() => {
    // Storage or worker registration can be disabled. Online play needs neither.
  });
}
