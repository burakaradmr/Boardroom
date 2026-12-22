'use strict'
// CI machines have no graphics card, and painting the room in software takes seconds per frame.
// The browser tests follow the meeting and not the picture, so there the scene runs as usual but nothing is drawn.
module.exports=page=>process.env.CI&&page.addInitScript(()=>{
 for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])WebGL2RenderingContext.prototype[name]=()=>{}
})
