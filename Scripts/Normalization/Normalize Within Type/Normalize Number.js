/**
 * @param {Object} userConfig
 * @param {string} userConfig.name
 * @param {string} userConfig.email
 * @param {string} userConfig.role
 * @param {boolean} [userConfig.isAdmin=false]
 */
export default function normalizeNumber(input, options = {}) {
  options.step ??= 0;
  options.origin ??= 0;
  options.high ??= 0;
  options.low ??= 0;
}
