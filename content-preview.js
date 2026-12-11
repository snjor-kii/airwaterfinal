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
    "title": "太热爱杭州站",
    "headerLead": "太热爱杭州站",
    "headerTrail": "艾热AIR个人应援集星",
    "count": "已点亮 {n} / {total}",
    "lit": "已点亮",
    "pending": "待点亮",
    "viewResult": "查看海报"
  },

  "spots": [
    { "id": "1", "name": "风起处", "lyric": "就像一阵风出现", "place": "应援点位 A · 地点待定", "key": "3046db", "sky": [12, 27], "skyWide": [29, 28] },
    { "id": "2", "name": "晴空下", "lyric": "乌云都消失不见", "place": "应援点位 B · 地点待定", "key": "33996d", "sky": [87, 11], "skyWide": [72, 14] },
    { "id": "3", "name": "星河里", "lyric": "银河里闪耀的星", "place": "应援点位 C · 地点待定", "key": "d27a88", "sky": [90, 58], "skyWide": [77, 58] }
  ],

  "litModal": {
    "eyebrow": "第 {count} 颗星 · 已点亮",
    "next": "去下一站",
    "left": "还差 {left} 站：{names}",
    "finish": "查看打卡结果",
    "finishNote": "三颗星都亮了"
  },

  "idModal": {
    "eyebrow": "最后一步",
    "title": "留下你的 ID",
    "note": "会以 @ID 的样子印在结果图上",
    "placeholder": "输入你的 ID",
    "empty": "还没有填写 ID，也可以选择匿名",
    "submit": "生成结果图",
    "anonymous": "匿名生成"
  },

  "toast": {
    "already": "{name}已经亮过啦",
    "unknownSpot": "没有找到这个应援点",
    "invalidLink": "这个链接无效，请在应援点现场碰标签或扫码",
    "saveHint": "如果没有自动下载，长按图片保存",
    "reset": "已重置，可以重新体验"
  },

  "done": {
    "label": "保存集星海报",
    "rank": "你是第 {rank} 位点亮星光的人",
    "noSerial": "NO. —",
    "noRank": "集星名次暂未取得",
    "loading": "正在生成结果图…",
    "failed": "结果图生成失败，刷新试试",
    "hint": "也可以长按图片保存或分享",
    "wechatHint": "长按上方海报保存或分享",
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
    "resultImg": "太热爱杭州站集星纪念海报"
  }
};
