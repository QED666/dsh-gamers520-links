# Gamers520 网盘直链

给一个 `520.gamers520.com` 的资源页链接（或纯数字页面编号），返回页面里三个网盘卡片对应的直链和提取码。

## 用法

- 对 Agent 说：「把 `https://520.gamers520.com/48787.html` 的直链给我」，或只给编号 `48787`。
- 工具 `gamers520_links` 返回 `title`、`links[]`（provider / url / pwd）。

## 原理与边界

- 站点把网盘链接写成二维码图片的 `data=` 参数，例如 `api.qrserver.com/v1/create-qr-code/?...&data=https%3A%2F%2Fpan.baidu.com%2Fs%2F...%3Fpwd%3D...`。本插件用 HTTPS 抓取页面 HTML，读取这个参数，**不做图像识别**。
- 只接受 `520.gamers520.com` 的 `/\d+\.html` 资源页；只读，不下载文件、不登录、不转存，也不把链接发给第三方。
- 页面模板改了（不再把链接放进二维码图片的 `data` 参数）时，会返回 `NO_LINKS`，不会猜测。
