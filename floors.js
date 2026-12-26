// The floor selector contains public destinations, not every storey of the towers.
// The official site remains the source for current rooms, tenants and routes.
const official = 'https://www.toranomonhills.com/floor_map/'
const nodeAccess = 'https://www.tokyonode.jp/access_info/'
const andazAccess = 'https://www.hyatt.com/andaz/ja-JP/tyoaz-andaz-tokyo-toranomon-hills/faqs'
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

function floor(id, name, description, model, height, marks, access) {
  return {id,name,description,model,height,marks,access}
}
const scene = (anchor, title, destination) => ({anchor,title,scene:destination})
const spot = (anchor, title, destination) => ({anchor,title,spot:destination})
const link = (anchor, title, tower, level) => ({anchor,title,tower,level})
const map = (anchor, title) => ({anchor,title,map:true})

// Facade guides in the source image, in percent. Each triple is the left
// edge, the corner and the right edge. The small offsets follow perspective.
export const towers = [
  {
    id:'station', name:'ステーションタワー', en:'Station Tower', main:'45F', stats:['49F','266m'],
    facade:[[13,12.4,17,32.3],[53,12.9,18.8,30.1],[86,11.4,17.2,31.4],[94,11.4,17.1,31.4]],
    tilt:[2.8,4.8,-1.1,-1.8],
    floors:[
      floor('45F','TOKYO NODE','展覧会やイベントの会場へ。地下2階の駅前広場から8階に上がり、専用エレベーターに乗り換えます。','gallery',21.6,
        [scene('node','TOKYO NODE','node'),spot('event','催しの案内','event')], nodeAccess),
      floor('8F','東京ノード入口','高層階への乗り換えフロア。カフェ＆バーもあります。入場条件は催しごとに異なります。','entry',70.7,
        [link('entry','45Fの会場へ','station','45F'),spot('front','アクセス','node')], nodeAccess),
      floor('7F','オフィス受付・カフェ','オフィス受付のほか、カフェや美容・サービスの店舗があります。ATMのある階です。','reception',73.2,
        [map('entry','オフィス受付'),map('rear','カフェ')]),
      floor('5F','フィットネス・スパ','フィットネス、スパ、クリニックが集まります。利用方法や受付時間は各施設でご確認ください。','services',77.1,
        [map('front','フィットネス・スパ'),map('rear','クリニック')]),
      floor('4F','カフェ・レストラン','お昼の待ち合わせにも、夜の食事にも。店舗の場所と営業時間は公式フロアマップから確認できます。','dining',79.3,
        [spot('front','カフェ・喫茶','cafe'),map('rear','レストラン')]),
      floor('3F','ファッション・雑貨','ファッションや暮らしの道具を探せます。お子さま連れに便利なベビールームもこの階にあります。','retail',81.5,
        [spot('front','ショッピング','shopping'),spot('rear','ベビールーム','baby'),map('gallery','ギャラリー')]),
      floor('2F','T-デッキ・ショップ','ショップの間を抜けて屋外のT-デッキへ。グラスロックを通って森タワーまで歩けます。','deck',84.2,
        [spot('station','ショッピング','shopping'),scene('deck','T-デッキ','deck'),link('books','グラスロックへ','glass','2F')]),
      floor('1F','ホテル・レストラン','ホテル虎ノ門ヒルズの入口とタクシーのりばがあります。サービスやレストランの店舗もこの階です。','hotel',88.3,
        [spot('entry','ホテル虎ノ門ヒルズ','hotel'),spot('front','タクシー','taxi')]),
      floor('B1F','フード・ショップ','フードや日用品の買い物に。手荷物を預けられるコインロッカーがあります。','foodhall',90.4,
        [map('front','ショップ'),spot('rear','ロッカー','locker')]),
      floor('B2F','T-MARKET','日比谷線の改札を出ると、吹き抜けの駅前広場。すぐ隣のT-MARKETで食事や買い物を楽しめます。','market',92.6,
        [scene('market','T-MARKET','market'),spot('atrium','駅前広場','atrium'),spot('metro','虎ノ門ヒルズ駅','metro')])
    ]
  },
  {
    id:'mori', name:'森タワー', en:'Mori Tower', main:'2F', stats:['52F','247m'],
    facade:[[21,13.3,15.2,30.6],[91,11.3,14.1,32.8]], tilt:[2.1,4.1,1,-1.7],
    floors:[
      floor('51F','アンダーズ 東京','ホテルのロビーとレセプションは51階。森タワー1階のホテル入口からお越しください。','lounge',24.5,
        [scene('andaz','アンダーズ 東京','lounge'),link('bar','1Fの入口へ','mori','1F')], andazAccess),
      floor('5F','フォーラム','虎ノ門ヒルズフォーラムのメインホールがあります。催しによって受付の場所が異なります。','forum',78.3,
        [spot('forum','メインホール','forum')]),
      floor('4F','ホールB・飲食店','フォーラムのホールBと、ショップや飲食店が並ぶ階。ベビールームも利用できます。','hall',80.9,
        [spot('rear','ホールB','forum'),map('front','カフェ・レストラン')]),
      floor('3F','レストラン・ロビー','食事や買い物に便利なフロア。オフィスロビーとベビールームがあります。','lobby',83.6,
        [map('front','レストラン'),spot('rear','ベビールーム','baby')]),
      floor('2F','オーバル広場','楕円形の芝生とパブリックアートを楽しめる広場。T-デッキでグラスロックやステーションタワーへ。','oval',86.1,
        [scene('oval','オーバル広場','oval'),spot('lobby','森タワー','mori'),scene('deck','T-デッキ','deck')]),
      floor('1F','ホテル入口・飲食店','アンダーズ 東京の入口とタクシーのりばはこちら。ショップやカフェ、レストランもあります。','andaz',89.6,
        [link('entry','ホテルロビーへ','mori','51F'),spot('front','タクシー','taxi')])
    ]
  },
  {
    id:'business', name:'ビジネスタワー', en:'Business Tower', main:'3F', stats:['36F','185m'],
    facade:[[17,11.5,22.2,32.1],[92,11.8,22.2,32.6]], tilt:[3.2,2.9,-1.4,-.8],
    floors:[
      floor('4F','飲食店・ARCH','ショップ、カフェ、レストランのほか、アーチ インキュベーションセンターがあります。','arch',79.6,
        [map('front','ARCH CAFE & BAR'),map('rear','ARCH')]),
      floor('3F','虎ノ門横丁','小さな店が路地のように連なる虎ノ門横丁。フロア内にはロッカーやベビールームもあります。','alley',82.8,
        [scene('alley','虎ノ門横丁','alley'),map('dining','レストラン'),spot('locker','ロッカー','locker')]),
      floor('2F','ショップ・デッキ','歩行者デッキからつながる買い物と食事のフロア。ATMも利用できます。','shops',85.4,
        [map('front','ショップ'),map('rear','カフェ・レストラン'),map('deck','歩行者デッキ')]),
      floor('1F','バスターミナル','バスやタクシーで到着するならこの階へ。出発前に乗り場と時刻をご確認ください。','transit',89,
        [spot('bus','バスターミナル','bus'),spot('taxi','タクシー','taxi')]),
      floor('B1F','フード・買い物','食事と買い物のフロアです。荷物の一時預かりにはコインロッカーをご利用ください。','grocer',91.4,
        [map('front','フード・ショップ'),spot('rear','ロッカー','locker')])
    ]
  },
  {
    id:'residence', name:'レジデンシャルタワー', en:'Residential Tower', main:'1F', stats:['54F','220m'],
    facade:[[13,13.9,18.3,28.1],[93,13,17.8,28.9]], tilt:[3.4,4.5,-1.5,-1.3],
    floors:[
      floor('2F','歩行者デッキ','歩行者デッキに面して洋菓子店があります。スパの利用条件は事前にご確認ください。住居部分は居住者専用です。','promenade',84.4,
        [map('deck','歩行者デッキ'),map('garden','洋菓子店'),map('spa','スパ')]),
      floor('1F','ショップ・飲食店','緑に囲まれた低層部には飲食店があります。住宅の入口と店舗の入口は異なります。','garden',89.7,
        [scene('garden','緑とレストラン','garden'),link('deck','2Fのデッキへ','residence','2F')])
    ]
  },
  {
    id:'glass', name:'グラスロック', en:'Glass Rock', main:'2F', stats:['4F','B2F'],
    facade:[[22,5.2,12.7,29],[50,4.2,11.1,45.2],[86,1.8,9.4,46.7]], tilt:[7.9,21,1,-2.3],
    floors:[
      floor('4F','パートナーズラウンジ','グラスロックのパートナーズラウンジです。利用条件を事前にご確認ください。','partners',26.1,
        [map('lounge','パートナーズラウンジ'),link('level','3Fの書店へ','glass','3F')]),
      floor('3F','書籍・ショップ','2階から続く書店、magmabooksへ。T-デッキに戻るにはひとつ下の階へ進みます。','bookshop',41.3,
        [scene('books','magmabooks','books'),link('level','2Fへ','glass','2F')]),
      floor('2F','書店・T-デッキ','ステーションタワーと森タワーを結ぶT-デッキの途中。書店は2階と3階に広がります。','rock',58.7,
        [scene('books','magmabooks','books'),scene('deck','T-デッキ','deck'),link('station','駅側のタワーへ','station','2F')]),
      floor('1F','ショップ・カフェ','街路から立ち寄れるお店とカフェ。デッキに出るには2階へ上がります。','coffee',76.4,
        [map('front','カフェ'),link('rear','2Fの書店へ','glass','2F')]),
      floor('B1F','ラウンジ・ギャラリー','メンバーズラウンジとギャラリーがある階です。各施設の利用条件をご確認ください。','members',83.3,
        [map('lounge','メンバーズラウンジ'),map('gallery','ギャラリー')]),
      floor('B2F','ショップ・カフェ','地下通路につながるショップとカフェのフロアです。日比谷線の虎ノ門ヒルズ駅へは地下通路から。','concourse',86,
        [map('front','ショップ・カフェ'),spot('rear','虎ノ門ヒルズ駅','metro')])
    ]
  }
]
for (const tower of towers) {
  for (const f of tower.floors) f.url = f.access || officialMap(tower.id,f.id)
}

export const visits = {
  node:   ['station','45F','TOKYO NODE','node','高層階で出会う、アートとテクノロジー。展示の内容や入場方法は催しによって変わります。'],
  market: ['station','B2F','T-MARKET','market','駅前でひと息。食事やお酒、買い物を、ひとつのフロアで楽しめます。'],
  deck:   ['station','2F','T-デッキ','deck','ステーションタワーからグラスロックを抜け、森タワーの芝生へと続く歩行者デッキです。'],
  books:  ['glass','2F','magmabooks','books','グラスロックの2階と3階に広がる書店。T-デッキを歩く途中で、気になる一冊を探してみてください。'],
  oval:   ['mori','2F','オーバル広場','oval','森タワーの足もとに広がる芝生。ひと休みしながら、白い彫刻「ルーツ」を探してみてください。'],
  lounge: ['mori','51F','アンダーズ 東京','andaz','高層階から東京を見渡すホテル。ロビーへは森タワー1階のホテル入口から。'],
  garden: ['residence','1F','緑とレストラン','residence','レジデンシャルタワーの足もとで、街の緑に囲まれた食事の時間を。住居部分は居住者専用です。'],
  alley:  ['business','3F','虎ノ門横丁','alley','店から店へ、カウンター越しに料理人の手元を眺めながら、東京の味を巡ってみませんか。']
}

// The two indoor dining rooms have no exterior view. They share a photo
// and use a small change of indoor light in area.css.
export function photoPath(id,time) {
  const folder = time==='night' || id==='alley' || id==='market' ? '' : time+'/'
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
