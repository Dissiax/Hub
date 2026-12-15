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
  // high = origin : modulo
  // high > origin : ceiling
  options.low ??= 0;
  option.mirror ??= false;
  // mirror = true : -1 maps to 1, absolute value
  // mirror = false : -1 maps to highest number, modulo like 2s compliment
}
