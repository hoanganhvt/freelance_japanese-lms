import type { ParsedQuestion } from '../api/types'

export const MAX_PDF_BYTES = 10 * 1024 * 1024

export function missingPdfMedia(question: ParsedQuestion): string | undefined {
  if (question.requiredImage && !question.imageUrl) return 'Cần hình câu hỏi'
  if (question.imageOptions?.some(index => !question.optionImageUrls?.[index])) return 'Cần hình lựa chọn'
  if (question.requiredAudio && !question.audioUrl) return 'Cần audio'
}
