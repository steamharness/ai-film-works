// The gallery also accepts authored, full-HD compositions. They are never offered
// as presets to the three-scene renderer or exposed as an arbitrary file import.
import { asFields, normalizeBrief, plainText, styles, themes } from './brief.mjs';

export const libraryStyles = { ...styles, showcase:'功能宣传片' };

export function storedBrief(input) {
  if (input?.style !== 'showcase') return normalizeBrief(asFields(input));
  const {series,part,style,theme,format,music,seconds,width,height,scenes} = input;
  if (!['steamharness-studio','steamharness-studio-narrated'].includes(series) || !Number.isInteger(part) || part < 0 || part > 8 ||
      typeof theme !== 'string' || !Object.hasOwn(themes,theme) || !['wide','tall'].includes(format) || music !== 'on' ||
      width !== (format==='wide'?1920:1080) || height !== (format==='wide'?1080:1920) || seconds !== (part === 0 ? 30 : 18) ||
      !Array.isArray(scenes) || scenes.length !== (part === 0 ? 9 : 3)) {
    throw new Error('宣传片的系列、画布、时长或分镜无效。');
  }
  const originalTitle=plainText(input.originalTitle,60,'作品名');
  const topic=plainText(input.topic,18,'功能名');
  if (/[,，#、]/u.test(topic)) throw new Error('功能名无效。');
  const chapters=scenes.map(({title,line,at},i)=>{
    if (!Number.isFinite(at) || at>=seconds || (i===0 ? at!==0 : at<=scenes[i-1].at)) {
      throw new Error('宣传片的分镜时间无效。');
    }
    return {at,title:plainText(title,36,'分镜标题'),line:plainText(line,60,'分镜说明',true)};
  });
  return {series,part,originalTitle,topic,style,theme,format,music,seconds,width,height,scenes:chapters};
}
