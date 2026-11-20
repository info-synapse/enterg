import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const exports = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(new URL('../src/lib/mainSlipSelection.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports });
const find = exports.findMainSlipLine;
const rows = [{ EVT_TYPE: 2, MGAME_ID: 10, CD_1: 101, CD_X: 102, CD_2: 103 }];
const line = { id: 500, eventId: 20, gameId: 10, forecastCode: 102 };
const match = (label, lines = [line], config = rows) => find('backend:event:20', 'backend-2', label, config, lines);
assert.equal(match('X'), line); // Added from any view or restored after remount.
assert.equal(match('1'), undefined);
assert.equal(match('2'), undefined);
assert.equal(match('X', []), undefined); // Removed/cleared elsewhere.
assert.equal(match('X', [{ ...line, eventId: 21 }]), undefined);
assert.equal(match('X', [{ ...line, gameId: 11 }]), undefined);
assert.equal(match('X', [line], [{ ...rows[0], EVT_TYPE: 3 }]), undefined);
assert.equal(match('X', [line], []), undefined);
assert.equal(match('Over'), undefined);
assert.equal(match('X', [{ ...line, id: 999 }]).id, 999); // Fresh lookup changed record ID.
console.log('Main odds shared-slip identity checks passed.');
