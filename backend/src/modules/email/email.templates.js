/**
 * Modelos dos e-mails, no visual do MyFinance (papel creme e verde-cédula).
 * HTML com estilos inline e tabelas, que é o que os clientes de e-mail entendem.
 */

const escape = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const firstName = (name) => escape(String(name || '').trim().split(/\s+/)[0] || 'Olá');

const layout = ({ preheader, title, body, button, footnote }) => `<!doctype html>
<html lang="pt-BR">
<body style="margin:0;padding:0;background:#f3efe6;">
<span style="display:none;max-height:0;overflow:hidden;">${escape(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3efe6;padding:32px 16px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fbf9f4;border:1px solid #ddd6c7;border-radius:20px;">
<tr><td style="padding:28px 32px 0;font-family:Georgia,serif;font-size:22px;color:#0e3b2e;"><i>my</i>finance</td></tr>
<tr><td style="padding:20px 32px 0;font-family:Georgia,serif;font-size:30px;line-height:1.15;color:#1a1917;">${title}</td></tr>
<tr><td style="padding:16px 32px 0;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#5e5a52;">${body}</td></tr>
${
  button
    ? `<tr><td style="padding:28px 32px 0;"><a href="${escape(button.url)}" style="display:inline-block;background:#0e3b2e;color:#f3efe6;font-family:Arial,sans-serif;font-size:15px;font-weight:bold;text-decoration:none;padding:14px 26px;border-radius:12px;">${escape(button.label)}</a></td></tr>
<tr><td style="padding:16px 32px 0;font-family:Arial,sans-serif;font-size:12px;line-height:1.5;color:#8e887c;">Se o botão não abrir, copie este endereço no navegador:<br><span style="color:#1f5a45;word-break:break-all;">${escape(button.url)}</span></td></tr>`
    : ''
}
<tr><td style="padding:24px 32px 28px;font-family:Arial,sans-serif;font-size:12px;line-height:1.5;color:#8e887c;">${footnote}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

const verifyEmail = ({ name, url }) => ({
  subject: 'Confirme seu cadastro no MyFinance',
  html: layout({
    preheader: 'Falta só um clique para ativar sua conta.',
    title: 'Confirme seu cadastro',
    body: `${firstName(name)}, recebemos um pedido para criar uma conta no MyFinance com este e-mail. Para ativar a conta, confirme no botão abaixo.`,
    button: { label: 'Confirmar meu cadastro', url },
    footnote: 'O link vale por 24 horas. Se você não pediu esta conta, ignore este e-mail: sem a confirmação, ela não é ativada.',
  }),
  text: `${firstName(name)}, confirme seu cadastro no MyFinance abrindo este link (vale por 24 horas):\n${url}\n\nSe você não pediu esta conta, ignore este e-mail.`,
});

const changeEmail = ({ name, newEmail, url }) => ({
  subject: 'Confirme seu novo e-mail no MyFinance',
  html: layout({
    preheader: 'Confirme o endereço novo da sua conta.',
    title: 'Confirme seu novo e-mail',
    body: `${firstName(name)}, você pediu para trocar o e-mail da sua conta para ${newEmail}. Confirme no botão abaixo para passar a entrar com ele.`,
    button: { label: 'Confirmar novo e-mail', url },
    footnote: 'O link vale por 24 horas. Até a confirmação, o e-mail antigo continua sendo o seu login.',
  }),
  text: `${firstName(name)}, confirme o novo e-mail da sua conta MyFinance (${newEmail}) abrindo este link (vale por 24 horas):\n${url}`,
});

const resetPassword = ({ name, url }) => ({
  subject: 'Redefinir sua senha do MyFinance',
  html: layout({
    preheader: 'Crie uma senha nova para sua conta.',
    title: 'Redefinir senha',
    body: `${firstName(name)}, recebemos um pedido para trocar a senha da sua conta. Clique no botão para criar uma senha nova.`,
    button: { label: 'Criar senha nova', url },
    footnote: 'O link vale por 1 hora e só pode ser usado uma vez. Se você não pediu a troca, ignore este e-mail: sua senha continua a mesma.',
  }),
  text: `${firstName(name)}, para criar uma senha nova no MyFinance abra este link (vale por 1 hora):\n${url}\n\nSe você não pediu a troca, ignore este e-mail.`,
});

const money = (value) => Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const date = (iso) => iso.split('-').reverse().slice(0, 2).join('/');

const dueReminder = ({ name, items, url }) => {
  const total = items.reduce((sum, item) => sum + Number(item.amount), 0);
  const rows = items
    .map(
      (item) => `<tr>
<td style="padding:10px 0;border-top:1px solid #ddd6c7;font-family:Arial,sans-serif;font-size:14px;color:#1a1917;">${escape(item.description)}<br><span style="font-size:12px;color:#8e887c;">vence ${date(item.dueDate)}</span></td>
<td align="right" style="padding:10px 0;border-top:1px solid #ddd6c7;font-family:'Courier New',monospace;font-size:14px;color:#b5532f;">${money(item.amount)}</td>
</tr>`,
    )
    .join('');

  return {
    subject: items.length === 1 ? `Lembrete: ${items[0].description} vence em breve` : `Lembrete: ${items.length} contas vencem em breve`,
    html: layout({
      preheader: `${money(total)} a pagar nos próximos dias.`,
      title: 'Contas a vencer',
      body: `${firstName(name)}, estas contas vencem até amanhã:
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;">${rows}
<tr><td style="padding:12px 0 0;border-top:1px solid #c9c0ad;font-family:Arial,sans-serif;font-size:14px;font-weight:bold;color:#1a1917;">Total</td>
<td align="right" style="padding:12px 0 0;border-top:1px solid #c9c0ad;font-family:'Courier New',monospace;font-size:14px;font-weight:bold;color:#1a1917;">${money(total)}</td></tr></table>`,
      button: { label: 'Ver no MyFinance', url },
      footnote: 'Você recebe este lembrete porque ele está ligado no seu perfil. Para desligar, vá em Meu perfil › Notificações.',
    }),
    text: `${firstName(name)}, estas contas vencem até amanhã:\n${items
      .map((item) => `- ${item.description} (${date(item.dueDate)}): ${money(item.amount)}`)
      .join('\n')}\nTotal: ${money(total)}\n\n${url}`,
  };
};

module.exports = { verifyEmail, changeEmail, resetPassword, dueReminder };
