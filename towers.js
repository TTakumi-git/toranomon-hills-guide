export const towerNames={
  "station": "ステーションタワー",
  "mori": "森タワー",
  "business": "ビジネスタワー",
  "residence": "レジデンシャルタワー",
  "glass": "グラスロック"
}

const outline = {
  station:'M4 34V4l4-1 6 .3L18 2l3 3v29M8 3l.8 23M14 3.3l-.7 23M18 2v32M3 34v-8h11v8M3 28h11M4 8l4-1 6 .3 4-1 3 3',
  mori:'M4 34V1Q13 9 16 9L21 7v27M4 1l17 6M8 6v22M12 8v21M16 9v19M3 28q2 5 19-1',
  business:'M4 29V10l5-4L21 9v20l2 5M4 29l-2 5M9 6v27'+[10,14,18,22,26,30].map(y=>'M4 '+(y+1)+'L9 '+y+'l12 1').join(''),
  residence:'M6 30V5l7-3 6 4v24l2 4M6 30l-2 4M13 2v32'+[6,9,12,15,18,21,24,27,30].map(y=>'M6 '+(y+1)+'L13 '+y+'l6 1').join(''),
  glass:'M2 34l3-18 15 9 3 9M5 16l6 18M4 23l3-2 14 7M3 28l6-2 6 2v6M15 30h9'
}
export function towerIcon(id) {
  return '<svg class="miniTower" viewBox="0 0 25 36" aria-hidden="true"><path d="'+outline[id]+'M1 34h23"/></svg>'
}

