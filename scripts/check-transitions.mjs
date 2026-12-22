// Check the numerical teaching sequence against the independent model outputs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import os from 'node:os';
import path from 'node:path';
import ts from 'typescript';
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'layerwise-transitions-'));
try {
  for (const name of ['transformer', 'lesson-transitions']) {
    const source = fs.readFileSync(path.join(import.meta.dirname, '..', 'lessons', 'transformer', 'lib', name + '.ts'), 'utf8');
    fs.writeFileSync(path.join(temporary, name + '.js'), ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText);
  }
  const {runModel, examples, bankExamples, gelu} = (await import(pathToFileURL(path.join(temporary, 'transformer.js')).href)).default;
  const {lessonOperations, operationCalculation} = (await import(pathToFileURL(path.join(temporary, 'lesson-transitions.js')).href)).default;
  const near = (a,b) => assert.ok(a === b || Math.abs(a-b) < 1e-10, `${a} != ${b}`);
  // The reader swaps one clue. Earlier words cannot see it, and "bank"
  // starts in the same place in both sentences before attention adds context.
  const [canoe, cash] = bankExamples.map(runModel);
  assert.deepEqual(canoe.x[6], cash.x[6]);
  assert.deepEqual(canoe.probabilities.slice(0, 3), cash.probabilities.slice(0, 3));
  assert.notDeepEqual(canoe.projected[6], cash.projected[6]);
  assert.notDeepEqual(canoe.probabilities[6], cash.probabilities[6]);
  for (const model of [canoe, cash]) {
    for (const head of model.attention) {
      head.forEach((row, i) => {
        near(row.reduce((a, b) => a + b, 0), 1);
        assert.ok(row.slice(i + 1).every(weight => weight === 0));
      });
    }
  }
  let sequences = 0;
  for (const words of examples) {
    const model = runModel(words);
    for (let token=0;token<words.length;token++) for (let head=0;head<3;head++) for (const projection of ['q','k','v']) for (const mlp of ['n2','up','activated','down']) {
      for (const step of [0,1,2,6,8,9,10,11]) {
        const frames = lessonOperations(model,step,token,head,projection,mlp,words);
        const expected = ({0:model.x,1:model.n1,2:model[projection],6:model.attention[head],8:model.projected,9:model.residual,10:model[mlp],11:model.probabilities})[step][token];
        assert.deepEqual(frames.at(-1).output,expected);
        frames.forEach((frame,index)=>{
          if(index) assert.deepEqual(frame.input,frames[index-1].output,'Stage boundary must preserve the previous output');
          frame.output.forEach((result,f)=>{
            const x=frame.input[f];
            let calculated;
            switch(frame.kind){
              case 'add': calculated=x+frame.other[f];break;
              case 'norm': calculated=(x-frame.mean)/frame.divisor;break;
              case 'project': calculated=frame.input.reduce((s,v,i)=>s+v*frame.weights[i][f],0);break;
              case 'mask': calculated=f>token?-Infinity:x;break;
              case 'exp': calculated=Math.exp(x-frame.mean);break;
              case 'divide': calculated=x/frame.divisor;break;
              case 'gelu': calculated=gelu(x);break;
              case 'join': calculated=model.context[Math.floor(f/4)][token][f%4];break;
              default: assert.fail('Unknown operation');
            }
            near(calculated,result);
            assert.ok(!operationCalculation(frame,f).includes('NaN'));
          });
          if(frame.kind==='divide') near(frame.output.reduce((s,v)=>s+v,0),1);
        });
        sequences++;
      }
    }
  }
  console.log(`Verified ${sequences} sequences: every operation, stage boundary, final result, Q/K/V choice, MLP stage, head and example.`);
} finally { fs.rmSync(temporary, {recursive:true,force:true}); }
