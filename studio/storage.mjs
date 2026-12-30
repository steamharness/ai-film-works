import { randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, open, mkdir } from 'node:fs/promises';
import { join } from 'node:path';


// Every catalog operation is relative to the active project. A title is never a path.
export const idPattern = /^[a-f0-9]{32}$/;
export function videoId(id) {
  if (typeof id !== 'string' || !idPattern.test(id)) throw new Error('作品编号无效，请从作品库重新选择。');
  return id;
}
export function newId() { return randomUUID().replaceAll('-',''); }
export const optional = async path => lstat(path).catch(error => {
  if (error.code !== 'ENOENT') throw error;
});
export async function directory(path, create = false) {
  if (create) await mkdir(path,{mode:0o700}).catch(error=>{ if(error.code!=='EEXIST') throw error; });
  const stat = await optional(path);
  if (stat && !stat.isDirectory()) throw new Error('视频库必须是项目内的普通目录。');
  return stat ? path : null;
}
export async function folder(root, id) {
  videoId(id);
  const base = await directory(join(root,'videos'));
  const dir = base && await directory(join(base,id));
  if (!dir) throw new Error('找不到这部作品，请刷新作品库。');
  return dir;
}
export async function read(dir, file, limit) {
  const path = join(dir,file);
  if (!(await optional(path))?.isFile()) throw new Error('作品文件不存在或不是普通文件。');
  const fd = await open(path,constants.O_RDONLY | (constants.O_NOFOLLOW || 0));
  try {
    const stat = await fd.stat();
    if (!stat.isFile() || stat.size > limit || stat.nlink !== 1) throw new Error('作品文件不符合读取要求。');
    return await fd.readFile();
  } finally { await fd.close(); }
}
