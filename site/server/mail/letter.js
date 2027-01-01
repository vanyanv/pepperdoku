// The sign-in email, in Pepper's own design.

const esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const INK = '#0f0d0e',
  FACE = "Anybody,'Arial Black','Helvetica Neue',Arial,sans-serif",
  TEXT = "Anybody,'Helvetica Neue',Arial,sans-serif";

/** The email for one code. Tables and inline styles, because mail apps drop most else. The code is one piece of text, so it copies whole. */
export function letter({ code, minutes, site }) {
  const time = `${minutes} minute${minutes === 1 ? '' : 's'}`,
    host = site.replace(/^https:\/\//, '');
  const row = (style, inside, cls = '') =>
    `<tr><td align="left"${cls && ` class="${cls}"`} style="${style}">${inside}</td></tr>`;
  return {
    subject: `${code} is your PepperDoku code`,
    text: `Pepper brought your code:\n\n${code}\n\nType it on the sign-in screen. It works for ${time}.\n\nDidn't ask for this? You can ignore this email. Nobody gets in without the digits.\n\nPepperDoku\n${site}\n`,
    html: `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>Your PepperDoku code</title>
<style>:root{color-scheme:light dark;supported-color-schemes:light dark}@media (prefers-color-scheme:dark){.out{background:#000000!important}.soft{color:#c9c4c5!important}}[data-ogsc] .soft{color:#c9c4c5!important}@media (max-width:360px){.code{font-size:44px!important;letter-spacing:2px!important}}</style><!--[if mso]><style>td,div,a{font-family:Arial,sans-serif!important}</style><![endif]--></head>
<body class="out" style="margin:0;padding:0;background:#ffffff">
<div style="display:none;max-height:0;overflow:hidden">It works for ${time}.</div>
<table role="presentation" class="out" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff"><tr><td align="center" style="padding:12px 12px 28px">
<!--[if mso]><table width="560" align="center"><tr><td><![endif]--><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${INK};border:5px solid ${INK}">
${row(`background:#4f7dff;font:900 40px/1.2 ${FACE};color:${INK}`, `<img src="${site}/mail/code.jpg" width="550" alt="You’ve got mail" style="display:block;width:100%;height:auto;border:0">`)}
${row(`background:#ffffff;border-top:5px solid ${INK};padding:16px 8px 14px;text-align:center`, `<div class="code" style="font:900 52px/1.1 ${FACE};letter-spacing:4px;color:${INK};white-space:nowrap">${esc(code)}</div>`)}
${row(`background:${INK};padding:18px 18px 4px;font:900 34px/1.05 ${FACE};color:#ffffff`, 'Six digits, by cat')}
${row(`background:${INK};padding:4px 18px 20px;font:600 17px/1.45 ${TEXT};color:#ffffff`, `Type them on the sign-in screen. They work for ${time}.`)}
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">${row(`padding:16px 6px 0;font:500 15px/1.5 ${TEXT};color:#4c4648`, `Didn’t ask for this? You can ignore this email. Nobody gets in without the digits.<br><a href="${site}" style="color:inherit">${host}</a>`, 'soft')}</table><!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`,
  };
}
