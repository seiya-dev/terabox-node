import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
export const { cuidSuffix } = require('./build/Release/cuid.node');
