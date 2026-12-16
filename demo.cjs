process.env.UGE_MEMORY='1'
process.env.NEXT_PUBLIC_SOCKET_URL='http://localhost:4010'
process.env.CLIENT_ORIGIN='http://localhost:3010'
const {result}=require('concurrently')([{command:'next dev -p 3010'},{command:'tsx server/index.ts',env:{PORT:'4010'}}],{killOthers:['failure','success']})
result.catch(()=>process.exitCode=1)