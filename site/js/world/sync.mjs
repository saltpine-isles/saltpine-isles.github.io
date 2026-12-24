// State sync between server and browsers: a full snapshot now and then, deltas in between.
// A delta is a list of ops: [path, value] sets the value at path, [path] deletes it.
// Objects, and arrays of unchanged length, are compared key by key; anything else that
// differs is replaced whole. Both sides must start from the same full snapshot.

export function diff(a,b,path=[],ops=[]){
 if(a===b)return ops
 const oa=a!==null&&typeof a=='object',ob=b!==null&&typeof b=='object',arr=Array.isArray(a)
 if(oa&&ob&&arr==Array.isArray(b)&&(!arr||a.length==b.length)){
 for(const k in b){
 if(!(k in a))ops.push([[...path,k],b[k]])
 else if(a[k]!==b[k])diff(a[k],b[k],[...path,k],ops)
 }
 if(!arr)for(const k in a)if(!(k in b))ops.push([[...path,k]])
 return ops
 }
 ops.push([path,b])
 return ops
}

// applies ops to o in place and returns it (a set at the empty path replaces the whole state)
export function patch(o,ops){
 for(const op of ops){
 const path=op[0]
 if(!path.length){o=op[1];continue}
 let t=o
 for(let i=0;i<path.length-1;i++)t=t[path[i]]
 const k=path[path.length-1]
 if(op.length>1)t[k]=op[1];else delete t[k]
 }
 return o
}
