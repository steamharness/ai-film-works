# SteamHarness Studio 功能宣传片

在「光序片场」的成片看板里打开 **Studio · 横屏解说版** 或 **Studio · 竖屏解说版**。每个合集包含一支 30 秒总览和八支 18 秒分集，共 2 分 54 秒。影片用普通话 AI 旁白讲解操作，中文字幕直接显示在画面上。画面按 Studio 功能重绘，使用示例数据。

**Studio · 功能宣传片** 和 **Studio · 竖屏宣传片** 保留原始画面和纯音乐。切换画幅、连播或对比时，看板会匹配同一版配音。

| 总览时间 | 分集 | 演示 |
| --- | --- | --- |
| 00:03 | 01 工作台 | 搜索项目、对话和运行记录，找回上次的发布清单 |
| 00:06 | 02 Bot 助手 | 提出做报名看板的需求，核对文件写入审批 |
| 00:09 | 03 工作流 | 使用不同区域参数并行运行两份周报 |
| 00:12 | 04 看板 | 检查手机、平板和卡片中的排版 |
| 00:15 | 05 入口互调 | 看板打开视频导演，工作流渲染，成片回到对话 |
| 00:18 | 06 执行轨迹 | 从出错节点查到输入列名不匹配 |
| 00:21 | 07 团队协作 | 按发送人和日期筛选聊天记录，回到原会话 |
| 00:24 | 08 商店分享 | 打包多入口项目，审核通过后从商店导入 |

## 看片与交付

- 合集页点 **按集连播**。预览页可选集、切换画幅和点分镜跳转。同一集的两种画幅使用相同的时间线。单片点 **对比台** 会优先配对另一种画幅。选中两部后也能自行配对。
- 横屏原片为 1920 × 1080，竖屏原片为 1080 × 1920。两者均为 30 fps 的 H.264 MP4，带 AAC 立体声。看板读取 VP9 / Opus 的 WebM 预览。图表、按钮、文字和操作区按画幅分别排版。
- 解说版可以直接打开 [横屏播放页](../../videos/exports/SteamHarness-Studio-Narrated/index.html) 或 [竖屏播放页](../../videos/exports/SteamHarness-Studio-Vertical-Narrated/index.html)。同名 ZIP 另附每集的中英文 WebVTT 字幕，便于剪辑。
- 纯音乐版的 [横屏离线播放](../../videos/exports/SteamHarness-Studio/index.html) 与 [竖屏离线播放](../../videos/exports/SteamHarness-Studio-Vertical/index.html) 可以直接用浏览器打开。转交时选择同名 ZIP，解压后保留原目录结构。每包含九个 MP4、九张独立封面、播放页、九宫格预览和 CSV 校验清单。
- 这些是独立制作的合成。预览页的 **引用文案** 只填写导演草稿，后续发送时由当前 Bot 按三幕模板另做新片。直接观看、导出、对比和使用以下渲染脚本均无需模型。

## 重制中文解说版

[解说版合成](source/narrate.mjs) 从作品库读取纯音乐版的画面，保留原片的章节和时长。[解说素材](assets/narration/) 按分集代号整理。每集的 `voice.flac` 是普通话旁白，`score.flac` 是已在旁白处降低音量的原创器乐。`cues.json` 记录画内字幕时间和文案。改词时也要同步 `zh.vtt` 和 `en.vtt`。重新合成已有音轨无需调用语音模型。普通 Bot 模板不会自动给新片配音。

在项目根目录执行以下命令。只重做一集时，在命令末尾加分集代号，例如 `link`。省略 `--render` 可以单独检查字幕和排版。

```sh
node campaigns/studio/source/narrate.mjs --render
node campaigns/studio/source/narrate.mjs --portrait --render
```

临时输出在 `.checks/studio-promo/narrated-masters/` 和 `.checks/studio-promo/narrated-portrait-masters/`。使用下文的入库、导出或播放器校验命令时，加上 `--narrated` 选择解说版。已有作品不会被覆盖。

## 修改与重制

每部作品的 `videos/<作品编号>/source/` 中都有一份独立的 HyperFrames 合成，包含本地资源和配乐。请先复制到工作目录再编辑。直接改已入库作品的源文件不会自动更新视频。

- [分集文案](source/episodes.mjs) 与 [界面演示](source/demo.mjs) 控制八集的具体内容。[分镜与名称](source/series.mjs) 负责清单和章节时间。
- [通用样式](source/style.css)、[竖屏排版](source/portrait.css) 和 [GSAP 时间线](source/motion.js) 控制画面。总览分别使用 [总览合成](source/overview.mjs)、[竖屏样式](source/portrait-overview.css) 和 [总览时间线](source/overview-motion.js)。
- [三维物件](source/objects.js) 的成片素材已保存在 `assets/`。音乐由 [本地合成器](source/sound.mjs) 根据每集的音高与节拍生成。[视觉规范](DESIGN.md) 记录色彩、字体、转场和画幅要求。

以下命令都在「光序片场」项目根目录执行。使用项目锁定的依赖、Node.js 24、Chrome、FFmpeg 和 FFprobe。机器需要支持中文字体。先制作八个分集，总览会从相同画幅的分集提取演示片段。

```sh
npm ci
node campaigns/studio/source/produce.mjs --check --render
node campaigns/studio/source/overview.mjs --render
node campaigns/studio/source/produce.mjs --portrait --check --render
node campaigns/studio/source/overview.mjs --portrait --render
```

只修改一集时，可在 `produce.mjs` 后面指定代号，如 `node campaigns/studio/source/produce.mjs link --check --render`。输出临时存放在 `.checks/studio-promo/masters/` 和 `.checks/studio-promo/portrait-masters/`，不会覆盖正式作品。先检查临时输出，再决定是否收入作品库。

```sh
node campaigns/studio/source/review.mjs
node campaigns/studio/source/review.mjs --overview
node campaigns/studio/source/review.mjs --portrait
node campaigns/studio/source/review.mjs --portrait --overview
```

如需重绘三维物件，复制 `campaigns/studio/tools/` 下两个 npm 清单到 `.checks/tools/`，在项目根目录执行 `npm ci --prefix .checks/tools`。用 `node campaigns/studio/source/render-objects.mjs link --proof` 预览。确认后用 `--force` 替代 `--proof` 重新生成这一集的物件素材。可选的 `--map` 检查需要将本机 HyperFrames 技能中的 `scripts/animation-map.mjs` 复制到 `.checks/tools/`。

## 作品库和校验

`install.mjs` 使用稳定编号和校验摘要，遇到同一编号下的不同内容会停止，保留已入库作品及整理资料。新一轮改版需要在 `series.mjs` 使用新的编号前缀与合集名。导出程序在同名交付包已存在时另建编号副本。每份原片都可通过 CSV 中的 SHA-256 校验。

```sh
node campaigns/studio/source/install.mjs
node campaigns/studio/source/install.mjs --portrait
node campaigns/studio/source/deliver.mjs
node campaigns/studio/source/deliver.mjs --portrait
npm test
npm run verify
```

完整的两套作品与离线交付包就绪后，可执行 `node campaigns/studio/source/check-player.mjs` 和 `node campaigns/studio/source/check-player.mjs --portrait`。此项检查只读作品库，并在无头浏览器测试看板与离线页。若将本机 SteamHarness CLI 的 `dist/index.js` 路径作为第一个参数，则通过视频工坊实际查询目录和读取预览。
