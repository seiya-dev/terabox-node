import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const gyp = createRequire(import.meta.url).resolve('node-gyp/bin/node-gyp.js');
const runGyp = (...args) => execFileSync(process.execPath, [gyp, ...args], { stdio: 'inherit' });
const mingw = process.platform === 'win32' && process.arch === 'x64' &&
    spawnSync('g++', ['-dumpmachine'], { encoding: 'utf8' }).stdout?.trim() === 'x86_64-w64-mingw32';

if (mingw) {
    // MinGW can use the Node import library without the Visual Studio SDK.
    const cache = resolve('build/sdk');
    runGyp('install', '--ensure', '--devdir=' + cache);
    const sdk = resolve(cache, process.versions.node);
    mkdirSync('build/Release', { recursive: true });
    execFileSync('g++', [
        '-std=c++17', '-O3', '-shared', '-static', '-s', '-I' + resolve(sdk, 'include/node'),
        'cuid.cc', resolve(sdk, 'x64/node.lib'), '-o', 'build/Release/cuid.node',
    ], { stdio: 'inherit' });
} else {
    runGyp('rebuild');
}
