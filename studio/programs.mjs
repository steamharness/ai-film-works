import { existsSync } from 'node:fs';
import { delimiter, join, dirname } from 'node:path';
import { spawn } from 'node:child_process';

export const renderer = root => join(root, 'node_modules/hyperframes/bin/hyperframes.mjs');

export function videoEnvironment() {
  // Do not send the host's account environment or provider configuration to tools.
  const env = { CI:'1', HYPERFRAMES_NO_TELEMETRY:'1', HYPERFRAMES_NO_UPDATE_CHECK:'1',
    HYPERFRAMES_NO_AUTO_INSTALL:'1', HYPERFRAMES_NO_WARM_CHECK:'1', DO_NOT_TRACK:'1' };
  for (const key of ['HOME','TMPDIR','TMP','TEMP','LANG','LC_ALL','USERPROFILE','LOCALAPPDATA','APPDATA','SystemRoot','WINDIR','USER','HYPERFRAMES_BROWSER_PATH']) {
    if (process.env[key]) env[key] = process.env[key];
  }
  const search = [dirname(process.execPath), process.env.PATH];
  if(process.platform !== 'win32') search.push('/opt/homebrew/bin','/usr/local/bin','/usr/bin','/bin');
  env.PATH = search.filter(Boolean).join(delimiter);
  const chrome = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync);
  if (chrome && !env.HYPERFRAMES_BROWSER_PATH) env.HYPERFRAMES_BROWSER_PATH=chrome;
  return env;
}

export function runProgram(binary, args, { cwd, signal, timeout = 240000, env = videoEnvironment() } = {}) {
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, {cwd, env, shell:false, windowsHide:true, stdio:['ignore','pipe','pipe']});
    let log = '', reason, kill;
    const collect = data => { log=(log+data).slice(-12000); };
    child.stdout.on('data',collect);
    child.stderr.on('data',collect);
    function cancel(error) {
      if (reason) return;
      reason=error;
      child.kill('SIGTERM');
      kill=setTimeout(()=>child.kill('SIGKILL'),3000);
      kill.unref();
    }
    const abort = () => cancel(new Error('已停止视频制作。'));
    const timer=setTimeout(()=>cancel(new Error('视频渲染超时，请缩短时长后重试。')),timeout);
    signal?.addEventListener('abort',abort,{once:true});
    function clean() {
      clearTimeout(timer); clearTimeout(kill);
      signal?.removeEventListener('abort',abort);
    }
    child.once('error',error => {
      clean();
      reject(new Error(error.code==='ENOENT' ? `找不到 ${binary}，请检查本地安装。` : error.message));
    });
    child.once('close',code=>{
      clean();
      if(reason) return reject(reason);
      if(code!==0) return reject(new Error(`${args[0]?.endsWith('hyperframes.mjs')?'HyperFrames':binary} 执行失败。${log.replace(/\x1b\[[0-9;]*m/g,'').trim().slice(-1200)}`));
      resolve(log.trim());
    });
  });
}
