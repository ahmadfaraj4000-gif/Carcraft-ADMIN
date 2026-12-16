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
