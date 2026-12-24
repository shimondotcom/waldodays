// The sign-in emails Supabase Auth sends (sign up, sign in, reset password), in
// every language. They live in the project's Auth settings, not in the code, so
// after changing one this prints the settings to save there:
//   node scripts/auth-emails.mjs > auth-emails.json
//   PATCH https://api.supabase.com/v1/projects/<ref>/config/auth with that file
//
// One template holds all the languages and picks by the account's `language`
// (user_metadata), which the website sets when you sign up or change it.
import { COLORS } from '../supabase/functions/_shared/emailLayout.js';
import { emailTranslator } from '../supabase/functions/_shared/emailTranslator.js';
import { LANGUAGES } from '../supabase/functions/_shared/translate.js';

const EMAILS = {
  confirmation: ({ t }) => ({
    subject: t('Finish signing up for Waldo'),
    title: t('Welcome to Waldo'),
    body: t('Tap the button to confirm your email address and you’re in. Then connect your calendar, or add where you are by hand.'),
    button: t('Finish signing up'),
    note: t('This link works once and expires in an hour. If you didn’t ask to join Waldo, you can ignore this email.'),
  }),
  magic_link: ({ t }) => ({
    subject: t('Your Waldo sign-in link'),
    title: t('Sign in to Waldo'),
    body: t('Tap the button to sign in. No password needed.'),
    button: t('Sign in'),
    note: t('This link works once and expires in an hour. If you didn’t ask to sign in, you can ignore this email.'),
  }),
  recovery: ({ t }) => ({
    subject: t('Reset your Waldo password'),
    title: t('Reset your password'),
    body: t('Tap the button to choose a new password.'),
    button: t('Choose a new password'),
    note: t('This link works once and expires in an hour. If you didn’t ask for this, you can ignore this email.'),
  }),
};

const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

const page = (language, { title, body, button, note }) => `<div lang="${language.code}" dir="${language.rtl ? 'rtl' : 'ltr'}" style="background:${COLORS.paper};padding:32px 16px 48px;font-family:${SANS};text-align:${language.rtl ? 'right' : 'left'};">
<div style="max-width:520px;margin:0 auto;">
<p style="margin:0 0 20px;padding:0 4px;"><img src="https://waldodays.com/waldo-logo.png" alt="Waldo" height="28" style="display:block;height:28px;width:auto;border:0;" /></p>
<div style="background:${COLORS.surface};border:1px solid ${COLORS.line};border-radius:20px;padding:36px 36px 28px;">
<h1 style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.2;font-weight:400;color:${COLORS.ink};">${title}</h1>
<p style="margin:0 0 24px;font-size:16px;line-height:1.65;color:${COLORS.body};">${body}</p>
<p style="margin:0 0 24px;"><a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:14px 28px;background:${COLORS.brand};color:#ffffff;font-size:15px;font-weight:600;line-height:1;text-decoration:none;border-radius:999px;">${button}</a></p>
<p style="margin:0;font-size:13px;line-height:1.6;color:${COLORS.muted};">${note}</p>
</div>
<p style="margin:20px 4px 0;font-size:12px;line-height:1.7;color:${COLORS.faint};">Ageless Industries, LLC &middot; <a href="https://waldodays.com/" style="color:${COLORS.muted};">waldodays.com</a></p>
</div></div>`;

// Go template syntax. English is the last branch: accounts with no language get it.
function pick(render) {
  const others = LANGUAGES.filter((l) => l.code !== 'en');
  const branches = others.map((l, i) => `{{ ${i ? 'else if' : 'if'} eq $language "${l.code}" }}${render(l)}`);
  return `{{ $language := "en" }}{{ if .Data.language }}{{ $language = .Data.language }}{{ end }}${branches.join('')}{{ else }}${render(LANGUAGES[0])}{{ end }}`;
}

const settings = {};
for (const [name, email] of Object.entries(EMAILS)) {
  settings[`mailer_subjects_${name}`] = pick((l) => email(emailTranslator(l.code)).subject);
  settings[`mailer_templates_${name}_content`] = pick((l) => page(l, email(emailTranslator(l.code))));
}
console.log(JSON.stringify(settings, null, 2));
