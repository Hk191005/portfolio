import {randomBytes,scryptSync} from 'node:crypto'
import {readFileSync} from 'node:fs'
if(process.stdin.isTTY)throw Error('Provide the password via a private pipe')
const p=readFileSync(0,'utf8').replace(/\r?\n$/,'')
if(p.length<20||p.length>256||/[\r\n]/.test(p))throw Error('Expected one line of 20 to 256 characters')
const salt=randomBytes(16).toString('hex')
console.log(salt+':'+scryptSync(p,salt,64).toString('hex'))
