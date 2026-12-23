/**
 * Dynamic Expo config: everything comes from app.json, plus an optional
 * web base path for subpath hosting (GitHub Pages serves this repo under
 * /brainTrainer/). Set EXPO_BASE_URL=/brainTrainer for the Pages build;
 * leave it unset for the local LAN build and native, which serve from /.
 */
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
  },
});
