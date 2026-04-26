const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Add .glb and .gltf to the list of assets the bundler recognizes
config.resolver.assetExts.push('glb', 'gltf', 'png', 'jpg');

module.exports = config;