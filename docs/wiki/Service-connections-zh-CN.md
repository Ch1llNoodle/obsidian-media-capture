> [English](Service-connections.md) · **简体中文** · [Français](Service-connections-fr.md) · [日本語](Service-connections-ja.md) · [Deutsch](Service-connections-de.md)

开启对应模块或选择日记来源后，进入 **设置 → Media Capture → 服务连接**。页面仅展示当前已启用功能实际需要的凭证项（地点搜索与天气共用高德凭证）。

> [!NOTE]
> 输入框默认隐藏内容，点击眼睛图标可临时查看。已填入值仅代表已保存，**不会**自动测试连接是否可用。

## 凭证对照表

| 用途 | 服务商 | 填写内容 |
| --- | --- | --- |
| **剧集资料** | TMDB | `API Read Access Token`（不可用 v3 API Key 代替） |
| **课程／分集播放列表** | YouTube | Data API v3 Key（可选；留空自动免 Key 解析，Bilibili 无需凭证） |
| **学习同步** | 墨墨 | 开放接口 Token |
| **地点与天气** | 高德 | Web 服务 Key |
| **定位** | 腾讯地图 | 定位服务 Key |
| **问候语** | DeepSeek | API Key |
| **诗词** | 今日诗词 | User Token |
| **月相** | `wttr.in` | 无需凭证 |
| Douban | Douban | 启用豆瓣同步，在 Media Capture → 服务连接点击「扫码登录」，使用手机豆瓣 App 扫码确认（校验通过后自动保存）。 |

### 无需填写服务凭证的功能

- **媒体采集**、**阅读记录**、**运动记录**和**任务完成记录**均不需要上述 Key。

## 安全与存储

> [!WARNING]
> 请在各服务商的开发者／API 后台自行申请凭证，并**只粘贴到插件设置中**，切勿写入示例笔记或公开仓库。

- 关闭某项功能会隐藏其凭证输入框，但不会删除已保存的值。
- 公开或分享配置前，请先从 `data.json` 中移除凭证。

## 网络请求与隐私

仅在主动执行采集、搜索、同步或插入日记模板时才会发起网络请求：

- **DeepSeek** 接收模板中提供的提示词。
- **腾讯 IP 定位**、**高德天气**与 **`wttr.in`** 接收对应的位置查询参数。
- 服务商返回的标题、天气描述及后端错误信息会保留其原始语言。

若请求失败，请检查凭证类型、网络连通性与服务账号权限，具体排查见 [常见问题](Troubleshooting-zh-CN.md)。

---

[← 功能模块](Modules-zh-CN.md) · [示例笔记库 →](Sample-vault-zh-CN.md)
