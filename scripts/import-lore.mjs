import {readdir,readFile} from 'node:fs/promises';
import {join,relative,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createLoreStore} from '../src/lore-store.mjs';

const folder=process.argv[2];
if(!folder)throw new Error('Usage: node scripts/import-lore.mjs FOLDER [DATA_DIRECTORY]');
const root=resolve(folder),files=[];
async function walk(directory){for(const entry of await readdir(directory,{withFileTypes:true})){const path=join(directory,entry.name);if(entry.isDirectory())await walk(path);else if(entry.isFile()&&entry.name.endsWith('.json'))files.push({path:relative(root,path).replaceAll('\\','/'),content:await readFile(path,'utf8')});}}
await walk(root);
const data=process.argv[3]||dirname(process.env.LUMEN_WORKSPACE_FILE||join(process.env.LUMEN_DATA_DIR||fileURLToPath(new URL('../data/',import.meta.url)),'workspace.json'));
console.log(JSON.stringify(await createLoreStore(join(resolve(data),'lore')).import(files)));
