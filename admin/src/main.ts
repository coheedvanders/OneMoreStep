const app = document.getElementById('app');
if (app) {
  const title = document.createElement('h1');
  title.textContent = 'ONE MORE STEP Admin';
  app.append(title);
}

// Only the app's own files are cached (public/sw.js).
if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js');
