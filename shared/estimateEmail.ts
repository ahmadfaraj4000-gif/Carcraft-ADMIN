export const shop = 'Car Craft Auto Body & Towing'
export const inbox = 'carcraftllcauto@gmail.com'
const escape = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

export function estimateEmail(input: {
  kind: 'thanks' | 'estimate', name: string, vehicle?: string, details?: string,
}) {
  const thanks = input.kind === 'thanks'
  const title = thanks ? 'We received your estimate request' : 'Your repair estimate'
  const vehicle = input.vehicle ? ' for your ' + input.vehicle : ''
  const closing = thanks ? 'You can reply to this email if you have questions or would like to add anything.' : 'Reply to this email or call us to discuss the repair and next steps.'
  const signature = 'The Car Craft team'
  const paragraphs = [
    'Hi ' + input.name + ',',
    thanks ? 'Thank you for sending your repair request' + vehicle + '. Our team will review the details and email your estimate.' : 'Here is our repair estimate' + vehicle + '.',
    ...(thanks ? [] : [input.details || '']),
    closing, signature
  ]
  const address = '8 South St, West Hartford, CT 06110'
  const hours = 'Monday–Friday, 8:30 AM–4:30 PM'
  const footer = [address, hours, '860-953-1966'].join('\n')
  const format = (value: string) => escape(value).replace(/\r?\n/g, '<br>')
  const details = thanks || !input.details ? '' : `
    <tr><td class="estimate" style="padding:0 7% 32px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
        <tr><td class="quote" bgcolor="#f2f5f7" align="left" style="padding:26px 30px;border-left:4px solid #d52b1e;font-size:18px;line-height:1.65;overflow-wrap:anywhere;word-break:break-word">
          ${format(input.details)}
        </td></tr>
      </table>
    </td></tr>`
  return {
    subject: title + ' | ' + shop,
    textContent: [shop, title, ...paragraphs, footer].join('\n\n'),
    htmlContent: `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
@media only screen and (max-width:620px) {
  .brand {padding:18px 5%!important}
  .brand img {width:125px!important}
  .location {font-size:13px!important}
  .intro {padding:34px 6% 22px!important}
  .intro h1 {font-size:26px!important}
  .intro p,.closing,.quote {font-size:17px!important}
  .estimate {padding:0 5% 24px!important}
  .quote {padding:18px 16px!important}
  .closing {padding:0 6% 36px!important}
}
</style></head>
<body style="margin:0;padding:0;background:#ffffff;color:#18212b;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="width:100%;font-family:Arial,Helvetica,sans-serif;color:#18212b">
  <tr><td class="brand" bgcolor="#18212b" style="padding:20px 6%;border-bottom:5px solid #d52b1e">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
      <tr><td valign="middle"><a href="https://carcraftautobodytowing.com/"><img width="200" style="display:block;border:0;height:auto;color:#fff" src="https://carcraftautobodytowing.com/assets/images/branding/carcraft-logo.png" alt="${escape(shop)}"></a></td>
      <td class="location" align="right" valign="middle" style="padding-left:10px;color:#ffffff;font-size:16px;line-height:1.5">
        <strong>8 South St</strong><br>West Hartford, CT 06110
      </td></tr>
    </table>
  </td></tr>
  <tr><td class="intro" align="center" style="padding:52px 7% 26px;text-align:center;overflow-wrap:anywhere;word-break:break-word">
    <h1 style="font-size:34px;line-height:1.22;margin:0 0 24px">${title}</h1>
    <p style="font-size:19px;line-height:1.65;margin:0">${format(paragraphs[0])}<br>${format(paragraphs[1])}</p>
  </td></tr>
  ${details}
  <tr><td class="closing" align="center" style="padding:0 7% 52px;text-align:center;font-size:18px;line-height:1.6">
    <p style="margin:0 0 26px">${format(closing)}</p>
    <table role="presentation" align="center" cellspacing="0" cellpadding="0" border="0" style="margin:0 auto">
      <tr><td align="center" bgcolor="#d52b1e" style="border-radius:32px;text-align:center">
        <a href="tel:8609531966" style="display:block;padding:17px 28px;color:#ffffff;text-decoration:none;font-size:17px;line-height:1.25;font-weight:bold">Call (860) 953-1966</a>
      </td></tr>
    </table>
    <p style="margin:26px 0 0;color:#495866;font-size:16px">${signature}</p>
  </td></tr>
  <tr><td align="center" bgcolor="#18212b" style="padding:26px 5%;text-align:center;color:#ffffff;font-size:15px;line-height:1.7">
    <a href="https://carcraftautobodytowing.com/" style="color:#ffffff;font-weight:bold;text-decoration:none">${escape(shop)}</a><br>${hours}
  </td></tr>
</table></body></html>`
  }
}
