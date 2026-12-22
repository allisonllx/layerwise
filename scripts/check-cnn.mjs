// Independent fixtures: boundary placements, stride subsampling, signed outputs,
// and kernel orientation (CNN cross-correlation does not flip the weights).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import path from 'node:path';
import Module from 'node:module';
const filename = path.join(import.meta.dirname, '../lessons/cnn/model.ts');
const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const loaded = new Module(filename); loaded._compile(source, filename);
const {convolve, contributions, image, kernels, outputSize} = loaded.exports;
const rounded = matrix => matrix.map(row => row.map(v => Math.abs(v) < 1e-10 ? 0 : Math.round(v * 1000) / 1000));
const ramp = [[1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14,15,16]];
assert.deepEqual(convolve(ramp,kernels[0].values), [[6,6],[6,6]]);
assert.deepEqual(convolve(ramp,kernels[1].values), [[24,24],[24,24]]);
assert.deepEqual(rounded(convolve(image,kernels[0].values)), [[0.1,2.1,2.2,0.1],[0.1,2.2,2.1,0],[-0.1,2.1,2.2,0.1],[0.1,2.1,2,0]]);
for (const kernel of kernels) {
 const full = convolve(image,kernel.values);
 assert.deepEqual(convolve(image,kernel.values,2), [[full[0][0],full[0][2]],[full[2][0],full[2][2]]]);
 const terms = contributions(image,kernel.values,3,3,1);
 assert.equal(terms[0].row,3); assert.equal(terms[0].col,3);
 assert.equal(terms[8].row,5); assert.equal(terms[8].col,5);
 assert.equal(terms.reduce((s,t)=>s+t.product,0),full[3][3]);
}
assert.equal(outputSize(6,2),2);
console.log('CNN fixtures passed: complete map, both kernel orientations, stride, and last valid patch.');

const {runCnn, examples, maxPool,handPicked,letters} = loaded.exports;
const {strokePatches} = loaded.exports;
assert.equal(convolve(strokePatches[0].pixels, kernels[0].values)[0][0], 0);
assert.deepEqual(
  rounded(strokePatches.map(({pixels}) =>
    handPicked.filters.map(weights => convolve(pixels, weights)[0][0])
  )),
  [[3,0,1], [0,3,1], [1.5,1.5,3], [1,2.5,0]],
);
for(const {image,positions,pixels} of strokePatches) {
  assert.deepEqual(positions.map(i=>image.flat()[i]),pixels.flat());
}
assert.deepEqual(maxPool([[1,9,2,3],[4,5,8,7],[6,0,1,2],[3,4,9,5]]), [[9,8],[6,9]]);
for(const stride of [1,2]){
 const zero=runCnn(Array.from({length:6},()=>Array(6).fill(0.5)),stride);
 assert.deepEqual(zero.flattened,Array(stride===1?8:2).fill(0));
 assert.deepEqual(zero.logits,[]);
}
const cases=examples.flatMap(e=>[1,2].map(stride=>runCnn(e.values,stride))).concat(letters.map(e=>runCnn(e.values,1,handPicked)));
const blank=runCnn(Array.from({length:6},()=>Array(6).fill(0)),1,handPicked);
assert.deepEqual(blank.probabilities,[0.5,0.5]);
assert.deepEqual(rounded(letters.slice(0,2).map(e=>runCnn(e.values,1,handPicked).logits)),[[2.6,0.25],[-0.85,3.85]]);
assert.deepEqual(letters.slice(0,2).map(e=>runCnn(e.values,1,handPicked).pooled[1]),[[[2.5,2.5],[.5,.5]],[[.5,0],[2.5,3]]]);
assert.equal(handPicked.weights.length,12);
assert.ok(handPicked.weights.every(pair=>pair.length===2&&pair.every(w=>w!==0)));
// Muting maps should match removing their filters and scoring weights together.
for (const {values} of letters) {
  const full = runCnn(values, 1, handPicked);
  for (let mask = 0; mask < 8; mask++) {
    const enabled = handPicked.filters.map((_, i) => Boolean(mask & (1 << i)));
    const current = loaded.exports.scoreMaps(full.pooled, handPicked, enabled);
    const reduced = runCnn(values, 1, {
      filters: handPicked.filters.filter((_, i) => enabled[i]),
      weights: handPicked.weights.filter((_, i) => enabled[Math.floor(i / 4)]),
      bias: handPicked.bias,
    });
    assert.deepEqual(current.logits, reduced.logits);
    assert.deepEqual(current.probabilities, reduced.probabilities);
    assert.deepEqual(current.flattened, full.flattened.map((v, i) =>
      enabled[Math.floor(i / 4)] ? v : 0));
    if (mask === 0) assert.deepEqual(current.probabilities, [0.5, 0.5]);
    if (mask === 7) assert.deepEqual(current.probabilities, full.probabilities);
  }
}
console.log('All eight filter settings match physical removal on T, L and the cross.');
const stageFile=path.join(import.meta.dirname,'../lessons/cnn/stages.ts');
const stagesModule=new Module(stageFile);
stagesModule.require=()=>loaded.exports;
stagesModule._compile(ts.transpileModule(fs.readFileSync(stageFile,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,stageFile);
for (const m of cases){
  assert.ok(m.activated.flat(2).every(v=>v>=0));
  assert.deepEqual(m.flattened,m.pooled.flat(2));
  if(m.logits.length){
    assert.equal(m.filters.length,3);
    assert.equal(m.logits.length,2);
    assert.ok(Math.abs(m.probabilities[0]+m.probabilities[1]-1)<1e-12);
    assert.ok(Math.abs(Math.log(m.probabilities[0]/m.probabilities[1])-(m.logits[0]-m.logits[1]))<1e-12);
  }
  for(let step=0;step<(m.logits.length?7:4);step++) for(let channel=0;channel<m.filters.length;channel++) for(let index=0;index<(step===0?36:m.convolution[0].length**2);index++){
    const detail=stagesModule.exports.describeStage(m,step,channel,index);
    assert.ok(!detail.calculation.includes('NaN'));
    if(step>0&&step<4)assert.equal(JSON.parse(detail.outputShape)[1],m.filters.length)
  }
}
console.log('All edge and letter cases passed, including pooled features, shared weights, scores and shapes.');

// Scrubbing must keep highlighted operands and outputs in the same operation.
const focusFile=path.join(import.meta.dirname,'../lessons/cnn/stage-focus.ts');
const focusModule=new Module(focusFile);
focusModule.require=name=>name==='./stages'?stagesModule.exports:loaded.exports;
focusModule._compile(ts.transpileModule(fs.readFileSync(focusFile,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,focusFile);
for(const m of cases) {
 for(const step of m.logits.length ? [0,2,3,4,5,6] : [0,2,3]) {
  const seen=new Set();
  for(let progress=0;progress<=100;progress++) {
   const f=focusModule.exports.stageFocus(m,step,0,1,1,1,progress);
   if(f.visible) {seen.add(f.output);assert.ok(f.order.slice(0,f.visible).includes(f.output));}
   if(step===2) assert.equal(Math.max(0,m.convolution[0].flat()[f.sources[0]]),m.activated[0].flat()[f.output]);
   if(step===3) assert.equal(Math.max(...f.sources.map(i=>m.activated[0].flat()[i])),m.pooled[0].flat()[f.output]);
   if(step===4) assert.equal(m.pooled[f.displayChannel].flat()[f.sources[0]],m.flattened[f.output]);
   if(step===6) assert.equal(f.sources[0],f.output);
  }
  assert.equal(seen.size,step===0?36:step===2?m.activated[0].flat().length:step===3?m.pooled[0].flat().length:step===4?m.flattened.length:2);
 }
}
console.log('Animation focus checks passed: every revealed output, pooling window, flatten channel and softmax class stays connected while scrubbing.');

// Compare every backpropagated filter gradient with a numerical derivative
// of the full CNN loss. Check the learned scoring weights and biases too.
const trainFile = path.join(import.meta.dirname, '../lessons/cnn/training.ts');
const trainModule = new Module(trainFile);
trainModule.require = () => loaded.exports;
trainModule._compile(ts.transpileModule(fs.readFileSync(trainFile,'utf8'), {
  compilerOptions:{module:ts.ModuleKind.CommonJS}
}).outputText, trainFile);
const {initialParameters, trainingStep,batch} = trainModule.exports;
let state=trainingStep(initialParameters());
const first=structuredClone(state.params);
function checkSlope(get,expected){
  function shifted(delta){
    const p=initialParameters();
    const [row,i]=get(p);
    row[i]+=delta;
    return trainingStep(p).loss;
  }
  const slope=(shifted(1e-6)-shifted(-1e-6))/2e-6;
  assert.ok(Math.abs(slope-expected)<1e-6, [slope,expected].join(' vs '));
}
for(let k=0;k<3;k++)for(let y=0;y<3;y++)for(let x=0;x<3;x++)
 checkSlope(p=>[p.filters[k][y],x],state.gradient[k][y][x]);
for(let k=0;k<2;k++){
 checkSlope(p=>[p.bias,k],state.biasGradient[k]);
 for(let i=0;i<12;i++)checkSlope(p=>[p.weights[i],k],state.denseGradient[i][k]);
}
for(let i=0;i<20;i++){
 const next=trainingStep(state.updated);
 assert.ok(next.loss<state.loss);
 state=next;
}
assert.notDeepEqual(first.weights,state.params.weights);
assert.notDeepEqual(first.bias,state.params.bias);
first.filters.forEach((f,k)=>assert.notDeepEqual(f,state.params.filters[k]));
for(const label of [0,1]){
 const input=letters[label].values;
 assert.ok(batch.every(item=>JSON.stringify(item.image)!==JSON.stringify(input)));
 assert.ok(runCnn(input,1,state.params).probabilities[label]>.75);
}
console.log('53 gradients, 20 updates and both held-out letters passed. Final loss',state.loss);
