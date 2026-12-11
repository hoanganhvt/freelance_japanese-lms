import type { Course, Exam, Item, Lesson, News, Question, Quiz, Settings, Topic } from './types'
import { DAY, JFT_SECTIONS } from '../lib/utils'

const svg = (s: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s)
export const IMG = {
  umbrella: svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><path d="M20 100 Q100 8 180 100 Q160 86 140 100 Q120 86 100 100 Q80 86 60 100 Q40 86 20 100Z" fill="#e5484d" stroke="#8f1f24" stroke-width="3"/><path d="M100 22V100" stroke="#8f1f24" stroke-width="2" opacity=".5"/><path d="M100 100V160a13 13 0 0 1-26 0" fill="none" stroke="#5b3a1e" stroke-width="7" stroke-linecap="round"/></svg>'),
  clock: svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><circle cx="100" cy="104" r="72" fill="#fff" stroke="#2f6fde" stroke-width="10"/><g stroke="#1d1d1f" stroke-width="4"><path d="M100 40v12M100 156v12M36 104h12M152 104h12"/></g><path d="M100 104 100 62" stroke="#1d1d1f" stroke-width="6" stroke-linecap="round"/><path d="M100 104 132 120" stroke="#1d1d1f" stroke-width="5" stroke-linecap="round"/><circle cx="100" cy="104" r="6" fill="#e5484d"/><path d="M50 30 32 48M150 30l18 18" stroke="#2f6fde" stroke-width="9" stroke-linecap="round"/></svg>'),
  bike: svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 180"><circle cx="55" cy="120" r="38" fill="none" stroke="#1d1d1f" stroke-width="7"/><circle cx="165" cy="120" r="38" fill="none" stroke="#1d1d1f" stroke-width="7"/><path d="M55 120 90 60h50l25 60M90 60l20 60 30-60M110 120H55" fill="none" stroke="#22a45d" stroke-width="7" stroke-linejoin="round"/><path d="M80 48h22M140 60l-6-20h18" fill="none" stroke="#1d1d1f" stroke-width="6" stroke-linecap="round"/></svg>'),
  apple: svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><path d="M100 60c-20-14-62-10-62 38 0 40 30 76 50 76 6 0 8-4 12-4s6 4 12 4c20 0 50-36 50-76 0-48-42-52-62-38z" fill="#e5484d"/><path d="M100 60c0-14 4-26 14-34" stroke="#5b3a1e" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M106 44c14-12 32-10 38-6-8 12-24 16-38 6z" fill="#22a45d"/></svg>'),
}

let n = 0
const q = (text: string, options: [string, string, string, string], answer: number, explanation: string, extra: Partial<Question> = {}): Question => ({
  id: 'q' + ++n, text, options, answer, explanation, ...extra,
})

function buildQuizzes(): Quiz[] {
  return [
    { id: 'qz-l1-hira', title: 'Đọc Hiragana', instruction: 'Chọn cách đọc đúng.', questions: [
      q('「あ」の読{よ}み方{かた}はどれですか。', ['a', 'o', 'e', 'i'], 0, 'あ đọc là "a".'),
      q('「き」の読{よ}み方{かた}はどれですか。', ['sa', 'ki', 'chi', 'ka'], 1, 'き đọc là "ki".'),
      q('「ね」の読{よ}み方{かた}はどれですか。', ['re', 'wa', 'ne', 'nu'], 2, 'ね đọc là "ne"; dễ nhầm với れ (re) và わ (wa).'),
      q('「ゆ」の読{よ}み方{かた}はどれですか。', ['yo', 'ya', 'ru', 'yu'], 3, 'ゆ đọc là "yu".'),
    ] },
    { id: 'qz-l1-vocab', title: 'Từ vựng chào hỏi', questions: [
      q('「おはようございます」はいつ言{い}いますか。', ['Buổi sáng', 'Buổi trưa', 'Buổi tối', 'Trước khi ngủ'], 0, 'おはようございます = chào buổi sáng.'),
      q('「ありがとう」の意味{いみ}は？', ['Xin lỗi', 'Cảm ơn', 'Xin chào', 'Tạm biệt'], 1, 'ありがとう = cảm ơn.'),
      q('初{はじ}めて会{あ}った人{ひと}に何{なん}と言{い}いますか。', ['おやすみなさい', 'いただきます', 'はじめまして', 'ただいま'], 2, 'Gặp lần đầu: はじめまして.'),
      q('「すみません」の意味{いみ}は？', ['Chúc ngủ ngon', 'Rất vui', 'Hẹn gặp lại', 'Xin lỗi / làm ơn'], 3, 'すみません dùng để xin lỗi hoặc gọi ai đó.'),
      q('「さようなら」の意味{いみ}は？', ['Cảm ơn', 'Tạm biệt', 'Chào buổi tối', 'Xin lỗi'], 1, 'さようなら = tạm biệt.'),
    ] },
    { id: 'qz-l1-listen', title: 'Nghe giới thiệu bản thân', audioTitle: 'Tự giới thiệu', audioScript: 'おはようございます。わたしは リンです。ベトナムから きました。どうぞ よろしく おねがいします。', questions: [
      q('リンさんはどこから来{き}ましたか。', ['日本{にほん}', '中国{ちゅうごく}', 'ベトナム', 'タイ'], 2, 'Lời thoại: 「ベトナムから きました。」'),
      q('これはいつのあいさつですか。', ['朝{あさ}', '昼{ひる}', '夜{よる}', '寝{ね}る前{まえ}'], 0, 'おはようございます là lời chào buổi sáng.'),
    ] },
    { id: 'qz-l2-vocab', title: 'Từ vựng Katakana', questions: [
      q('「コーヒー」の意味{いみ}は？', ['Trà', 'Cà phê', 'Sữa', 'Nước ép'], 1, 'コーヒー = coffee.'),
      q('「テレビ」の意味{いみ}は？', ['Tivi', 'Điện thoại', 'Máy tính', 'Radio'], 0, 'テレビ = television.'),
      q('「パン」はどれですか。', ['Cơm', 'Mì', 'Bánh mì', 'Thịt'], 2, 'パン = bánh mì.'),
    ] },
    { id: 'qz-l3-kanji', title: 'Hán tự số đếm', questions: [
      q('「三」の読{よ}み方{かた}はどれですか。', ['に', 'さん', 'し', 'ご'], 1, '三 = さん (3).'),
      q('「八」の読{よ}み方{かた}はどれですか。', ['はち', 'ろく', 'なな', 'きゅう'], 0, '八 = はち (8).'),
      q('「百」の読{よ}み方{かた}はどれですか。', ['せん', 'まん', 'じゅう', 'ひゃく'], 3, '百 = ひゃく (100).'),
      q('「九時」の読{よ}み方{かた}はどれですか。', ['きゅうじ', 'くじ', 'きゅじ', 'ここのじ'], 1, 'Giờ: 九時 đọc là くじ, không phải きゅうじ.'),
    ] },
    { id: 'qz-l4-vocab', title: 'Từ vựng mua sắm', questions: [
      q('「いくらですか」の意味{いみ}は？', ['Ở đâu?', 'Mấy giờ?', 'Bao nhiêu tiền?', 'Cái gì?'], 2, 'いくら = bao nhiêu (tiền).'),
      q('「やすい」の意味{いみ}は？', ['Rẻ', 'Đắt', 'To', 'Mới'], 0, 'やすい = rẻ; たかい = đắt.'),
      q('すみません、これを（　）。', ['あります', 'ください', 'います', 'しません'], 1, 'Mua hàng: これを ください.'),
    ] },
    { id: 'qz-l4-read', title: 'Đọc bảng giá', passageStyle: 'notice', passage: '【セール】\nパン　100円{えん}\nジュース　150円{えん}\n牛乳{ぎゅうにゅう}　200円{えん}', questions: [
      q('ジュースはいくらですか。', ['100円{えん}', '150円{えん}', '200円{えん}', '250円{えん}'], 1, 'Bảng giá: ジュース 150円.'),
      q('いちばん高{たか}いのはどれですか。', ['パン', 'ジュース', '牛乳{ぎゅうにゅう}', 'みんな同{おな}じ'], 2, '牛乳 200円 là đắt nhất.'),
    ] },
    { id: 'qz-l5-kanji', title: 'Đọc hán tự', questions: [
      q('「山」の読{よ}み方{かた}はどれですか。', ['かわ', 'やま', 'た', 'き'], 1, '山 = やま (núi). 川 là かわ, 田 là た, 木 là き.'),
      q('「水」の読{よ}み方{かた}はどれですか。', ['みず', 'ひ', 'つち', 'かね'], 0, '水 = みず (nước).'),
      q('「火曜日」の読{よ}み方{かた}はどれですか。', ['すいようび', 'かようび', 'もくようび', 'きんようび'], 1, '火曜日 = かようび (thứ Ba).'),
      q('「先生」の読{よ}み方{かた}はどれですか。', ['せんせい', 'がくせい', 'せんしゅう', 'さきせい'], 0, '先生 = せんせい (giáo viên).'),
    ] },
    { id: 'qz-l5-vocab', title: 'Luyện tập từ vựng', questions: [
      q('「でんしゃ」はどれですか。', ['電車', '電話', '電気', '自転車'], 0, 'でんしゃ = 電車 (tàu điện). 電話 là でんわ, 電気 là でんき.'),
      q('「あさごはん」の意味{いみ}は？', ['Bữa trưa', 'Bữa sáng', 'Bữa tối', 'Đồ ăn vặt'], 1, 'あさ = buổi sáng, ごはん = bữa ăn → bữa sáng.'),
      q('まいあさ 7じに（　）。', ['おきます', 'ねます', 'いきます', 'かえります'], 0, 'おきます = thức dậy. "Mỗi sáng thức dậy lúc 7 giờ."'),
      q('「たかい」の反対{はんたい}はどれですか。', ['おおきい', 'やすい', 'ながい', 'あたらしい'], 1, 'たかい (đắt) ↔ やすい (rẻ).'),
      q('「きのう」はいつですか。', ['Hôm nay', 'Ngày mai', 'Hôm qua', 'Tuần trước'], 2, 'きのう = hôm qua; きょう = hôm nay; あした = ngày mai.'),
    ] },
    { id: 'qz-l5-listen', title: 'Câu hỏi nghe', audioTitle: 'Hội thoại · Câu 1–2', audioScript: 'わたしは まいあさ 6時半に おきます。あさごはんは いつも パンです。', questions: [
      q('女{おんな}の人{ひと}は何時{なんじ}に起{お}きますか。', ['6時{じ}', '6時半{じはん}', '7時{じ}', '7時半{じはん}'], 1, 'Lời thoại: 「毎朝 6時半に 起きます。」'),
      q('女{おんな}の人{ひと}は朝{あさ}ごはんに何{なに}を食{た}べますか。', ['パン', 'ごはん', 'たまご', 'くだもの'], 0, 'Lời thoại: 「朝ごはんは いつも パンです。」'),
    ] },
    { id: 'qz-l5-read', title: 'Thông báo đổ rác', passageStyle: 'notice', passage: 'お知{し}らせ　ゴミの出{だ}し方{かた}\n月{げつ}・木{もく}：燃{も}えるゴミ\n水{すい}：プラスチック\n金{きん}：びん・かん\n※ 朝{あさ}8時{じ}までに出{だ}してください。', questions: [
      q('プラスチックのゴミは何曜日{なんようび}に出{だ}しますか。', ['月曜日{げつようび}', '水曜日{すいようび}', '木曜日{もくようび}', '金曜日{きんようび}'], 1, 'Bảng: 水 (thứ Tư) → プラスチック.'),
      q('ゴミは何時{なんじ}までに出{だ}しますか。', ['7時{じ}', '8時{じ}', '9時{じ}', '10時{じ}'], 1, 'Ghi chú: 朝8時までに出してください.'),
      q('びん・かんは何曜日{なんようび}ですか。', ['月曜日{げつようび}', '水曜日{すいようび}', '木曜日{もくようび}', '金曜日{きんようび}'], 3, 'Bảng: 金 (thứ Sáu) → びん・かん.'),
    ] },
    { id: 'qz-l6-kanji', title: 'Hán tự đi lại', questions: [
      q('「行きます」の読{よ}み方{かた}はどれですか。', ['いきます', 'きます', 'かえります', 'のります'], 0, '行きます = いきます (đi).'),
      q('「車」の読{よ}み方{かた}はどれですか。', ['でんしゃ', 'くるま', 'じてんしゃ', 'ふね'], 1, '車 = くるま (ô tô).'),
      q('「駅」の読{よ}み方{かた}はどれですか。', ['みせ', 'いえ', 'えき', 'まち'], 2, '駅 = えき (nhà ga).'),
    ] },
    { id: 'qz-jft-l1-vocab', title: 'Từ vựng JFT – Bài 1', questions: [
      q('「てがみ」の意味{いみ}は？', ['Điện thoại', 'Lá thư', 'Tờ báo', 'Quyển sách'], 1, 'てがみ (手紙) = lá thư.'),
      q('「びょういん」はどこですか。', ['Bệnh viện', 'Thẩm mỹ viện', 'Trường học', 'Ngân hàng'], 0, 'びょういん (病院) = bệnh viện. Dễ nhầm với びよういん (thẩm mỹ viện).'),
      q('「しごと」の意味{いみ}は？', ['Kỳ nghỉ', 'Bữa ăn', 'Công việc', 'Bài tập'], 2, 'しごと (仕事) = công việc.'),
    ] },
    { id: 'qz-tkt-l1', title: 'Thuật ngữ vệ sinh thực phẩm', questions: [
      q('「手洗{てあら}い」の意味{いみ}は？', ['Rửa tay', 'Rửa bát', 'Giặt đồ', 'Tắm'], 0, '手洗い = rửa tay.'),
      q('「消毒{しょうどく}」の意味{いみ}は？', ['Nấu chín', 'Khử trùng', 'Đông lạnh', 'Đóng gói'], 1, '消毒 = khử trùng.'),
      q('「賞味期限{しょうみきげん}」の意味{いみ}は？', ['Giá bán', 'Nơi sản xuất', 'Hạn dùng ngon nhất', 'Thành phần'], 2, '賞味期限 = hạn sử dụng (ngon nhất).'),
    ] },
  ]
}

function jftQuestions(prefix: string): Question[] {
  const MSG = 'リンさん、日曜日{にちようび}に 山田{やまだ}さんの 家{いえ}で\nパーティーを します。午後{ごご}1時{じ}に 来{き}てください。\n食{た}べ物{もの}は 山田{やまだ}さんが 作{つく}ります。\nリンさんは 飲{の}み物{もの}を 買{か}ってきてください。'
  const LIB = '【市{し}の 図書館{としょかん}】\n開館{かいかん}：9:00〜19:00\n休館日{きゅうかんび}：月曜日{げつようび}\n本{ほん}は 2週間{しゅうかん} 借{か}りられます。'
  const G1 = 'わたしは 去年の 4月に 日本に 来ました。日本の 生活は 毎日 たのしいです。'
  const G2 = '女の人は 今から スーパーへ 行きます。たまごと 牛乳を 買います。'
  const pic = '絵{え}を見{み}て、正{ただ}しい言葉{ことば}を選{えら}んでください。'
  const list: Omit<Question, 'id'>[] = [
    { section: 0, text: pic, imageUrl: IMG.umbrella, options: ['かばん', 'くつ', 'かさ', 'ぼうし'], answer: 2, explanation: 'Hình là cái ô → かさ (傘).' },
    { section: 0, text: pic, imageUrl: IMG.clock, options: ['とけい', 'めがね', 'でんわ', 'かぎ'], answer: 0, explanation: 'Hình là đồng hồ báo thức → とけい (時計).' },
    { section: 0, text: '「駅」の読{よ}み方{かた}はどれですか。', options: ['みせ', 'えき', 'いえ', 'まち'], answer: 1, explanation: '駅 đọc là えき (nhà ga).' },
    { section: 0, text: '「やすみ」を漢字{かんじ}で書{か}くと、どれですか。', options: ['体み', '木み', '本み', '休み'], answer: 3, explanation: 'やすみ = 休み (nghỉ). 体 là からだ.' },
    { section: 0, text: 'のどが かわいたので、（　）を のみます。', options: ['パン', 'みず', 'ごはん', 'にく'], answer: 1, explanation: 'Khát nước → uống nước: みずを のみます.' },
    { section: 0, text: pic, imageUrl: IMG.bike, options: ['くるま', 'でんしゃ', 'バス', 'じてんしゃ'], answer: 3, explanation: 'Hình là xe đạp → じてんしゃ (自転車).' },
    { section: 1, text: 'A：このかばん、いくらですか。\nB：3,000円{えん}です。\nA：じゃ、（　）。', options: ['これをください', 'これをもらいました', 'これはやすいでした', 'これでおねがいしません'], answer: 0, explanation: 'Khi mua hàng: これをください (cho tôi cái này).' },
    { section: 1, text: '友達{ともだち}の 家{いえ}に 入{はい}るとき、何{なん}と 言{い}いますか。', options: ['いってきます', 'ただいま', 'おじゃまします', 'おやすみなさい'], answer: 2, explanation: 'Vào nhà người khác: おじゃまします.' },
    { section: 1, text: 'ご飯{はん}を 食{た}べる 前{まえ}に、何{なん}と 言{い}いますか。', options: ['ごちそうさまでした', 'いただきます', 'いってらっしゃい', 'おかえりなさい'], answer: 1, explanation: 'Trước khi ăn: いただきます; sau khi ăn: ごちそうさまでした.' },
    { section: 1, text: 'A：週末{しゅうまつ}、いっしょに 映画{えいが}を 見{み}ませんか。\nB：いいですね。（　）。', options: ['見ませんでした', '見たことがありません', '見てはいけません', '見ましょう'], answer: 3, explanation: 'Đồng ý lời mời 〜ませんか → 〜ましょう.' },
    { section: 1, text: 'A：すみません、トイレは どこですか。\nB：あそこの（　）に あります。', options: ['エレベーターの となり', 'エレベーターに のります', 'エレベーターで いきます', 'エレベーターを まちます'], answer: 0, explanation: 'Hỏi vị trí → trả lời 〜の となり (bên cạnh).' },
    { section: 2, group: 'g1', audioScript: G1, text: '話{はな}している人{ひと}は、いつ 日本{にほん}に 来{き}ましたか。', options: ['今年{ことし}の4月{がつ}', '去年{きょねん}の4月{がつ}', '去年{きょねん}', '先月{せんげつ}'], answer: 1, explanation: 'Lời thoại: 「去年の4月に日本に来ました。」' },
    { section: 2, group: 'g1', audioScript: G1, text: '日本{にほん}の 生活{せいかつ}は どうですか。', options: ['さびしいです', 'たいへんです', 'たのしいです', 'つまらないです'], answer: 2, explanation: 'Lời thoại: 「毎日たのしいです。」' },
    { section: 2, group: 'g2', audioScript: G2, text: '女{おんな}の人{ひと}は これから 何{なに}を しますか。', options: ['料理{りょうり}を 作{つく}ります', 'スーパーへ 行{い}きます', '電車{でんしゃ}に 乗{の}ります', '寝{ね}ます'], answer: 1, explanation: 'Lời thoại: 「今からスーパーへ行きます。」' },
    { section: 2, group: 'g2', audioScript: G2, text: '女{おんな}の人{ひと}は 何{なに}を 買{か}いますか。', options: ['パンと 牛乳{ぎゅうにゅう}', 'たまごと パン', '野菜{やさい}', 'たまごと 牛乳{ぎゅうにゅう}'], answer: 3, explanation: 'Lời thoại: 「たまごと牛乳を買います。」' },
    { section: 3, passage: MSG, passageStyle: 'message', passageAuthor: '田中', text: '友達{ともだち}から メッセージが 届{とど}きました。\nパーティーは 何時{なんじ}からですか。', options: ['午前{ごぜん}10時{じ}', '午後{ごご}1時{じ}', '午前{ごぜん}1時{じ}', '午後{ごご}3時{じ}'], answer: 1, explanation: 'Tin nhắn: 午後1時に来てください.' },
    { section: 3, passage: MSG, passageStyle: 'message', passageAuthor: '田中', text: '友達{ともだち}から メッセージが 届{とど}きました。\nリンさんは 何{なに}を 持{も}っていきますか。', options: ['食{た}べ物{もの}', 'ケーキ', '飲{の}み物{もの}', '花{はな}'], answer: 2, explanation: 'Tin nhắn: 飲み物を買ってきてください. Đồ ăn do 山田 nấu.' },
    { section: 3, passage: LIB, passageStyle: 'notice', text: '図書館{としょかん}が 休{やす}みの 日{ひ}は いつですか。', options: ['月曜日{げつようび}', '火曜日{かようび}', '土曜日{どようび}', '日曜日{にちようび}'], answer: 0, explanation: '休館日：月曜日.' },
    { section: 3, passage: LIB, passageStyle: 'notice', text: '本{ほん}は 何日{なんにち} 借{か}りられますか。', options: ['7日{なのか}', '10日{とおか}', '14日{じゅうよっか}', '30日{さんじゅうにち}'], answer: 2, explanation: '2週間 = 14日.' },
    { section: 3, passage: LIB, passageStyle: 'notice', text: '図書館{としょかん}は 何時{なんじ}に 閉{し}まりますか。', options: ['9時{じ}', '17時{じ}', '20時{じ}', '19時{じ}'], answer: 3, explanation: '開館 9:00〜19:00 → đóng cửa lúc 19 giờ.' },
  ]
  return list.map((x, i) => ({ ...x, id: `${prefix}-${i + 1}` }))
}

export function createCatalog(now = Date.now()) {
  const ago = (days: number) => new Date(now - days * DAY).toISOString()
  n = 0
  const quizzes = buildQuizzes()
  const courses: Course[] = [
    { id: 'c-n5', slug: 'jlpt-n5-nen-tang', code: 'N5', title: 'JLPT N5 nền tảng', short: 'Từ bảng chữ cái tới N5: hán tự, từ vựng, ngữ pháp, nghe.', description: 'Học từ bảng chữ cái tới trình độ N5: hán tự, từ vựng, ngữ pháp, nghe và đọc hiểu. Mỗi bài có video bài giảng, bài tập trắc nghiệm và đề kiểm tra chấm điểm tự động.', price: 1200000, color: '#e5484d', icon: '五', teacherName: 'Cô Hương', durationMonths: 2, published: true, highlights: ['Bài tập trắc nghiệm mỗi bài', 'Nghe có audio, đọc có hình minh hoạ', 'Đề kiểm tra chấm điểm ngay'] },
    { id: 'c-jft', slug: 'jft-basic-a2', code: 'JFT', title: 'JFT-Basic A2', short: 'Luyện đủ 4 phần: chữ & từ vựng, hội thoại, nghe, đọc hiểu.', description: 'Khoá luyện thi JFT-Basic trình độ A2 với đề thi thử theo đúng giao diện CBT: đồng hồ đếm giờ, chia 4 phần, nghe giới hạn lượt, chấm điểm thang 250.', price: 1500000, color: '#2f6fde', icon: '文', teacherName: 'Thầy Minh', durationMonths: 2, published: true, highlights: ['Đề thi thử giao diện CBT', 'Chấm điểm thang 250', 'Giải thích tiếng Việt từng câu'] },
    { id: 'c-n4', slug: 'jlpt-n4', code: 'N4', title: 'JLPT N4', short: 'Củng cố ngữ pháp, mở rộng từ vựng, luyện đọc hiểu.', description: 'Nâng từ N5 lên N4: ngữ pháp trung cấp sơ cấp, mở rộng từ vựng và hán tự, luyện đọc hiểu có hình minh hoạ.', price: 1500000, color: '#8b5cf6', icon: '四', teacherName: 'Cô Hương', durationMonths: 2, published: true, highlights: ['Ngữ pháp N4 có ví dụ', 'Đọc hiểu có hình minh hoạ', 'Đề thi thử'] },
    { id: 'c-tkt', slug: 'tokutei-thuc-pham', code: 'TKT', title: 'Tokutei Thực phẩm', short: 'Kiến thức ngành + tiếng Nhật chuyên ngành, đề sát thực tế.', description: 'Ôn thi kỹ năng đặc định ngành chế biến thực phẩm: thuật ngữ vệ sinh an toàn thực phẩm, quy trình, kèm đề luyện có giải thích tiếng Việt.', price: 1800000, color: '#22a45d', icon: '食', teacherName: 'Thầy Minh', durationMonths: 2, published: true, highlights: ['Thuật ngữ chuyên ngành', 'Giải thích tiếng Việt', 'Đề luyện sát thực tế'] },
  ]

  const lessons: Lesson[] = []
  const topics: Topic[] = []
  const items: Item[] = []
  const addLesson = (courseId: string, title: string, isFree: boolean, tps: [Topic['kind'], string, [Item['type'], string, Partial<Item>?][]][]) => {
    const lid = `l-${courseId}-${lessons.filter(l => l.courseId === courseId).length + 1}`
    lessons.push({ id: lid, courseId, order: lessons.filter(l => l.courseId === courseId).length + 1, title, isFree })
    tps.forEach(([kind, ttitle, its], ti) => {
      const tid = `${lid}-t${ti + 1}`
      topics.push({ id: tid, lessonId: lid, order: ti + 1, kind, title: ttitle })
      its.forEach(([type, ititle, extra], ii) => items.push({ id: `${tid}-i${ii + 1}`, topicId: tid, order: ii + 1, type, title: ititle, ...(extra || {}) }))
    })
  }
  const vid = (title: string, body: string): [Item['type'], string, Partial<Item>] => ['video', title, { youtubeUrl: '', body }]
  addLesson('c-n5', 'Hiragana & chào hỏi', true, [
    ['video', 'Video bài giảng', [vid('Bảng chữ Hiragana và lời chào', 'Làm quen 46 chữ Hiragana cơ bản và các câu chào hỏi hằng ngày.')]],
    ['kanji', 'Chữ cái', [['quiz', 'Đọc Hiragana', { quizId: 'qz-l1-hira' }]]],
    ['vocab', 'Từ vựng', [['quiz', 'Từ vựng chào hỏi', { quizId: 'qz-l1-vocab' }]]],
    ['listening', 'Nghe', [['quiz', 'Nghe giới thiệu bản thân', { quizId: 'qz-l1-listen' }]]],
  ])
  addLesson('c-n5', 'Katakana & giới thiệu', false, [
    ['video', 'Video bài giảng', [vid('Bảng chữ Katakana', 'Katakana và từ mượn thường gặp.')]],
    ['vocab', 'Từ vựng', [['quiz', 'Từ vựng Katakana', { quizId: 'qz-l2-vocab' }]]],
  ])
  addLesson('c-n5', 'Số đếm, giờ giấc', false, [
    ['video', 'Video bài giảng', [vid('Số đếm và cách nói giờ', 'Số từ 1 tới 10.000, cách nói giờ 〜時〜分.')]],
    ['kanji', 'Hán tự', [['quiz', 'Hán tự số đếm', { quizId: 'qz-l3-kanji' }]]],
  ])
  addLesson('c-n5', 'Trong cửa hàng', false, [
    ['video', 'Video bài giảng', [vid('Mua sắm', 'Hỏi giá, chọn đồ, các mẫu câu trong cửa hàng.')]],
    ['vocab', 'Từ vựng', [['quiz', 'Từ vựng mua sắm', { quizId: 'qz-l4-vocab' }]]],
    ['reading', 'Đọc hiểu', [['quiz', 'Đọc bảng giá', { quizId: 'qz-l4-read' }]]],
  ])
  addLesson('c-n5', 'Sinh hoạt hằng ngày', false, [
    ['video', 'Video bài giảng', [vid('Thể ます và giờ giấc', 'Diễn tả thói quen hằng ngày với động từ thể ます, cách nói giờ (〜時〜分) và trợ từ に chỉ thời điểm.')]],
    ['kanji', 'Hán tự', [['quiz', 'Đọc hán tự', { quizId: 'qz-l5-kanji' }]]],
    ['vocab', 'Từ vựng', [['quiz', 'Luyện tập từ vựng', { quizId: 'qz-l5-vocab' }]]],
    ['listening', 'Nghe hiểu', [['quiz', 'Câu hỏi nghe', { quizId: 'qz-l5-listen' }]]],
    ['reading', 'Đọc hiểu', [['quiz', 'Thông báo đổ rác', { quizId: 'qz-l5-read' }]]],
    ['exam', 'Đề thi', [['exam', 'Đề kiểm tra Bài 5', { examId: 'ex-n5-b5' }]]],
  ])
  addLesson('c-n5', 'Đi lại, phương tiện', false, [
    ['video', 'Video bài giảng', [vid('Phương tiện đi lại', 'Trợ từ へ, で và các phương tiện.')]],
    ['kanji', 'Hán tự', [['quiz', 'Hán tự đi lại', { quizId: 'qz-l6-kanji' }]]],
  ])
  addLesson('c-n5', 'Ôn tập 1–6', false, [['exam', 'Đề tổng hợp', [['exam', 'Đề thi thử N5 · 20 câu', { examId: 'ex-jft-1' }]]]])
  addLesson('c-jft', 'Làm quen cấu trúc đề JFT', true, [
    ['video', 'Video bài giảng', [vid('Cấu trúc đề JFT-Basic', 'Bốn phần thi, thời gian, cách tính điểm và mẹo làm bài trên máy tính.')]],
    ['vocab', 'Từ vựng', [['quiz', 'Từ vựng JFT – Bài 1', { quizId: 'qz-jft-l1-vocab' }]]],
  ])
  addLesson('c-jft', 'Đề thi thử 1', false, [['exam', 'Đề thi', [['exam', 'Đề thi thử 1', { examId: 'ex-jft-1', examCategory: 'exam' }]]]])
  addLesson('c-jft', 'Đề thi thử 2', false, [['exam', 'Đề thi', [['exam', 'Đề thi thử 2', { examId: 'ex-jft-2', examCategory: 'exam' }]]]])
  addLesson('c-n4', 'Thể て và cách nhờ vả', true, [
    ['video', 'Video bài giảng', [vid('Thể て', 'Cách chia thể て và mẫu 〜てください.')]],
    ['kanji', 'Hán tự', [['quiz', 'Hán tự đi lại', { quizId: 'qz-l6-kanji' }]]],
  ])
  addLesson('c-tkt', 'Vệ sinh an toàn thực phẩm', true, [
    ['video', 'Video bài giảng', [vid('Nguyên tắc vệ sinh', 'Rửa tay, khử trùng, phân loại khu vực sạch – bẩn.')]],
    ['vocab', 'Thuật ngữ', [['quiz', 'Thuật ngữ vệ sinh thực phẩm', { quizId: 'qz-tkt-l1' }]]],
  ])

  const exams: Exam[] = [
    { id: 'ex-jft-1', courseId: 'c-jft', title: 'Đề thi thử 1', durationMin: 25, scale: 250, passMark: 200, source: 'manual', sections: JFT_SECTIONS, questions: jftQuestions('e1'), published: true, maxPlays: 2 },
    { id: 'ex-jft-2', courseId: 'c-jft', title: 'Đề thi thử 2', durationMin: 25, scale: 250, passMark: 200, source: 'google_form', sourceRef: 'https://docs.google.com/forms/d/demo', sections: JFT_SECTIONS, questions: jftQuestions('e2').reverse().sort((a, b) => (a.section ?? 0) - (b.section ?? 0)), published: true, maxPlays: 2 },
    { id: 'ex-n5-b5', courseId: 'c-n5', title: 'Đề kiểm tra Bài 5', durationMin: 15, scale: 100, passMark: 60, source: 'pdf', sourceRef: 'De_kiem_tra_N5_bai5.pdf', sections: JFT_SECTIONS, questions: jftQuestions('e3').filter((_, i) => [0, 1, 2, 7, 8, 11, 12, 17, 18].includes(i)), published: true, maxPlays: 2 },
  ]

  const news: News[] = [
    { id: 'n-1', slug: 'mo-lop-jft-basic-thang-moi', title: 'Mở đăng ký khoá JFT-Basic A2 đợt mới', excerpt: 'Khoá luyện đề theo giao diện CBT, học online 2 tháng, có bài học thử miễn phí.', body: 'Khoá JFT-Basic A2 đợt mới đã mở đăng ký. Học viên có thể học thử Bài 1 miễn phí trước khi đăng ký.\n\nSau khi thanh toán qua mã QR, admin sẽ tạo tài khoản bằng Gmail của bạn. Thời hạn học 2 tháng tính từ ngày được cấp tài khoản.', tag: 'Tuyển sinh', published: true, publishedAt: ago(2) },
    { id: 'n-2', slug: 'huong-dan-thanh-toan-qr', title: 'Hướng dẫn thanh toán khoá học bằng mã QR', excerpt: 'Quét mã, ghi đúng nội dung chuyển khoản để được kích hoạt nhanh.', body: 'Bước 1: chọn khoá học và điền thông tin.\nBước 2: quét mã QR bằng app ngân hàng, giữ nguyên nội dung chuyển khoản hiển thị trên màn hình.\nBước 3: bấm "Tôi đã chuyển khoản" và chờ admin xác nhận. Tài khoản và mật khẩu sẽ được gửi qua Zalo hoặc email.', tag: 'Hướng dẫn', published: true, publishedAt: ago(9) },
    { id: 'n-3', slug: 'cap-nhat-de-thi-thu', title: 'Cập nhật thêm đề thi thử JFT', excerpt: 'Đề thi thử 2 đã có trong khoá JFT-Basic A2.', body: 'Đề thi thử 2 gồm 4 phần như đề thật, chấm điểm thang 250 và có giải thích tiếng Việt cho từng câu.', tag: 'Cập nhật', published: true, publishedAt: ago(15) },
  ]

  const settings: Settings = {
    siteName: 'Nihongo LMS', tagline: 'Học tiếng Nhật online, luyện đề như thi thật.',
    bankName: '[Tên ngân hàng]', accountNo: '[Số tài khoản]', accountName: '[Tên chủ tài khoản]', qrImageUrl: '',
    memoTemplate: 'NHL {CODE} {PHONE}', zalo: '[Số Zalo]', hotline: '[Hotline]', email: '[Email liên hệ]', address: '[Địa chỉ]',
    facebook: '', workingHours: '8:00 – 21:00, Thứ 2 – Chủ nhật', mapUrl: '', heroBgColor: '', heroBgImage: '', heroBgOverlay: 70,
  }

  return { courses, lessons, topics, items, resources: [], quizzes, exams, news, settings }
}
