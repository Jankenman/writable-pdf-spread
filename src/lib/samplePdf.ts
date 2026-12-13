import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'

export async function createSampleExamPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.setTitle('Sample University Past Exam')
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold)
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica)

  const a4W = 595.28
  const a4H = 841.89

  // Page 1: Cover
  const p1 = doc.addPage([a4W, a4H])
  p1.drawRectangle({
    x: 42,
    y: 42,
    width: a4W - 84,
    height: a4H - 84,
    borderColor: rgb(0.15, 0.25, 0.45),
    borderWidth: 2,
  })
  p1.drawText('2026 SAMPLE UNIVERSITY', {
    x: 90,
    y: 660,
    size: 26,
    font: fontBold,
    color: rgb(0.1, 0.18, 0.35),
  })
  p1.drawText('ENTRANCE EXAMINATION - MATHEMATICS', {
    x: 90,
    y: 620,
    size: 16,
    font: fontBold,
    color: rgb(0.25, 0.32, 0.45),
  })
  p1.drawText('Time Allowed: 120 Minutes', {
    x: 90,
    y: 540,
    size: 13,
    font: fontRegular,
    color: rgb(0.2, 0.2, 0.2),
  })
  p1.drawText('Instructions:', {
    x: 90,
    y: 490,
    size: 13,
    font: fontBold,
  })
  p1.drawText('1. Answer all 3 problems in the workspace.', {
    x: 105,
    y: 465,
    size: 11.5,
    font: fontRegular,
  })
  p1.drawText('2. Try inserting grid pages & switching to Spread mode!', {
    x: 105,
    y: 443,
    size: 11.5,
    font: fontRegular,
  })

  // Pages 2-4: Problems
  const problems = [
    {
      num: 'Problem 1 (Calculus)',
      lines: [
        'Let f(x) = x^3 - 3ax^2 + 4a^3 where a > 0.',
        '(1) Find the local extrema of f(x) in terms of a.',
        '(2) Determine the range of a such that f(x) = 0 has three',
        '    distinct real roots.',
        '(3) Compute the area enclosed by y = f(x) and the x-axis',
        '    when a = 1.',
      ],
    },
    {
      num: 'Problem 2 (Linear Algebra)',
      lines: [
        'Consider the 2x2 matrix A = [[2, 1], [1, 2]].',
        '(1) Find the eigenvalues and eigenvectors of A.',
        '(2) Diagonalize A and compute A^n for any positive integer n.',
        '(3) Solve the recurrence relation x_{n+1} = 2x_n + y_n,',
        '    y_{n+1} = x_n + 2y_n with x_0 = 1, y_0 = 0.',
      ],
    },
    {
      num: 'Problem 3 (Probability)',
      lines: [
        'A bag contains 4 red balls and 6 blue balls.',
        'Balls are drawn one by one without replacement.',
        '(1) Find the probability that the 3rd ball drawn is red.',
        '(2) Given that the 3rd ball is red, find the conditional',
        '    probability that the 1st ball was also red.',
      ],
    },
  ]

  problems.forEach((prob, idx) => {
    const page = doc.addPage([a4W, a4H])
    page.drawText(`Page ${idx + 2}`, {
      x: a4W - 85,
      y: a4H - 45,
      size: 10,
      font: fontRegular,
      color: rgb(0.45, 0.45, 0.45),
    })
    page.drawText(prob.num, {
      x: 56,
      y: a4H - 80,
      size: 18,
      font: fontBold,
      color: rgb(0.1, 0.15, 0.25),
    })
    page.drawLine({
      start: { x: 56, y: a4H - 92 },
      end: { x: a4W - 56, y: a4H - 92 },
      thickness: 1,
      color: rgb(0.75, 0.78, 0.85),
    })
    prob.lines.forEach((line, lIdx) => {
      page.drawText(line, {
        x: 56,
        y: a4H - 135 - lIdx * 28,
        size: 12.5,
        font: fontRegular,
        color: rgb(0.12, 0.14, 0.18),
      })
    })
  })

  return doc.save()
}
