// A JS config so the plugin is resolved through Plug'n'Play: Prettier's own plugin lookup walks node_modules.
module.exports = {
  trailingComma: 'es5',
  semi: true,
  singleQuote: true,
  jsxSingleQuote: true,
  tabWidth: 2,
  printWidth: 120,
  plugins: [require.resolve('@trivago/prettier-plugin-sort-imports')],
  importOrder: ['^react(.*)', '<THIRD_PARTY_MODULES>', '@/(.*)', '^src/(.*)$', '^[./]'],
  importOrderSeparation: true,
  importOrderSortSpecifiers: true,
};
