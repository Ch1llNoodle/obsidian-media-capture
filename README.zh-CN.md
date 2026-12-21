### Media Capture

> [English](README.md) · **简体中文** · [Français](README.fr.md) · [日本語](README.ja.md) · [Deutsch](README.de.md)  
> [用户手册 (Wiki)](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Home-zh-CN) · [示例笔记库](sample/README.md) · [发布页](https://github.com/Ch1llNoodle/obsidian-media-capture/releases)

将**豆瓣**、**小宇宙**、**Apple Podcasts** 的播客及 **YouTube**、**Bilibili** 视频采集为 Obsidian 中的 Markdown 笔记，并可选扩展阅读、剧集、课程、地点、学习、任务记录与日记追踪。支持集中清单、独立笔记和按节目／频道归档；默认播客写入 `Podcasts.md`，视频写入 `Videos.md`。

#### 安装

Media Capture 1.0.0 要求 **Obsidian 1.13.0** 或更高版本。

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

在设置首页的 **保存方式** 分组中，选择[保存预设](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Save-layouts-zh-CN)，或直接修改播客和视频清单路径。设置标题旁的帮助按钮可随时打开内置使用指南。

在 Obsidian 设置里搜索 **封面目录**、**凭证同步** 或 **常用预设**，点击结果即可定位到对应设置。未启用剧集记录时，搜索 TMDB 会先找到模块开关。

#### 功能与示例

| 功能领域 | 说明 |
| --- | --- |
| **媒体记录** | 自定义写入规则与 Markdown 模板，支持封面保存、关联作品及日记联动。库内播放需另行配置兼容播放器。 |
| **任务记录** | 将完成的 Markdown 任务和来源链接写入当天日记，沿用核心**日记**配置。取消勾选保留日志，再次完成更新时间。 |
| **追踪与同步** | 按需开启剧集、阅读、地点、学习、运动、豆瓣收藏及日记来源。入口与依赖见 [功能模块](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Modules-zh-CN)。 |

启用阅读记录或豆瓣同步后，**图书信息** 可单独控制书名清理和作者补全。清理仅移除明确的版本、装帧与套装后缀，保留分卷和副标题。微信读书提供作者，豆瓣详情还可提供译者。配套脚本可按需查询详情并补全空白属性。

如需不写代码试用交互式追踪功能，可将整个 [Capture Sample](sample/README.md) 文件夹复制到笔记库根目录，打开 `Start.md` 选择语言（除中文、英文、法文外，也包含日语 `ja/はじめに.md` 与德语 `de/Starten.md`）：

- 交互式追踪页需要 **Dataview** 并开启 **Enable JavaScript Queries**。
- 日记来源模板使用 **Templater**；任务记录使用核心**日记**。
- 运动示例附带人体图，请将全部脚本与素材随文件夹一起复制。

在 **服务连接** 中配置已启用功能需要的 [服务凭证](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Service-connections-zh-CN)（各项 API Key / Token 手动填写；豆瓣和可选的微信读书均支持在 **服务连接** 中直接扫码获取凭证）。

#### 凭证跨设备同步

使用加密同步时，建议所有设备使用相同的插件版本。默认新凭证只保存在本机。

1. 在凭证最完整的设备打开 **服务连接 → 启用加密同步**，设置并确认至少 12 个字符的独立口令。
2. 让同步工具传输 `.obsidian/plugins/media-capture/data.json`。其他设备收到文件后，在 **服务连接 → 解锁凭证** 输入同一口令。

同步成功后会清除本机单独保存的凭证。解锁前请备份此设备上的独有凭证。同步包含已关闭功能的凭证。若缺少加密配置，请从已同步的设备恢复 `data.json`。旧设置中非空的明文凭证列表会被拒绝。

插件用 AES-256-GCM 加密凭证。本机密钥存储会记住解锁密钥，口令不会写入同步文件。修改和清除凭证也会同步。请单独保管口令。

#### 数据与网络

- **本地数据与库范围：** 插件仅读写当前 Obsidian 笔记库内的文件，不访问笔记库外的本地路径。`data.json` 保存设置，`records.json` 保存采集元信息及输出索引；API Key 与 Token 默认保存在 Obsidian 本机密钥存储中（开启加密同步后以 AES-256-GCM 密文存入 `data.json`）。跨设备同步时请保留这两个文件，公开配置前务必移除凭证。示例追踪数据保存在 `Capture Sample` 内。
- **全库扫描与批量改写：** 独立笔记索引未命中时，会枚举库内 Markdown 文件并检查元数据缓存。日记联动仅查找指定目录及子目录。开启可选的**任务记录**模块后，插件会通过 Obsidian 缓存读取库内 Markdown 文件以建立任务基线；执行**将模板应用到已有记录**时会扫描匹配的采集笔记并重写，操作前会先预览全文并在同目录保留 `.media-capture-backup` 备份，但仍建议批量改写前自行备份笔记库。
- **账号与网络请求：** 核心媒体采集免费且无需账号或 API Key。采集与补图会访问媒体平台、公开目录及图片服务；可选的搜索、同步和日记来源使用用户自己的第三方账号或 API Key，并仅访问对应服务商。DeepSeek 接收模板提供的提示词，豆瓣收藏请求使用登录 Cookie，可选的微信读书划线同步使用 API Key。**插件不含遥测。** 服务说明和排查步骤详见 [用户手册](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Home-zh-CN)。
- **语言与平台：** 界面跟随 Obsidian 语言，支持简体中文、英文、法文、日文和德文（`zh`、`en`、`fr`、`ja`、`de`）。插件可在桌面和移动端启用。Windows 上的 Chromium 与 WebKit 模拟测试覆盖了 320 至 1280 像素宽的采集和扫码界面，以及跨引擎凭证解锁。Android、iOS 和 macOS 的实际登录、文件同步和播放仍待真机验证。

#### 开发

```sh
npm ci
npm run check
```

构建产物位于 `release/media-capture/`。本地部署时，将 `.deploy.example.json` 复制为 `.deploy.local.json`，填写笔记库绝对路径 `vaultPath`，再运行 `npm run deploy`。部署只更新运行文件，保留设置与记录。请将源码仓库与插件安装目录分开管理。

#### 许可证

[GNU 通用公共许可证 v3.0（`GPL-3.0-only`）](LICENSE)。示例人体素材的来源和 MIT 许可位于 [assets](sample/Capture%20Sample/assets/SOURCE.md)。
