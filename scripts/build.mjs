import {cpSync,rmSync} from 'node:fs';
const target = new URL('../dist/', import.meta.url);
rmSync(target, {recursive:true, force:true});
cpSync(new URL('../web/', import.meta.url), target, {recursive:true});
console.log('Built static version in dist/');
