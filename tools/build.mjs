import { parseArgs } from 'node:util';
import path from 'node:path';
import { build } from './pack.mjs';

const { values } = parseArgs({ options: { out: { type: 'string', default: 'dist' } } });
build(path.resolve(values.out));
