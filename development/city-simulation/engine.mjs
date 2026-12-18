// The browser experiment is the canonical implementation. Node tests use the
// compact urban-core profile by default so long-running test suites remain
// fast. The full regional profile is available with scope: 'region'.
export * from '../../site/city-lab-engine.mjs';
import { generateCity as generateRegionalCity } from '../../site/city-lab-engine.mjs';
export const generateCity = (options = {}) => generateRegionalCity({ scope: 'urban-core', ...options });
