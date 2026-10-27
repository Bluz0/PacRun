module.exports = {
  root: true,
  extends: '@react-native',
  overrides: [
    {
      // Scripts Node (ex : scripts/build-map.mjs) : modules ES modernes
      files: ['*.mjs'],
      parserOptions: { ecmaVersion: 2022, sourceType: 'module' },
      env: { node: true, es2022: true },
    },
  ],
};
