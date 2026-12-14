// The browser experiment is the canonical implementation for this first-stage
// sandbox. Keeping the Node entry point as a re-export prevents the test and
// the runnable page from drifting apart.
export * from '../../site/city-lab-engine.mjs';
