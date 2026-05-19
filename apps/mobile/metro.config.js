const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const mobileModules = path.resolve(projectRoot, 'node_modules');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(projectRoot);

// Só resolve pacotes de apps/mobile (evita "Unable to resolve expo-device" ao bundlar pela raiz)
config.watchFolders = [projectRoot];
config.resolver.nodeModulesPaths = [mobileModules];
config.resolver.disableHierarchicalLookup = false;

config.maxWorkers = 1;

module.exports = config;
