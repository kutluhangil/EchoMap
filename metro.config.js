const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Bundle Drizzle migration files (.sql) as strings so the runtime migrator can
// apply them.
config.resolver.sourceExts.push('sql');

// Add wasm asset support for SQLite web
config.resolver.assetExts.push('wasm');

// expo-sqlite on web needs a cross-origin isolated page (SharedArrayBuffer).
// deploy/headers.conf sets the same headers in production.
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  middleware(req, res, next);
};

module.exports = config;
