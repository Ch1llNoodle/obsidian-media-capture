> [English](Modules.md) · **简体中文** · [Français](Modules-fr.md) · [日本語](Modules-ja.md) · [Deutsch](Modules-de.md)

在 **设置 → Media Capture → 功能** 中按需开启模块即可。内置使用指南的“各功能用法”会说明每个模块的准备、操作与结果，设置页则专注于开关与参数配置。

启用阅读记录或豆瓣同步后，**图书信息** 可单独控制书名清理和作者补全。清理仅移除明确的版本、装帧与套装后缀，保留分卷和副标题。微信读书提供作者，豆瓣详情还可提供译者。配套脚本可按需查询详情并补全空白属性。

> [!NOTE]
> 关闭模块会保留其配置与历史记录，仅停止对应的记录操作。

## 模块总览

| 模块 | 操作入口 | 准备事项 |
| --- | --- | --- |
| **媒体采集** | 侧栏图标或 **采集媒体** 命令 | 分享链接（无需服务凭证） |
| **任务完成记录** | 勾选普通 Markdown 任务 | 核心**日记**设置与任务记录标题 |
| **剧集记录** | 配套剧集或课程页面 | TMDB Read Access Token（剧集）；可选 YouTube API Key（播放列表；Bilibili 无需凭证） |
| **阅读记录** | 配套阅读页面 | 书名与页码（免凭证）；可选微信读书 API Key（`wereadApiKey`，支持扫码获取）用于同步书籍划线 |
| **地点记录** | 配套地点页面 | 高德 Web 服务 Key |
| **学习同步** | 配套同步按钮 | 墨墨开放接口 Token |
| **运动记录** | 配套运动页面 | 视频标识与肌群选项（无需服务凭证） |
| **豆瓣同步** | 书籍、剧集、电影、音乐、游戏和舞台剧支持批量同步。粘贴条目链接可添加书籍、电影、剧集、音乐、游戏、舞台剧或日记。 | `doubanCookie` |
| **音乐播放** | 配套音乐卡片页面 | `neteaseCookie`（网易云音乐扫码登录） |
| **日记信息** | 使用配套模板新建日记 | 选择所需来源并填写对应凭证 |

## 配套页面说明

Media Capture 负责提供记录与写入能力，笔记库负责提供交互页面与展示布局。

> [!IMPORTANT]
> 仅开启模块开关或填写 Token **不会**自动生成书架、地图或日记模板。可直接复制 [示例笔记库](Sample-vault-zh-CN.md) 提供的最小页面，无需自己编写脚本。

### 各模块行为细节

- **剧集记录：** 勾选某集会自动补齐截至该集的未看集数；取消勾选仅影响当前单集。
- **阅读记录：** 按天独立保存每日阅读页码范围。
- **学习同步：** 按页面时区仅处理当天数据（示例库默认使用 `Asia/Shanghai`）。

## 日记信息来源

定位、天气、月相、问候语与诗词均可独立开启，默认均为 **不使用**：

- **月相免凭证：** 直接使用 `wttr.in`，无需填写任何密钥。
- **失败优雅回退：** 已关闭或请求失败的来源不返回内容，由模板回退至默认值。
- **不改写历史日记：** 开启日记来源不会重写已存在的旧日记。

### Douban API

关键词搜索返回 `{ title, url }` 列表。搜索受限时可粘贴条目直链。传入 `imageFolder` 可下载经校验的封面。单条结果包含 `id`、`kind`、`title`、`url`、`cover` 和 `date`。

```js
const { services } = plugin.records;
const results = await services.searchDouban(keyword);
const item = await services.fetchDoubanItem(url, { imageFolder });
```

### WeRead API

需开启**阅读记录**并配置微信读书 API Key（`wrk-...`，可在 **服务连接** 点击「扫码获取」自动换取或手动粘贴）。接口返回归一化书目（`bookId`、`title`、`author`、`cover`、`noteCount`、`reviewCount`、`sort`、`bookType`）与按章节顺序排列的划线与想法（`id`、`text`、`thought`、`chapterTitle`、`range`、`date`）。

```js
const { services } = plugin.records;
const books = await services.fetchWereadNotebooks();
const { highlights } = await services.fetchWereadHighlights(books[0].bookId);
```

### 网易云音乐 API

需开启**音乐播放**并在 **服务连接** 扫码登录网易云音乐（`neteaseCookie`）。支持歌曲 ID、网页／手机链接、分享文案与 `163cn.tv` 短链；传入 `imageFolder` 可自动将经校验的 `*.music.126.net` 封面缓存在本地。音频流链接具有时效性，建议点击播放时按需获取、勿写入笔记。

```js
const { services } = plugin.records;
const song = await services.fetchNeteaseSong(url, { imageFolder });
const stream = await services.fetchNeteaseSongUrl(song.id, { level: 'exhigh' });
```

---

[← 保存方式](Save-layouts-zh-CN.md) · [服务凭证 →](Service-connections-zh-CN.md)
