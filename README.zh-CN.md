### Media Capture

> [English](README.md) · **简体中文** · [Français](README.fr.md) · [日本語](README.ja.md) · [Deutsch](README.de.md)  
> [用户手册 (Wiki)](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Home-zh-CN) · [示例笔记库](sample/README.md) · [发布页](https://github.com/Ch1llNoodle/obsidian-media-capture/releases)

Media Capture 是一个 Obsidian 插件，用于将**小宇宙**、**Apple Podcasts**、**豆瓣**的播客与 **YouTube**、**Bilibili** 视频采集为本地 Markdown 笔记，并提供豆瓣收藏同步、微信读书划线、阅读、剧集、课程、任务完成记录、地点、背词、运动与日记信息源等可选模块。

核心播客与视频采集无需账号、API Key、Dataview 或 Templater；其余模块默认关闭，按需启用。

#### 功能

##### 内置功能（无需配套页面）

- **播客与视频采集：** 从小宇宙、Apple Podcasts、豆瓣、YouTube、Bilibili 获取标题、节目／频道信息并下载经校验的本地封面。支持集中清单（默认 `Podcasts.md` / `Videos.md`）、独立笔记、按节目／频道归档三种保存方式，支持自定义写入规则与 Markdown 模板、作品关联、可选日记联动、跨平台同单集播客去重、**补全缺失封面**，以及带全文预览和 `.media-capture-backup` 备份的 **将模板应用到已有记录**。库内播放需另行配置兼容播放器。
- **任务完成记录：** 在库内勾选普通 Markdown 任务时，按核心**日记**配置自动把任务内容、来源链接与完成时间写入当天日记。取消勾选保留日志，再次完成更新时间。开启**跳过当天日记中的任务**后，当天日记内的任务不会追加块 ID 或完成记录。Tasks 和 Dataview 查询中的任务仅在显示文本能唯一匹配未完成任务时记录。遇到同名任务，请在原笔记中勾选。

##### 可选模块

在 **设置 → Media Capture → 功能** 中按需开关；关闭模块会保留其设置与已有记录。

| 模块 | 功能说明 | 支持平台与服务 | 凭证要求 |
| --- | --- | --- | --- |
| **豆瓣同步** | 批量同步在看／看过／想看收藏；支持关键词搜索或粘贴链接导入单条记录并保存本地封面 | 书籍、电影、剧集、音乐、游戏、舞台剧、豆瓣日记 | 豆瓣 Cookie（可在 **服务连接** 扫码登录） |
| **音乐播放** | 解析网易云单曲链接（含 `163cn.tv` 短链）、缓存本地专辑封面，并按当前账号权限实时获取可播放音频流 | 网易云音乐 | 网易云 Cookie（可在 **服务连接** 扫码登录） |
| **阅读记录** | 按天独立保存阅读页码区间；拉取微信读书书架、作者及按章节排序的划线与想法 | 本地阅读页、可选微信读书 | 页码记录无需凭证；微信读书 API Key（支持扫码获取） |
| **剧集与课程记录** | 按季累计勾选剧集进度（勾选某集自动补齐此前未看集数）；拉取多 P 课程与播放列表 | TMDB（剧集）、Bilibili 多 P／合集、YouTube 播放列表 | TMDB Read Access Token；YouTube API Key 可选；Bilibili 无需凭证 |
| **日记信息** | 新建日记时按需填入定位、天气、月相、问候语与诗词，失败时回退默认值，不改写已有日记 | `wttr.in`（月相）、天气／定位接口、DeepSeek、诗词 | 月相无需凭证；其余来源使用各自 Key |
| **地点记录** | 搜索地点 POI 并归一化坐标，供地点与旅行记录使用 | 高德 Web 服务 | 高德 Web 服务 Key |
| **学习同步** | 同步当日背词记录到配套学习页 | 墨墨背单词 | 墨墨开放接口 Token |
| **运动记录** | 按视频标识与目标肌群记录训练进度 | 本地运动页与人体图 | 无需凭证 |

启用阅读记录或豆瓣同步后，**图书信息** 提供可选的书名版本后缀清理（移除 `（全三册）`、`（精装版）` 等版本装帧括号，保留副标题与分卷号）以及可选的作者与译者补全（微信读书提供作者，配套脚本可查询豆瓣详情补全空白的作者与译者）。

##### 配套页面与示例笔记库

[sample.zip](https://github.com/Ch1llNoodle/obsidian-media-capture/releases) · [工作台](sample/Capture%20Sample/zh-CN/工作台.md) · [使用指南](sample/README.md)

用 Obsidian 1.13.1 或更高版本将解压后的 `sample` 作为独立库打开，保留隐藏的 `.obsidian` 文件夹。确认信任随附插件和脚本后，允许第三方插件运行。 点击 **示例日期 → 回顾 → 阅读页数**，本周合计 19 页。日记、任务和追踪都能离线试用。

发行包已配置 Media Capture、Dataview 的 JavaScript 查询、Templater、Maps 和核心日记。使用在线服务时请自行配置账号。源码目录不含插件发行文件，在仓库根目录运行 `npm ci` 和 `npm run sample` 可生成 `release/sample.zip`。

在 **服务连接** 中配置已启用功能需要的 [服务凭证](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Service-connections-zh-CN)（API Key 与 Token 手动填写；豆瓣、网易云音乐和可选的微信读书均支持在 **服务连接** 直接扫码获取）。各模块入口与脚本接口见 [功能模块](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Modules-zh-CN)。

#### 安装

Media Capture 要求 **Obsidian 1.13.0** 或更高版本。

- **第三方插件市场（推荐）：** 打开 **设置 → 第三方插件 → 浏览**，搜索 **Media Capture**，选择 **安装** 并 **启用**。
- **手动安装：** 从 [发布页](https://github.com/Ch1llNoodle/obsidian-media-capture/releases) 下载 `main.js`、`manifest.json`、`styles.css`，放入 `<笔记库>/.obsidian/plugins/media-capture/`，在 **设置 → 第三方插件** 中启用。

> [!IMPORTANT]
> 手动更新时只需替换这三个文件并重新加载插件，请保留 `data.json` 和 `records.json`。

#### 开始使用

1. 点击左侧栏采集图标，或运行 **Media Capture: 采集媒体**。
2. 粘贴播客单集或完整视频链接，选择 **获取媒体信息**。
3. 确认标题、状态、日期与保存位置预览，选择 **保存并打开**。

> [!TIP]
> 核心媒体采集**无需任何服务凭证**。Apple Podcasts 请使用带 `i` 参数的单集链接；Bilibili 短链请先展开后复制完整地址。信息获取失败时可手填标题，封面缺失不影响保存。

在设置首页的 **保存方式** 分组中可配置[保存预设](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Save-layouts-zh-CN)，设置标题旁的帮助按钮可随时打开内置使用指南。在 Obsidian 设置里搜索 **封面目录**、**凭证同步** 或 **常用预设** 可直接定位到对应选项；未启用剧集记录时，搜索 **TMDB** 会先找到模块开关。

#### 凭证跨设备同步

默认情况下新凭证只保存在本机。启用跨设备同步时，请确保各设备使用相同的插件版本：

1. 在凭证最完整的设备打开 **服务连接 → 启用加密同步**，设置并确认至少 12 个字符的独立口令。
2. 让同步工具传输 `.obsidian/plugins/media-capture/data.json`。其他设备收到文件后，在 **服务连接 → 解锁凭证** 输入同一口令。

同步成功后会清除本机单独保存的凭证，解锁前请备份此设备上的独有凭证。同步包含已关闭功能的凭证以及修改与清除。若缺少加密配置，请从已同步设备恢复 `data.json`。旧设置中非空的明文凭证列表会被拒绝。

凭证使用 AES-256-GCM 加密。本机密钥存储会记住解锁密钥，口令不会写入同步文件，请单独保管口令。

#### 数据与网络

- **本地数据与库范围：** 插件仅读写当前 Obsidian 笔记库内的文件，不访问笔记库外的本地路径。`data.json` 保存设置，`records.json` 保存采集元信息及输出索引；API Key 与 Token 默认保存在 Obsidian 本机密钥存储中（开启加密同步后以 AES-256-GCM 密文存入 `data.json`）。跨设备同步时请保留这两个文件，公开配置前务必移除凭证。示例追踪数据保存在 `Capture Sample` 内。
- **全库扫描与批量改写：** 独立笔记索引未命中时，会枚举库内 Markdown 文件并检查元数据缓存。日记联动仅查找指定目录及子目录。开启可选的**任务记录**模块后，插件会通过 Obsidian 缓存读取库内 Markdown 文件以建立任务基线；执行**将模板应用到已有记录**时会扫描匹配的采集笔记并重写，操作前会先预览全文并在同目录保留 `.media-capture-backup` 备份，但仍建议批量改写前自行备份笔记库。
- **账号与网络请求：** 核心媒体采集免费且无需账号或 API Key。采集与补图会访问媒体平台、公开目录及图片服务；可选的搜索、同步、音乐播放和日记来源使用用户自己的第三方账号或 API Key，并仅访问对应服务商。DeepSeek 接收模板提供的提示词，豆瓣收藏与网易云音乐请求使用对应登录 Cookie，可选的微信读书划线同步使用 API Key。**插件不含遥测。** 服务说明和排查步骤详见 [用户手册](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Home-zh-CN)。
- **语言与平台：** 界面跟随 Obsidian 语言，支持简体中文、英文、法文、日文和德文（`zh`、`en`、`fr`、`ja`、`de`），可在桌面和移动端启用。Windows 上的 Chromium 与 WebKit 模拟测试覆盖了 320 至 1280 像素宽的采集和扫码界面，以及跨引擎凭证解锁。Android、iOS 和 macOS 的实际登录、文件同步和播放仍待真机验证。

#### 开发

```sh
npm ci
npm run check
```

构建产物位于 `release/media-capture/`。本地部署时，将 `.deploy.example.json` 复制为 `.deploy.local.json`，填写笔记库绝对路径 `vaultPath`，再运行 `npm run deploy`。部署只更新运行文件，保留设置与记录。请将源码仓库与插件安装目录分开管理。

#### 许可证

[GNU 通用公共许可证 v3.0（`GPL-3.0-only`）](LICENSE)。示例人体素材的来源和 MIT 许可位于 [assets](sample/Capture%20Sample/assets/SOURCE.md)。
