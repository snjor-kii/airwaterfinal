// Offline preview copy of content.json. The website reads content.json directly.
window.airstarPreviewContent = {
  "_说明": "页面上的所有文案都在这里。只改引号里的文字，不要删引号和逗号。花括号里的 {name} {left} {rank} {n} {total} 是占位符，会自动换成对应的数字或站名，可以挪位置，不要改拼写。改完保存，刷新页面就生效。",

  "page": {
    "title": "空气罐头 · 线下应援集星",
    "description": "沿着三个线下应援点，点亮三颗星。"
  },

  "links": {
    "messages": "https://aircans.top/#messages"
  },

  "sky": {
    "headerLead": "太热爱杭州站",
    "headerTrail": "艾热 AIR 个人应援集星",
    "count": "已点亮 {n} / {total}",
    "lit": "已点亮",
    "pending": "待点亮",
    "hint": "扫描应援点的二维码，点亮星星",
    "retryArt": "原画加载失败，点此重试",
    "loadingArt": "正在加载原画，集星进度已保留",
    "viewResult": "查看海报"
  },

  "spots": [
    { "id": "1", "name": "风起处", "lyric": "就像一阵风出现", "place": "花墙", "key": "3046db", "sky": [13, 32], "skyWide": [5, 36] },
    { "id": "2", "name": "晴空下", "lyric": "乌云都消失不见", "place": "互动板", "key": "33996d", "sky": [81, 14], "skyWide": [89, 15] },
    { "id": "3", "name": "星河里", "lyric": "银河里闪耀的星", "place": "痛店合照框", "key": "d27a88", "sky": [85, 61], "skyWide": [98, 62] }
  ],

  "guide": {
    "title": "集星指南",
    "how": "请用同一部手机和同一浏览器扫描二维码。\n三站顺序不限，每站点亮一颗星。",
    "note": "集齐三颗星，即可生成专属纪念海报。",
    "gift": "凭海报到艾热个人应援痛店领礼物",
    "close": "回到星图"
  },

  "litModal": {
    "eyebrow": "第 {count} 颗星 · 已点亮",
    "complete": "集齐三颗星",
    "next": "去下一站",
    "finish": "生成纪念海报"
  },

  "idModal": {
    "title": "海报署名",
    "note": "你的 ID 会印在海报左下角",
    "placeholder": "输入你的 ID",
    "empty": "还没有填写 ID，也可以选择匿名",
    "submit": "生成纪念海报",
    "anonymous": "不署名，直接生成"
  },

  "toast": {
    "already": "{name}已经亮过啦",
    "unknownSpot": "没有找到这个应援点",
    "invalidLink": "此链接无效，请重新扫描现场二维码",
    "saveHint": "如果没有自动下载，长按图片保存",
    "reset": "已重置，可以重新体验"
  },

  "done": {
    "label": "集星纪念海报",
    "edit": "改署名",
    "rank": "你是第 {rank} 位点亮星光的人",
    "noSerial": "NO. —",
    "noRank": "集星名次暂未取得",
    "loading": "正在生成纪念海报…",
    "failed": "结果图生成失败，刷新试试",
    "hint": "长按保存或分享",
    "goMessage": "写下寄语",
    "save": "保存海报",
    "close": "回到星图"
  },

  "result": {
    "idPrefix": "@",
    "fileName": "太热爱杭州站-集星纪念海报.jpg"
  },

  "demo": {
    "label": "演示 · 模拟到达",
    "posterRank": 11,
    "reset": "重置"
  },

  "a11y": {
    "demo": "演示控制",
    "sound": "风铃声",
    "soundOn": "风铃声已开启",
    "soundOff": "风铃声已关闭",
    "resultImg": "太热爱杭州站集星纪念海报"
  }
};
