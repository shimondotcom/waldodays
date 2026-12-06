// One-click unsubscribe from the weekly "share your week" reminder (the link
// in the email, see _shared/reminderToken.ts). No sign-in needed.
// Body: { u: users.id, t: token } -> { success: true }
import { getServiceClient, serve } from '../_shared/compat.ts';
import { checkReminderToken } from '../_shared/reminderToken.ts';

serve(async (req) => {
  try {
    const { u, t } = await req.json().catch(() => ({}));
    if (typeof u !== 'string' || typeof t !== 'string' || !(await checkReminderToken(u, t))) {
      return Response.json({ error: 'This unsubscribe link is not valid. Try the link from the email again.' }, { status: 400 });
    }
    const { error } = await getServiceClient().from('users').update({ weekly_reminder: false }).eq('id', u);
    if (error) throw error;
    return Response.json({ success: true });
  } catch (error) {
    console.error('[unsubscribeReminder]', (error as Error).message);
    return Response.json({ error: 'Something went wrong on our side. Please try the link again in a minute.' }, { status: 500 });
  }
});
