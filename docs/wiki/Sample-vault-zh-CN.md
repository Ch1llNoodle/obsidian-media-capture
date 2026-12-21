> [English](Sample-vault.md) · **简体中文** · [Français](Sample-vault-fr.md) · [日本語](Sample-vault-ja.md) · [Deutsch](Sample-vault-de.md)

示例笔记库提供开箱即用的交互页面与模板，无需编写代码即可体验全部模块。

## 快速部署

1. 打开 [源码仓库](https://github.com/Ch1llNoodle/obsidian-media-capture)，选择 **Code → Download ZIP**，解压后进入 `sample` 目录。
2. 将整个 `Capture Sample` 文件夹复制到 Obsidian 笔记库根目录，保持文件夹名称以及 `scripts/demo.js`、`scripts/strings.json` 完整。
3. 打开 `Capture Sample/Start.md`，选择 **简体中文**、**English**、**Français**、**日本語**（`Capture Sample/ja/はじめに.md`）或 **Deutsch**（`Capture Sample/de/Starten.md`）。每种语言都包含操作说明、交互控件、状态提示与日记模板。
4. 按页面提示开启需要试用的模块，并只填写对应的服务凭证。

## 设置搜索练习

1. 在 Obsidian 设置中搜索 **常用预设**，打开结果查看保存方式。无需点击 **应用预设**。
2. 搜索 **封面目录**。关闭 **保存本地封面** 时，目录框会变灰。
3. 搜索 **TMDB**。未启用 **剧集记录** 时，结果会定位到这个开关。

## 两台设备验证（可选）

示例页无需填写密钥或口令。跨设备使用时请在 Media Capture 的 **服务连接** 中配置[凭证同步](Service-connections-zh-CN.md)。

已配置豆瓣或微信读书时，在第二台设备点击豆瓣的 **校验登录状态** 或微信读书的 **校验 Key**。校验会联网，成功后无需重新扫码，也不会导入收藏或划线。

## 插件依赖

| 功能 | 所需插件与设置 |
| --- | --- |
| **媒体采集** | 仅需 Media Capture |
| **任务完成记录** | Media Capture + 核心**日记**插件 |
| **交互式追踪页**（阅读、剧集、地点、学习、运动、豆瓣） | Media Capture + **Dataview**（开启 **Enable JavaScript Queries**，并在**阅读视图**下打开） |
| **日记来源模板** | Media Capture + **Templater** |

## 先试离线示例

- **阅读示例：** 填写书名与日期，载入进度后输入页码并保存，再重新载入同一本书验证记录。
- **运动示例：** 填写视频标识，在人体图上点选肌群，保存后重新载入验证。

> [!TIP]
> **阅读页码**与**运动记录**可离线使用。点击「同步微信读书划线」才会请求阅读服务。

### 其他示例页面

- **剧集：** 搜索剧集、选择季度并勾选观看进度。
- **地点：** 搜索地点并写入到访链接。
- **学习：** 同步并保存今日词数。
- **微信读书划线和想法** · 保存到 `Capture Sample/reading/`，与页码文件 `data/reading.json` 分开。点击同步会处理账号内有划线或想法的普通书籍，范围不限于当前书名。
- **Douban** · 书籍、剧集、电影、音乐、游戏和舞台剧支持批量同步。粘贴条目链接可添加书籍、电影、剧集、音乐、游戏、舞台剧或日记。
- **日记来源：** 演示如何在空白日期笔记中插入 Templater 模板。

## 目录结构与数据

```text
Capture Sample/
├── Start.md           # 语言选择与英文总入口
├── zh-CN/开始使用.md  # 简体中文指南
├── fr/Demarrer.md     # 法语指南
├── ja/はじめに.md     # 日语指南
├── de/Starten.md      # 德语指南
├── data/              # 追踪模块 JSON 数据
├── reading/           # 微信读书划线和想法
├── daily/             # 生成的示例日记
├── places/            # 地点笔记
├── image/             # 封面图片
└── scripts/           # 必需的 demo.js 与 strings.json
```

- 媒体采集与任务完成记录沿用现有插件与核心**日记**设置。
- 示例日期默认按 `Asia/Shanghai` 时区归属。

## 语言与隐私说明

- **跨语言数据互通：** 切换示例语言会更新控件、说明与模板文案，但书籍、视频与肌群的稳定标识保持不变，可跨语言载入同一份记录。
- **不做自动翻译：** 服务商返回的标题与天气、以及你自己填写的名称和记录内容均不会被自动翻译。
- **仅在主动操作时生效：** 追踪控件打开时只读取本地数据。同步后若笔记含远程封面，阅读时可能加载图片。Dataview 的 JavaScript 查询可以读写文件，只在信任脚本时开启。

---

[← 服务凭证](Service-connections-zh-CN.md) · [常见问题 →](Troubleshooting-zh-CN.md)
