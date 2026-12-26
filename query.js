const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96)).replace(/[\s\p{P}\p{S}]/gu,'').replaceAll('虎ノ門','トラノモン').replaceAll('トウキョウ','トーキョー').replaceAll('ヨコチョウ','ヨコチョー')
export const lookup=id=>points.find(p=>p.id===id)
export function find(text,kana='',current,here=current){
 const q=norm(text),k=norm(kana)
 // 「ここ」 means the displayed place. 「そこ」 and 「もう一度」 refer to the last answer.
 if(here&&/^(?:今|イマ)?(?:ココ|此処)(?:ハ|ワ)?(?:ドコ|何階|何処|ナンカイ)(?:デスカ|教エテ|教エテクダサイ)?$/.test(q))return here
 // When ASR returns an unconverted place name, use only narrow phonetic matches.
 if(k){
  if(/^(?:テ|テイ|ティ|ディ)ー?ド?ッ?[デドダ]ッ?[キチ](?:ワドコ.*)?$/.test(k))return lookup('deck')
  if(/^[レデ]ジ?ス?デン[シサ]ャ?ルタワ/.test(k))return lookup('residence')
  if(/ドイレ/.test(k))return lookup('toilet')
  if(/[ホポコ]イン[ドロノ]ッカー/.test(k))return lookup('locker')
 }
 if(/^(?:トラノモンヒルズ)(?:トハ|ニツイテ|ッテ|ノ歴史|ヲ教エテ)/.test(q))return lookup('about')
 if(/(高サ|背ノ高|最モ高|一番高|何メートル|何階建|デザイン|建築家|設計|誰ガ建|階数)/.test(q)&&!/(東京タワー|スカイツリー|ビル以外|ルーツ|彫刻|作品|広場|デッキ)/.test(q)){
  const subject=points.slice(0,4).find(p=>q.includes(norm(p.name))||q.includes(p.kana))
  if(subject||/最モ高|一番高|背ノ高|トラノモンヒルズ/.test(q)||current?.tower&&current.tower<=4){
   const base=subject||(!/最モ高|一番高/.test(q)&&current?.tower&&points[current.tower-1])||points[0]
   return lookup(base.id+'-design')
  }
 }
 if(/森タワーノ?地下(ニハ何|ヲ通|ニ何)/.test(q))return lookup('mori-design')
 if(/何ガアル|ドンナトコロ|ドンナ建物/.test(q)){
  const tower=points.slice(0,5).find(p=>q.includes(norm(p.name)))
  if(tower)return tower
 }
 if(/^(次|前|戻|ルート|コース)/.test(q)&&current&&q.length<=2)return null
 if(/営業時間|イツマデ営業|営業シテ|開店|閉店|休業|定休日|何時マデ/.test(q))return lookup('hours')
 if(/住所|所在地|番地/.test(q))return lookup('address')
 if(/(虎ノ門ヒルズ|トラノモンヒルズ)駅?(カラ|ヨリ).+(横丁|横町)/.test(q))return lookup('alley')
 if(/駐車|駐輪|パーキング/.test(q))return lookup('parking')
 if(/駅前広場|待チ合ワセ/.test(q))return lookup('atrium')
 if(/お茶|コーヒー|珈琲|カフェ|紅茶|ラテ/.test(text)&&!/虎ノ門横丁/.test(text))return lookup('cafe')
 if(/(最新|今日|明日|天気|株価|人口|気温|富士山|今週|リアルタイム|混雑|混んで)/.test(text)&&!/営業時間|イベント|催し|チケット|何時|休業|定休|駐車場|ロッカー/.test(text))return null
 if(/オムツ|オシメ|授乳/.test(q))return lookup('baby')
 if(/^(?:モウ一度|モウ1度|繰リ返シ|詳シク|何階|ドコ|場所|ドウヤッテ行ク|行キ方|モット詳シク|ソコハ何階|ソコハドコ)(?:デスカ|教エテ|教エテクダサイ|オ願イシマス)?$/.test(q)&&current)return current
 const num=q.match(/^(?:スポット)?([1-9一二三四五六七八九])番/)
 if(num)return points[(Number(num[1])||'〇一二三四五六七八九'.indexOf(num[1]))-1]
 let best=0,found
 for(const p of points){
  for(const [i,s] of [p.name,p.kana,...p.words].entries()){
   const word=norm(s)
   if(!word||!q.includes(word)&&!k.includes(word))continue
   let weight=word.length
   if(i<2)weight+=8
   if(p.loc<=5&&q!==word)weight=1
   if(p.id==='about'&&i<2&&q!==word)weight=0
   if(p.id==='ginza'&&word==='銀座線')weight=5
   if((p.loc<=5||p.id==='metro')&&i<2&&q!==word)weight=1
   if(['baby','locker','toilet','wifi','parking','taxi','hours','event'].includes(p.id))weight+=7
   if(p.id==='hours'&&/営業時間|何時|定休|開イテ/.test(q))weight+=15
   if(i<2&&q===word)weight+=30
   if(weight>best){best=weight;found=p}
  }
 }
 if(/森タワー.*ステーションタワー|ステーションタワー.*森タワー/.test(q))return lookup('deck')
 if(/(最寄|何線|最寄リ)/.test(q))return lookup('metro')
 if(/コドモ|子供|子ドモ/.test(q)&&/休|赤|乳/.test(q))return lookup('baby')
 return found
}
export function semanticResult(matches){
 const [first,second]=matches
 if(!first||first.score<.87||first.score<.91&&second&&first.score-second.score<.016)return null
 return points[first.id]
}