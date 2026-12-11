# 太热爱杭州站 · 艾热 AIR 线下应援集星

到达 3 个线下应援点，用手机碰 NFC 标签或扫二维码，点亮一颗星；三颗都亮后生成打卡结果图，并引导去 [aircans.top 歌迷寄语](https://aircans.top/#messages) 留言。

纯静态页面，部署在 GitHub Pages，进度保存在浏览器本地（localStorage）。

## 点位网址（写入 NFC 标签 / 生成二维码）

| 点位 | 网址 |
|---|---|
| 第一站 · 风起处 | `https://snjor-kii.github.io/airwaterfinal/?spot=1&k=3046db` |
| 第二站 · 晴空下 | `https://snjor-kii.github.io/airwaterfinal/?spot=2&k=33996d` |
| 第三站 · 星河里 | `https://snjor-kii.github.io/airwaterfinal/?spot=3&k=d27a88` |

演示模式：`https://snjor-kii.github.io/airwaterfinal/?demo=1`，底部会出现模拟到达的按钮。用正式点位链接制作标签和二维码；同一浏览器打开三站链接才能累计进度。

部署到 GitHub Pages 时，在仓库的 Settings → Pages 选择 Deploy from a branch，发布 main 分支的 /(root)。

## 修改文案

页面、提示、完成页和结果图上的所有文字都在 `content.json` 里，改完提交，刷新页面就生效，不用动代码。

- 只改引号里的文字，不要删引号、逗号和括号；改完可以用任意 JSON 校验工具检查一下格式。
- `{name}` `{left}` `{rank}` `{n}` `{total}` 是占位符，会自动换成站名或数字，可以挪位置，不要改拼写。
- `sky.headerLead` 和 `sky.headerTrail` 用于首页和海报的页眉；`done.rank` 用于海报底部的集星名次。
- `idModal` 是集齐三颗星后填写 ID 的弹窗；填了 ID 会以 `@ID` 印在海报底部的集星信息下方，选匿名则省略。海报不显示每站的打卡时间。

## 修改点位

编辑 `content.json` 里的 `spots`：`name` 是弹窗里的站名；`place` 是点位备注，`lyric` 是点亮这一站时弹窗里的歌词；`key` 是网址里的 `k` 参数，换掉后旧标签和旧二维码就失效。`sky` 和 `skyWide` 分别是星星在竖屏、横屏首页的位置 `[x, y]`（百分比）。

## 文件

- `content.json`：所有文案和点位
- `index.html` / `style.css` / `app.js`：页面
- `assets/illustration-revealed.webp`：星星揭开的 P1 插画，也是海报的底图
- `assets/star-watercolor.webp`：首页的蓝色水彩与纸纹
- `assets/opening-lettering.png`：首页与海报共用的「空气罐头」手写题字，首页为白色，海报为蓝色
- `assets/fonts/airstar-noto-serif-sc*.woff2`：本地思源宋体，覆盖页面文案及常见的中文 ID 字符

## 水面动效与本地预览

这是从原版单独克隆的水面动效版本。点位参数和集齐后揭开的插画沿用原版，集星进度和排名与原版分开。

在本目录运行 `python3 -m http.server 8770 --bind 127.0.0.1`，打开 [水波演示](http://127.0.0.1:8770/?demo=1)。底部三站可以任意顺序点亮；点击「重置」可以重看。演示进度与正式打卡分开保存，演示海报固定显示 NO.011。正式海报使用集齐时取得的真实名次。也可以双击 `index.html` 体验动效；生成和保存结果图请使用上面的网页地址。在微信内打开时，请长按生成的海报保存。

- 开场沿用从原画取出的蓝色，叠上湿画法的晕染和细纸纹。最亮处在三颗星构成的三角形重心，疏密有别的细圆弧绕同一个中心缓慢转动。打卡成功后，水面先起涟漪，约 2 秒后星星和进度一起点亮。前两颗星从各自星位揭开原画的一部分，第三颗让全图浮现，页眉、手写标题和进度同时由浅色过渡为蓝色。显影结束后再显示打卡弹窗。
- `water.js` 管理水波、折射和显影，`water-scene.js` 绘制水面、星轨和水花。无 WebGL 时自动使用二维版；系统开启「减少动态效果」时，直接显示对应的静态进度。
- `content-preview.js` 是直接打开文件时使用的文案副本。改动 `content.json` 后，如需维护离线预览，可运行以下命令同步；正常网页始终读取 `content.json`。

```sh
node -e 'const fs = require("node:fs"); fs.writeFileSync("content-preview.js", "// Offline preview copy of content.json. The website reads content.json directly.\nwindow.airstarPreviewContent = " + fs.readFileSync("content.json", "utf8").trimEnd() + ";\n");'
```
