const { email: config, isTest } = require('../../config/env');

/**
 * Envio de e-mails.
 * - Com BREVO_API_KEY: envia de verdade pela API HTTP do Brevo.
 * - Nos testes: guarda na caixa de saída em memória (outbox) para os testes lerem.
 * - Em desenvolvimento sem chave: mostra o e-mail no terminal, com o link.
 */
const outbox = [];

const driver = () => {
  if (config.apiKey && config.from) return 'brevo';
  return isTest ? 'memory' : 'console';
};

const canDeliver = () => driver() === 'brevo';

/**
 * A confirmação de cadastro só é exigida quando o e-mail consegue chegar.
 * EMAIL_VERIFICATION=required força (usado nos testes), =off desliga.
 */
const verificationRequired = () => {
  const mode = process.env.EMAIL_VERIFICATION;
  if (mode === 'required') return true;
  if (mode === 'off') return false;
  return canDeliver();
};

const sendWithBrevo = async ({ to, subject, html, text }) => {
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': config.apiKey, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { email: config.from, name: config.fromName },
      to: [{ email: to.email, name: to.name }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Brevo respondeu ${response.status}: ${detail.slice(0, 200)}`);
  }
};

/** Nunca derruba a requisição: um e-mail que falha vira log, não erro 500. */
const send = async (message) => {
  try {
    switch (driver()) {
      case 'brevo':
        await sendWithBrevo(message);
        break;
      case 'memory':
        outbox.push(message);
        break;
      default:
        console.log(`\n[e-mail] Para: ${message.to.email}\n[e-mail] Assunto: ${message.subject}\n${message.text}\n`);
    }
    return true;
  } catch (err) {
    console.error('Falha ao enviar e-mail:', err.message);
    return false;
  }
};

if (!isTest && !canDeliver()) {
  console.warn('E-mail sem BREVO_API_KEY/EMAIL_FROM: os e-mails aparecem só no terminal e o cadastro não exige confirmação.');
}

module.exports = { send, outbox, canDeliver, verificationRequired };
