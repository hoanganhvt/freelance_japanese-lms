import type { Question } from '@/api/types'
import { Furigana } from './Furigana'

export function QuestionOptionContent({ question, index, furigana, label }: {
  question: Question
  index: number
  furigana: boolean
  label: string
}) {
  const image = question.optionImageUrls?.[index]
  const text = question.options[index]

  return (
    <span className="min-w-0 break-words">
      {image && <img src={image} alt={text.trim() ? '' : `Ảnh lựa chọn ${label}`} loading="lazy" className="block max-h-48 max-w-full rounded-lg object-contain" />}
      {text.trim() && <span className={image ? 'mt-1.5 block' : undefined}><Furigana text={text} format={question.optionFormats?.[index]} show={furigana} /></span>}
    </span>
  )
}
