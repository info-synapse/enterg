import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source = await readFile(new URL('../src/lib/safeBet.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { safeBetEligibility } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
const lines = Array.from({length:4}, (_, i) => ({eventId:i+1, odds:4}));
test('checkbox visibility counts different events, not selections', () => {
  assert.equal(safeBetEligibility(lines,256,10).visible,true);
  assert.equal(safeBetEligibility(lines.slice(0,3),256,10).visible,false);
  assert.equal(safeBetEligibility(lines.map(l=>({...l,eventId:1})),256,10).visible,false);
  assert.equal(safeBetEligibility(lines,10,0).visible,true);
});
test('eligibility respects stake and strict total-odds boundaries', () => {
  assert.equal(safeBetEligibility(lines,256,300).eligible,true);
  for(const amount of [0,-1,300.01,Infinity]) assert.equal(safeBetEligibility(lines,256,amount).eligible,false);
  assert.equal(safeBetEligibility(lines,150,10).eligible,false);
  assert.equal(safeBetEligibility(lines,150.01,10).eligible,true);
  assert.ok(safeBetEligibility(lines,150,0).reasons.length>=2);
});
test('5.00 is eligible for checkbox but excluded from the icon condition', () => {
  const boundary=[{eventId:1,odds:5},...lines.slice(1)];
  assert.equal(safeBetEligibility(boundary,320,10).eligible,true);
  assert.equal(safeBetEligibility(boundary,320,10).showIcon,false);
  assert.equal(safeBetEligibility(lines,256,0).showIcon,true);
  assert.equal(safeBetEligibility([{eventId:1,odds:5.01},...lines.slice(1)],321,10).eligible,false);
});
test('safe bet icon is a local PNG', async () => {
  const data=await readFile(new URL('../public/images/safebet1.png',import.meta.url));
  assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
});
