const fs = require('node:fs');
const ts = require('typescript');
const Module = require('node:module');
const assert = require('node:assert/strict');
const filename = require('node:path').resolve(__dirname, '../lessons/mamba/motion.ts');
const mod = new Module(filename, module);
mod._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {compilerOptions:{module: ts.ModuleKind.CommonJS}}).outputText, filename);
const {stateMotion} = mod.exports;
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-10, `${a} != ${b}`);
for (const [before,kept,written] of [[1,.6,.2],[-1,-.6,-.2],[1,.6,-1],[-1,-.6,1],[0,0,0]]) {
  near(stateMotion(before,kept,written,0).current,before);
  near(stateMotion(before,kept,written,.44).current,kept);
  near(stateMotion(before,kept,written,1).current,kept+written);
  for(let i=0;i<=100;i++) {
    const p=i/100, v=stateMotion(before,kept,written,p).current;
    assert.ok(Number.isFinite(v));
    const endpoints = p<.46 ? [before,kept] : [kept,kept+written];
    assert.ok(v>=Math.min(...endpoints)-1e-10 && v<=Math.max(...endpoints)+1e-10);
  }
}
console.log('Motion checks passed: signed endpoints, zero inputs, cancellation and bounded interpolation.');
