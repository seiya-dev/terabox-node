import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cuidSuffix } from 'native-cuid';

assert.equal(cuidSuffix('0123456789ABCDEF0123456789ABCDEF'), 'XZ32UQ5I');
assert.equal(cuidSuffix('FUUID56789ABCDEF0123456789ABCDEF'), 'KSPRMFGV');
assert.equal(cuidSuffix('0123456789abcdef0123456789abcdef'), '3OBKZYT5');
for (const value of [undefined, null, 123, {}, '', 'A'.repeat(31), 'A'.repeat(33),
    'Б'.repeat(16), 'A'.repeat(32) + '😀', 'a'.repeat(31) + '\0']) {
    assert.throws(() => cuidSuffix(value), TypeError);
}

// Digest recorded from the original JavaScript implementation before removal.
const digest = createHash('sha256');
const inputs = Array.from({ length: 10000 }, (_, i) =>
    createHash('sha256').update(String(i)).digest('hex').slice(0, 32));
for (const input of inputs) digest.update(cuidSuffix(input));
assert.equal(digest.digest('hex'), 'ba6f40d0ed6c2ceb6991a4827f302a89afaa870f345b4916e663f4358e4c6157');
console.log('Native CUID checks passed (10,000 inputs, known vectors and invalid inputs)');

const times = [];
for (let run = 0; run < 10; run++) {
    const start = performance.now();
    for (let i = 0; i < 10; ++i) for (const input of inputs) cuidSuffix(input);
    if (run) times.push((performance.now() - start) * 1e6 / (10 * inputs.length));
}
console.log('Native median ns/call:', Math.round(times.sort((a, b) => a - b)[4]));
