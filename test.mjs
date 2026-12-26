import fs from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
for (const file of ['demo','decoder']) vm.runInThisContext(fs.readFileSync('web/'+file+'.js','utf8'))
const wasm = new WebAssembly.Module(fs.readFileSync('build/vail.wasm'))
const samples = demo().slice(0, 8000*14)
for (const pitch of [0,700]) {
  let last
  const engine = decoder(wasm,pitch,msg=>{last=msg})
  for(let i=0;i<samples.length;i+=1024) engine.write(samples.subarray(i,i+1024))
  engine.finish()
  assert(last.end)
  if (!pitch) assert(last.rows.some(r=>r.text.includes("JA1ABC")) && last.rows.some(r=>r.text.includes("K6XYZ")))
  assert(last.rows.some(r=>r.text.includes('BI1XJT')))
  assert.equal(last.rows.length,pitch?1:3)
}
