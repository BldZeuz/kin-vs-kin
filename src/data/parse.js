// Compact form: 'Answer = points | other wording, other wording'
export const survey = (id, question, ...rows) => ({
  id,
  question,
  answers: rows.map((row) => {
    const [head, also = ''] = row.split('|')
    const [text, points] = head.split('=')
    return { text: text.trim(), points: Number(points), also: also.split(',').map((t) => t.trim()).filter(Boolean) }
  }),
})
