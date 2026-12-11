import assert from 'node:assert/strict'
import { parseQuestionsFromText } from '../src/lib/parseExam'
import { fromMarkup } from '../src/lib/textFormat'

// Dạng JFT: lựa chọn "1. … 2. … 3. …" cùng dòng, hướng dẫn "Practice 07 |", đáp án "Practice 07 1-2 2-3".
const jft = parseQuestionsFromText(`Script and Vocabulary
Practice 07 | How do you write the underlined kanji word in Hiragana? Choose the correct one.
1. Ａ：スマホケースがほしいんですが…。 Ｂ：はい、<u>2 階</u>でございます。
1. にがい 2. にかい 3. にか
2. <u>入口</u>はあちらです。
1. いりくち 2. いりぐじ 3. いりぐち
1
Practice 08 | How do you write the underlined kanji word in Hiragana? Choose the correct one.
11. 五階 <u>九階</u>
1. きゅかい 2. きゅうがい 3. きゅうかい
ĐÁP ÁN THAM KHẢO
Practice 07 1-2 2-3
Practice 08 11-3`)
assert.equal(jft.questions.length, 3)
assert.deepEqual(jft.questions.map(q => q.answer), [1, 2, 2])
assert.ok(jft.questions.every(q => q.confidence === 'ok'))
assert.equal(jft.questions[0].text, 'Ａ：スマホケースがほしいんですが…。 Ｂ：はい、2 階でございます。', 'giữ nguyên chữ toàn khổ')
assert.deepEqual(jft.questions[0].textFormat, [{ start: 24, end: 27, styles: 4 }])
assert.deepEqual(jft.questions[0].options, ['にがい', 'にかい', 'にか', ''])
assert.match(jft.questions[0].instruction!, /^Practice 07 \|/)
assert.match(jft.questions[2].instruction!, /^Practice 08 \|/)
assert.equal(jft.questions[1].options[2], 'いりぐち', 'số trang không bị dính vào lựa chọn')

// Dạng hội thoại: số câu riêng một dòng, lựa chọn A. B. C. mỗi dòng, đáp án "解答" dạng lưới "1. B 2. B".
const kaiwa = parseQuestionsFromText(`いろどり 会話と表現 練習問題
1–24 ｜ 正しい答えを選んでください。
1.
受付：はい。今日は＿＿＿＿。
女：昨日から頭が痛いんです。
A. もう少しどうですか
B. どうされましたか
C. どの辺ですか
2.
同僚：山下さん、＿＿＿＿。
A. どうですか
B. いいでしょうか
C. どうしたんですか
解答
1. B 2. C`)
assert.equal(kaiwa.questions.length, 2)
assert.deepEqual(kaiwa.questions.map(q => [q.answer, q.section, q.confidence]), [[1, 1, 'ok'], [2, 1, 'ok']])
assert.equal(kaiwa.questions[0].text, '受付：はい。今日は＿＿＿＿。\n女：昨日から頭が痛いんです。')
assert.equal(kaiwa.questions[0].instruction, '1–24 ｜ 正しい答えを選んでください。')

assert.deepEqual(fromMarkup('a<u>b<i>c</i></u>d</u>'), { text: 'abcd', format: [{ start: 1, end: 2, styles: 4 }, { start: 2, end: 3, styles: 6 }] })
console.log('exam parse ok')
