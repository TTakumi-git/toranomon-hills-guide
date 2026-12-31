import {towerNames} from './towers.js'

// The floor selector contains public destinations, not every storey of the towers.
// The official site remains the source for current rooms, tenants and routes.
const official = 'https://www.toranomonhills.com/floor_map/'
const nodeAccess = 'https://www.tokyonode.jp/access_info/'
const andazPlan = 'https://www.hyatt.com/content/dam/hotel/propertysites/assets/andaz/tyoaz/documents/en_US/home/TYOAZFloorPlan.pdf#page=5'
const prefixes = {mori:'mt_map_', business:'bt_map_', residence:'rt_map_'}

function officialMap(tower, level) {
  const key = level.toLowerCase()
  const n = key.replace('f','')
  if (tower === 'station' || tower === 'glass') {
    return official + 'floor_map_sta_' + (key.startsWith('b') ? n : 'f'+n) +
      '.html' + (tower === 'glass' ? '?zone=gr' : '')
  }
  return official + prefixes[tower] + (key.startsWith('b') ? n : key) + '.html'
}

function floor(id, name, description, model, facade, marks, access) {
  return {id,name,description,model,facade,marks,access}
}
const scene = (anchor, title, destination, photo=destination) => ({anchor,title,scene:destination,photo})
const spot = (anchor, title, destination) => ({anchor,title,spot:destination})
const link = (anchor, title, tower, level) => ({anchor,title,tower,level})
const map = (anchor, title) => ({anchor,title,map:true})

// Coordinates use the 1672 x 941 exterior photos for all three times of day.
// Bounds cover the building for picking. Each floor follows the visible edges
// from left to right. Underground levels are projected below the entrance.
export const towers = [
  {
    id:'station', name:towerNames.station, en:'Station Tower', main:'45F', stats:['49F','266m'],
    bounds:[199,67,522,930],
    floors:[
      floor('45F','TOKYO NODE','8階から専用エレベーターでアライバルホールへ。ギャラリーは中央の通路を挟んでA・B・Cに分かれます。','gallery',[[231,194],[290,185],[386,187],[460,175],[521,226]],
        [scene('node','TOKYO NODE','node'),spot('event','催しの案内','event')], nodeAccess),
      floor('8F','東京ノード入口','7階のスカイロビーからエスカレーターで8階へ。カフェの向かいに高層階行きエレベーターがあります。','entry',[[231,731],[297,735],[386,731],[460,730],[521,711]],
        [link('entry','45Fの会場へ','station','45F'),spot('front','アクセス','node')], nodeAccess),
      floor('7F','オフィス受付・カフェ','オフィス受付のほか、カフェや美容・サービスの店舗があります。ATMのある階です。','reception',[[199,761],[296,762],[383,761],[460,750],[521,730]],
        [map('entry','オフィス受付'),map('rear','カフェ')]),
      floor('5F','フィットネス・スパ','フィットネス、スパ、クリニックが集まります。利用方法や受付時間は各施設でご確認ください。','services',[[199,783],[296,784],[383,783],[460,782],[521,760]],
        [map('front','フィットネス・スパ'),map('rear','クリニック')]),
      floor('4F','カフェ・レストラン','吹き抜けを囲む飲食フロア。中央のエスカレーターの両側に通路があります。平面図の番号で店舗を探せます。','dining',[[211,803],[296,805],[383,803],[460,801],[521,778]],
        [spot('front','カフェ・喫茶','cafe'),map('rear','レストラン')]),
      floor('3F','ファッション・雑貨','ファッションや暮らしの道具を探せます。お子さま連れに便利なベビールームもこの階にあります。','retail',[[211,822],[294,830],[383,827],[460,822],[521,797]],
        [spot('front','ショッピング','shopping'),spot('rear','ベビールーム','baby'),map('gallery','ギャラリー')]),
      floor('2F','T-デッキ・ショップ','ショップの間を抜けて屋外のT-デッキへ。グラスロックを通って森タワーまで歩けます。','deck',[[213,851],[292,865],[383,865],[460,859],[520,828]],
        [spot('station','ショッピング','shopping'),scene('deck','T-デッキ','deck'),link('books','グラスロックへ','glass','2F'),map('terrace','江戸見坂テラス')]),
      floor('1F','ホテル・レストラン','ホテル虎ノ門ヒルズの入口とタクシーのりばがあります。サービスやレストランの店舗もこの階です。','hotel',[[215,870],[292,884],[383,884],[460,879],[510,853]],
        [spot('entry','ホテル虎ノ門ヒルズ','hotel'),spot('front','タクシー','taxi')]),
      floor('B1F','フード・ショップ','フードや日用品の買い物に。手荷物を預けられるコインロッカーがあります。','foodhall',[[219,889],[292,903],[383,903],[460,898],[510,873]],
        [map('front','ショップ'),spot('rear','ロッカー','locker')]),
      floor('B2F','T-MARKET','日比谷線の改札を出ると、吹き抜けの駅前広場。すぐ隣のT-MARKETで食事や買い物を楽しめます。','market',[[219,908],[292,922],[383,922],[460,917],[510,892]],
        [scene('market','T-MARKET','market'),spot('atrium','駅前広場','atrium'),spot('metro','虎ノ門ヒルズ駅','metro'),link('glass','グラスロックへ','glass','B2F')])
    ]
  },
  {
    id:'mori', name:towerNames.mori, en:'Mori Tower', main:'2F', stats:['52F','247m'],
    bounds:[192,102,548,869],
    floors:[
      floor('51F','アンダーズ 東京','1階からシャトルエレベーターで51階へ。中央にラウンジ、窓側にダイニングとスタジオがあります。','lounge',[[224,248],[247,241],[384,236],[414,239],[511,269]],
        [scene('andaz','アンダーズ 東京','lounge'),link('bar','1Fの入口へ','mori','1F')], andazPlan),
      floor('5F','フォーラム','中央のエレベーターを挟んでメインホールとホールAがあります。催しごとに受付の場所をご確認ください。','forum',[[224,735],[282,741],[393,743],[425,743],[511,720]],
        [spot('forum','メインホール','forum'),map('hallA','ホールA')]),
      floor('4F','ホールB・飲食店','フォーラムのホールBと、ショップや飲食店が並ぶ階。ベビールームも利用できます。','hall',[[224,755],[289,761],[388,763],[428,769],[511,742]],
        [spot('rear','ホールB','forum'),map('front','カフェ・レストラン')]),
      floor('3F','レストラン・ロビー','食事や買い物に便利なフロア。オフィスロビーとベビールームがあります。','lobby',[[195,792],[291,798],[348,801],[421,791],[546,748]],
        [map('front','レストラン'),spot('rear','ベビールーム','baby')]),
      floor('2F','オーバル広場','楕円形の芝生とパブリックアートを楽しめる広場。グラスロック方面とビジネスタワー方面にデッキが延びています。','oval',[[194,820],[288,830],[355,832],[423,827],[546,796]],
        [scene('oval','オーバル広場','oval'),spot('lobby','森タワー','mori'),scene('deck','T-デッキ','deck','deck-station')]),
      floor('1F','ホテル入口・飲食店','アンダーズ 東京の入口とタクシーのりばはこちら。ショップやカフェ、レストランもあります。','andaz',[[194,840],[288,850],[356,851],[423,846],[546,823]],
        [link('entry','ホテルロビーへ','mori','51F'),spot('front','タクシー','taxi')])
    ]
  },
  {
    id:'business', name:towerNames.business, en:'Business Tower', main:'3F', stats:['36F','185m'],
    bounds:[134,120,653,916],
    floors:[
      floor('4F','飲食店・ARCH','ショップ、カフェ、レストランのほか、アーチ インキュベーションセンターがあります。','arch',[[162,742],[296,759],[605,746]],
        [map('front','ARCH CAFE & BAR'),map('rear','ARCH')]),
      floor('3F','虎ノ門横丁','北通り・仲通り・東通りに小さな店が並びます。平面図の茶色の番号は、横丁内の店舗番号です。','alley',[[149,761],[298,784],[628,765]],
        [scene('alley','虎ノ門横丁','alley'),map('dining','レストラン'),spot('locker','ロッカー','locker')]),
      floor('2F','ショップ・デッキ','歩行者デッキからつながる買い物と食事のフロア。ATMも利用できます。','shops',[[137,784],[301,814],[649,792]],
        [map('front','ショップ'),map('rear','カフェ・レストラン'),map('deck','歩行者デッキ')]),
      floor('1F','バスターミナル','バスやタクシーで到着するならこの階へ。出発前に乗り場と時刻をご確認ください。','transit',[[168,829],[304,865],[636,839]],
        [spot('bus','バスターミナル','bus'),spot('taxi','タクシー','taxi')]),
      floor('B1F','フード・買い物','食事と買い物のフロアです。荷物の一時預かりにはコインロッカーをご利用ください。','grocer',[[168,862],[304,896],[636,870]],
        [map('front','フード・ショップ'),spot('rear','ロッカー','locker')])
    ]
  },
  {
    id:'residence', name:towerNames.residence, en:'Residential Tower', main:'1F', stats:['54F','220m'],
    bounds:[203,100,503,894],
    floors:[
      floor('2F','歩行者デッキ','歩行者デッキに面して洋菓子店があります。スパの利用条件は事前にご確認ください。住居部分は居住者専用です。','promenade',[[208,815],[378,829],[499,812]],
        [map('deck','歩行者デッキ'),map('garden','洋菓子店'),map('spa','スパ')]),
      floor('1F','ショップ・飲食店','緑に囲まれた低層部には飲食店があります。住宅の入口と店舗の入口は異なります。','garden',[[223,850],[380,869],[483,852]],
        [scene('garden','緑とレストラン','garden'),link('deck','2Fのデッキへ','residence','2F')])
    ]
  },
  {
    id:'glass', name:towerNames.glass, en:'Glass Rock', main:'2F', stats:['4F','B2F'],
    bounds:[115,148,844,878],
    floors:[
      floor('4F','パートナーズラウンジ','グラスロックのパートナーズラウンジです。利用条件を事前にご確認ください。','partners',[[178,398],[268,316],[544,420],[790,518]],
        [map('lounge','パートナーズラウンジ'),link('level','3Fの書店へ','glass','3F')]),
      floor('3F','書籍・ショップ','2階から続く書店、magmabooksへ。T-デッキに戻るにはひとつ下の階へ進みます。','bookshop',[[152,522],[311,439],[577,521],[810,599]],
        [scene('books','magmabooks','books','books-3f'),link('level','2Fへ','glass','2F')]),
      floor('2F','書店・T-デッキ','ステーションタワーと森タワーを結ぶT-デッキの途中。書店は2階と3階に広がります。','rock',[[130,668],[381,651],[601,679],[825,669]],
        [scene('books','magmabooks','books'),scene('deck','T-デッキ','deck','deck-station'),link('station','駅側のタワーへ','station','2F')]),
      floor('1F','ショップ・カフェ','街路から立ち寄れるお店とカフェ。デッキに出るには2階へ上がります。','coffee',[[119,763],[412,749],[618,758],[842,763]],
        [map('front','カフェ'),link('rear','2Fの書店へ','glass','2F')]),
      floor('B1F','ラウンジ・ギャラリー','メンバーズラウンジとギャラリーがある階です。各施設の利用条件をご確認ください。','members',[[115,820],[436,825],[632,819],[844,811]],
        [map('lounge','メンバーズラウンジ'),map('gallery','ギャラリー')]),
      floor('B2F','ショップ・カフェ','地下通路につながるショップとカフェのフロアです。日比谷線の虎ノ門ヒルズ駅へは地下通路から。','concourse',[[115,849],[436,854],[632,848],[844,840]],
        [map('front','ショップ・カフェ'),spot('rear','虎ノ門ヒルズ駅','metro')])
    ]
  }
]
for (const tower of towers) {
  for (const f of tower.floors) f.url = f.access || officialMap(tower.id,f.id)
}

export const visits = {
  node:   ['station','45F','TOKYO NODE','node'],
  market: ['station','B2F','T-MARKET','market'],
  deck:   ['station','2F','T-デッキ','deck'],
  books:  ['glass','2F','magmabooks','books'],
  oval:   ['mori','2F','オーバル広場','oval'],
  lounge: ['mori','51F','アンダーズ 東京','andaz'],
  garden: ['residence','1F','緑とレストラン','residence'],
  alley:  ['business','3F','虎ノ門横丁','alley']
}

// One stop can have different views depending on the floor or direction.
// Apply the focal point to each image so it stays put during crossfades.
const stationArticle = 'https://mag.tecture.jp/culture/20231008-99934/'
const glassArticle = 'https://visit-minato-city.tokyo/ja-jp/articles/600'
export const scenePhotos = {
  node: {
    focus:'46% 51%', credit:'TECTURE MAG', source:stationArticle,
    text:'8階からエレベーターで45階へ。窓沿いの赤いエスカレーターがアライバルホールの目印です。'
  },
  market: {
    focus:'57% 57%', credit:'TECTURE MAG', source:stationArticle,
    text:'駅前広場に面した地下2階のフードマーケット。木を囲む丸いベンチは、共用の飲食スペースにあります。'
  },
  deck: {
    focus:'51% 66%', credit:'VISIT MINATO CITY', source:glassArticle,
    text:'正面に見えるのはグラスロック。建物の2階をくぐると、森タワーのオーバル広場へ続きます。'
  },
  'deck-station': {
    focus:'60% 59%', credit:'TECTURE MAG', source:stationArticle,
    text:'グラスロック側から眺めるステーションタワー。桜田通りの上を渡ると、正面が2階の入口です。'
  },
  books: {
    focus:'55% 53%', credit:'eHills', source:'https://www.ehills.co.jp/rp/dfw/EHILLS/shop/250821_magmabooks/index.php',
    text:'緑の柱を囲む丸い本棚が並ぶ、2階の「知の森」。棚の間を歩きながら、気になる一冊を探してみてください。'
  },
  'books-3f': {
    focus:'56% 28%', credit:'VISIT MINATO CITY', source:glassArticle,
    text:'3階の入口からは、天井まで続く緑の本棚が見えます。緩やかなカーブに沿って店の奥へ。'
  },
  oval: {
    focus:'58% 51%', credit:'森ビル', source:'https://www.mori.co.jp/projects/toranomonhills/mori-tower/',
    text:'森タワーの大屋根を背に、芝生に座る白い彫刻「ルーツ」。近づくと、8つの言語の文字が見えてきます。'
  },
  lounge: {
    focus:'64% 58%', credit:'Prince of Travel', source:'https://princeoftravel.com/reviews/andaz-tokyo-toranomon-hills/',
    text:'森タワー1階のホテル入口から51階へ。木の長机に四角い卓上灯が並ぶ、宿泊客を迎えるラウンジです。'
  },
  garden: {
    focus:'68% 62%', credit:'HILLS LIFE', source:'https://hillslife.jp/lifestyle/2022/10/14/new-phase-for-star-chef/',
    text:'1階の「日本料理 かんだ」の個室からは、窓越しに小さな石庭を望めます。食事は予約制です。'
  },
  alley: {
    focus:'57% 19%', credit:'虎ノ門ヒルズ', source:'https://www.toranomonhills.com/toranomonyokocho/',
    text:'「虎ノ門横丁」と書かれた大きな白い提灯が入口の目印。通りの両側に、カウンターのある店が軒を連ねます。'
  }
}

export function photoPath(id,time) {
  const folder = time==='night' ? '' : time+'/'
  return 'images/'+folder+id+'.jpg'
}

export function building(id) {
  return towers.find(t => t.id === id)
}

export function levelOf(tower,id) {
  return tower.floors.find(f => f.id === id) || tower.floors.find(f => f.id === tower.main)
}

export function describeFloor(tower,floor) {
  const level=floor.id.replace(/^B/,'地下').replace(/F$/,'階')
  return tower.name+'、'+level+'、'+floor.name+'。'+floor.description
}

export function floorForSpot(p) {
  const tower = p.id === 'deck' ? towers[0] : towers[p.tower - 1]
  if (!tower) return
  const id = tower.floors.find(f => f.url === p.map)?.id || p.floor.match(/^B?\d+F/)?.[0]
  return [tower.id,levelOf(tower,id).id]
}
