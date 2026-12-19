# dsh-gamers520-links

DeepSeek Harness（DSH）插件：给 `520.gamers520.com` 的资源页链接或纯数字编号，返回该页百度、夸克、迅雷网盘卡片的直链和提取码。

**只读**：抓取页面 HTML、读取二维码图片 URL 里的明文直链。不下载文件、不登录、不转存、不把链接发给第三方。

> 浏览器端另有原生扩展 + 用户脚本：[QED666/gamers520-direct-links](https://github.com/QED666/gamers520-direct-links)。

## 功能

- 工具 `gamers520_links({ source })`：`source` 可以是资源页 URL（`https://520.gamers520.com/48787.html`）或页面编号（`48787`）。
- 返回 JSON：`ok`、`source`、`id`、`title`、`count`、`links[]`；每条含 `provider`（百度网盘 / 夸克网盘 / 迅雷网盘等）、完整 `url`（含 `?pwd=`）和 `pwd`。
- 站点模板变更、非资源页或没有可识别直链时返回 `ok: false` 和错误码，不猜链接。

## 安装

要求 DSH `^0.3.0-rc.4`（在 0.3.0-rc.4 实测）。克隆本仓库后，让 DSH 从本地目录安装插件包：

```bash
git clone https://github.com/QED666/dsh-gamers520-links.git
```

在 DSH 中调用 `plugin_manager`：

```json
{"action":"install_bundle","target":"<克隆下来的 dsh-gamers520-links 目录的绝对路径>"}
```

安装返回 `application: "applied"` 后，新会话的工具列表里会出现 `gamers520_links`。也可以直接对 Agent 说「把 48787 的直链给我」。

## 返回示例

```json
{
  "ok": true,
  "source": "https://520.gamers520.com/48787.html",
  "id": "48787",
  "title": "A312060",
  "count": 3,
  "links": [
    {"provider": "百度网盘", "url": "https://pan.baidu.com/s/1vNIZxej6QahoCEKGMm7TuQ?pwd=nsvi", "pwd": "nsvi"},
    {"provider": "夸克网盘", "url": "https://pan.quark.cn/s/1cb1b9f8321c?pwd=q4nl", "pwd": "q4nl"},
    {"provider": "迅雷网盘", "url": "https://pan.xunlei.com/s/VP9B6n1rKpcNWKIp0KBHj0F3A1?pwd=dfrj", "pwd": "dfrj"}
  ]
}
```

## 原理

资源页的二维码图片不是不透明位图，而是 `api.qrserver.com` 的二维码接口，`data=` 参数里就是网盘分享链接（HTML 中 `&` 常编码成 `&#038;`）。插件用 `fetch` 抓取资源页 HTML，解码图片 `src` 中的 HTML 实体，解析 QR 图片 URL 的 `data` 参数，再按域名识别网盘服务商。**不做图像识别。**

只接受 `520.gamers520.com` 的 `/\d+\.html` 资源页；其他 host、路径和协议会被拒绝。

## 错误码

| code | 含义 |
| --- | --- |
| `BAD_SOURCE` / `BAD_HOST` / `BAD_PATH` | 输入不是该站资源页链接或数字编号 |
| `FETCH_FAILED` | 抓取页面失败或超时（默认 20 秒） |
| `HTTP_ERROR` / `READ_FAILED` | 上游返回非 2xx，或读取响应失败 |
| `NO_LINKS` | 页面里没有从 QR 图片 `data` 参数解析出的 http(s) 直链，通常是模板改了 |

## 目录

| 路径 | 作用 |
| --- | --- |
| `index.js` | DSH 插件入口，注册 `gamers520_links` 工具 |
| `lib/extract.js` | 输入规范化、HTML 实体解码、链接提取、网络抓取 |
| `cordis.patch.yml` | DSH 插件装配 patch |
| `locale/`、`icon.svg`、`docs/` | 插件面板元数据与说明 |
| `test/extract.test.mjs` | Node 内置测试（无第三方依赖） |

## 开发与验证

```bash
node --test test/extract.test.mjs   # 6 项：解码、输入校验、服务商识别、QR 解析、NO_LINKS
```

另已在真实页面 48787、48783 实测返回三条链接；DSH 0.3.0-rc.4 安装后调用 `gamers520_links({source:"48783"})` 返回 `ok: true` 和三条正确链接。

## 边界

- 依赖站点当前把链接放在 QR 图片 `data` 参数里的写法；改成服务端生成的不透明二维码后需要更新解析。
- 只提取链接，不保证网盘链接仍有效、提取码正确或文件完整；这些以网盘页面为准。
- 链接里可能带提取码，公开分享本工具输出前请自行判断是否合适。
