import { expect, test } from 'vitest'
import { estimateEmail } from '../shared/estimateEmail'

test.each(['thanks', 'estimate'] as const)('%s uses the Car Craft layout and escapes customer data', kind => {
  const email = estimateEmail({kind, name:'A & B', vehicle:'<SUV>', details:'Quote <example>\nPaint & labor'})
  expect(email.htmlContent).toContain('width="100%"')
  expect(email.htmlContent).not.toContain('max-width:600px')
  expect(email.htmlContent).toMatch(/<td align="center"[^>]*>\s*<a href="tel:8609531966"/)
  expect(email.htmlContent).toContain('A &amp; B')
  expect(email.htmlContent).toContain('&lt;SUV&gt;')
  expect(email.htmlContent.includes('Quote &lt;example&gt;<br>Paint &amp; labor')).toBe(kind === 'estimate')
  expect(email.textContent).toContain('8 South St, West Hartford, CT 06110')
})

test('the attachment notice is the main text directly on white', () => {
  const details = 'Attached is the preliminary estimate for your repair.'
  const { htmlContent } = estimateEmail({kind:'estimate', name:'Jordan', details})
  expect(htmlContent).toContain('bgcolor="#000000"')
  expect(htmlContent).not.toMatch(/border-left|#f2f5f7|#18212b/)
  expect(htmlContent).toMatch(/<p class="estimate" style="[^"]*text-align:center[^"]*font-size:32px[^"]*font-weight:700/)
  expect(htmlContent).toContain('>' + details + '</p>')
})
