// Only short plain text and enumerated options can reach the compositor.
export const styles = { cinema: '电影感', fluid: '轻快产品', pulse: '强节奏宣传' };
export const themes = { dark: '深色', light: '浅色' };
export const formats = { wide: [1280, 720], tall: [720, 1280] };
export const lengths = [6, 9, 12, 15, 18, 24, 30];

export function plainText(value, max, field, optional = false) {
  if (typeof value !== 'string') throw new Error(`请填写${field}。`);
  const text = value.normalize('NFC').replace(/\s+/gu, ' ').trim();
  if ((!text && !optional) || [...text].length > max || /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(text)) {
    throw new Error(`${field}请使用${optional ? '不超过' : '1 到 '}${max} 个可见字符。`);
  }
  return text;
}

export function normalizeBrief(values) {
  const choice = (options, key) => {
    const value = values[key];
    if (typeof value !== 'string' || !Object.hasOwn(options, value)) throw new Error('请从可用的模板、画布和比例中选择。');
    return value;
  };
  const seconds = Number(values.seconds);
  if (!lengths.includes(seconds)) throw new Error('时长支持 6、9、12、15、18、24 或 30 秒。');
  const style = choice(styles, 'style');
  const theme = choice(themes, 'theme');
  const format = choice(formats, 'format');
  const music = values.music ?? 'on';
  if (!['on', 'off'].includes(music)) throw new Error('配乐请选择开启或关闭。');
  const scenes = ['opening', 'middle', 'ending'].map((key, i) => ({
    title: plainText(values[key], 14, `第 ${i + 1} 幕标题`),
    line: plainText(values[`${key}Line`] ?? '', 30, `第 ${i + 1} 幕说明`, true)
  }));
  return { style, theme, format, seconds, music, scenes };
}

export function asFields(brief) {
  const { style, theme, format, music, seconds, scenes } = brief;
  return { style, theme, format, music, seconds: String(seconds), opening: scenes[0].title, openingLine: scenes[0].line,
    middle: scenes[1].title, middleLine: scenes[1].line, ending: scenes[2].title, endingLine: scenes[2].line };
}

export const examples = [
  {
    opening: '山海之间', openingLine: '沿着潮汐，去看海岸的另一面',
    middle: '风起时', middleLine: '白帆穿过群山投下的影子',
    ending: '向晚而行', endingLine: '把最后一缕日光，留在海上',
    style: 'cinema', theme: 'dark', format: 'wide', seconds: 12, music: 'on'
  },
  {
    opening: '听见微光', openingLine: '一场关于声音的设计实验',
    middle: '让杂音退去', middleLine: '把每一层细节，轻轻送进耳朵',
    ending: '戴上好心情', endingLine: '微光耳机春日系列',
    style: 'fluid', theme: 'light', format: 'wide', seconds: 9, music: 'on'
  },
  {
    opening: '节拍入夜', openingLine: '日落以后，城市换个速度',
    middle: '低音先行', middleLine: '跟着鼓点，踏进露天舞池',
    ending: '今夜见', endingLine: '河岸音乐现场',
    style: 'pulse', theme: 'dark', format: 'tall', seconds: 6, music: 'on'
  }
];
