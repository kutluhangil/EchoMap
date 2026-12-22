const path = require('path');

const ICONS = path.join(__dirname, 'node_modules/lucide-react-native/dist/esm/icons');

// Metro does not tree-shake, so one `import { Mic } from 'lucide-react-native'` ships every icon in the set
// (1.2 MB). This points each named import at the icon's own file instead.
function lucideIconImports({ types: t }) {
  const fileName = (icon) =>
    icon
      .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
      .replace(/([a-zA-Z])(\d)/g, '$1-$2')
      .toLowerCase();
  return {
    visitor: {
      ImportDeclaration(importPath) {
        if (
          importPath.node.source.value !== 'lucide-react-native' ||
          importPath.node.importKind === 'type'
        )
          return;
        importPath.replaceWithMultiple(
          importPath.node.specifiers.map((s) =>
            t.importDeclaration(
              [t.importDefaultSpecifier(s.local)],
              t.stringLiteral(path.join(ICONS, `${fileName(s.imported.name)}.mjs`)),
            ),
          ),
        );
      },
    },
  };
}

module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      // Inline Drizzle's .sql migration files as strings at build time — Metro
      // can't parse them as JS. Pairs with the 'sql' sourceExts entry in
      // metro.config.js so the runtime migrator receives the SQL as a string.
      ['inline-import', { extensions: ['.sql'] }],
      lucideIconImports,
    ],
  };
};
