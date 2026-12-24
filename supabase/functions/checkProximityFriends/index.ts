import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { sendEmail, SITE_URL } from '../_shared/email.js';
import { proximityEmail } from '../_shared/emailTemplates.js';
import { contactTranslator } from '../_shared/emailTranslator.js';

serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json();
    const { data } = payload;

    if (!data || !data.city || !data.country_code) {
      return Response.json({ message: 'No location data, skipping' });
    }

    if (data.proximity_notified) {
      return Response.json({ message: 'Already notified, skipping' });
    }

    const today = new Date().toISOString().split('T')[0];

    // Only process current/active locations
    if (data.end_date < today || data.start_date > today) {
      return Response.json({ message: 'Not a current location, skipping' });
    }

    const userId = data.created_by_id;
    const city = data.city;
    const country = data.country;
    const countryCode = data.country_code;

    // Get triggering user
    let user;
    try {
      const userResults = await base44.asServiceRole.entities.User.filter({ id: userId });
      if (!userResults.length) return Response.json({ message: 'User not found, skipping' });
      user = userResults[0];
    } catch (e) {
      return Response.json({ message: 'User lookup failed, skipping', detail: e.message });
    }

    // Get connections in both directions
    const outgoing = await base44.asServiceRole.entities.Connection.filter({ user_id: userId });
    const incoming = await base44.asServiceRole.entities.Connection.filter({ connected_user_id: userId });

    // Adding someone shares your location with them, not theirs with you, so
    // each person only hears about people who added them.
    const sharingWithThem = new Set(outgoing.map((c) => c.connected_user_id));
    const sharingWithUser = new Set(incoming.map((c) => c.user_id));

    // Map: connectedUserId -> { email, name }
    const connectedUsers = new Map();

    for (const conn of outgoing) {
      if (conn.connected_user_id) {
        connectedUsers.set(conn.connected_user_id, {
          email: conn.connected_user_email,
          name: conn.connected_user_name || conn.first_name || conn.connected_user_email
        });
      }
    }
    for (const conn of incoming) {
      if (conn.user_id && !connectedUsers.has(conn.user_id)) {
        connectedUsers.set(conn.user_id, { email: null, name: null });
      }
    }

    if (connectedUsers.size === 0) {
      return Response.json({ message: 'No connected users, skipping' });
    }

    let notifiedCount = 0;

    for (const [connUserId, connInfo] of connectedUsers) {
      // Check if this connection has an active event in the same city
      const theirEvents = await base44.asServiceRole.entities.LocationEvent.filter({ created_by_id: connUserId });

      const match = theirEvents.find(e =>
        e.city === city &&
        e.country_code === countryCode &&
        e.start_date <= today &&
        e.end_date >= today &&
        e.visibility !== 'private'
      );

      if (!match) continue;

      // Resolve connection's user details if missing
      let connEmail = connInfo.email;
      let connName = connInfo.name;

      const connUserRes = await base44.asServiceRole.entities.User.filter({ id: connUserId });
      if (!connEmail || !connName) {
        if (!connUserRes.length) continue;
        connEmail = connUserRes[0].email;
        connName = connUserRes[0].full_name;
      }

      const userName = user.display_name || user.full_name || user.email;
      const send = (to: string, recipientName: string, otherName: string, recipient: { language?: string } | undefined) => {
        const translator = contactTranslator(recipient, user);
        const { subject, html, preheader } = proximityEmail({
          recipientName, otherName, city, country: translator.countryName(countryCode, country), siteUrl: SITE_URL, translator,
        });
        return sendEmail(to, subject, html, 'Waldo', {
          translator,
          preheader,
          reason: translator.t("You're getting this because you and a connection shared the same city on Waldo."),
        });
      };

      if (sharingWithUser.has(connUserId)) await send(user.email, userName, connName, user);
      if (sharingWithThem.has(connUserId)) await send(connEmail, connName, userName, connUserRes[0]);

      notifiedCount++;
      console.log(`Proximity alert sent: ${userName} + ${connName} in ${city}`);
    }

    // Mark location event as notified to prevent duplicates
    if (notifiedCount > 0) {
      await base44.asServiceRole.entities.LocationEvent.update(data.id, {
        proximity_notified: true
      });
    }

    return Response.json({ message: 'Done', notifiedCount });

  } catch (error) {
    console.error('checkProximityFriends error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}, { internal: true });
