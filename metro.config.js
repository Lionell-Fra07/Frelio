const { getDefaultConfig } = require('expo/metro-config');

if (process.platform === 'win32') require('./scripts/metro-windows-dirents.cjs');

const config = getDefaultConfig(__dirname);
// The web preview bundles the worker imported by expo-sqlite/localStorage.
if (!config.resolver.assetExts.includes('wasm')) config.resolver.assetExts.push('wasm');

module.exports = config;
