(function installSsoFetchGuard() {
  const originalFetch = window.fetch.bind(window);
  let redirectingToLogin = false;
  window.fetch = async function (...args) {
    const response = await originalFetch(...args);
    const reqUrl = typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url) || '';
    if (response.status === 401 && reqUrl.includes('api/') && !redirectingToLogin) {
      redirectingToLogin = true;
      window.location.href = `/login?callbackUrl=${encodeURIComponent(window.location.href)}`;
    }
    return response;
  };
})();
