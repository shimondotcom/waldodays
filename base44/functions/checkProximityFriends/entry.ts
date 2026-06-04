import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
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

      if (!connEmail || !connName) {
        const connUserRes = await base44.asServiceRole.entities.User.filter({ id: connUserId });
        if (!connUserRes.length) continue;
        connEmail = connUserRes[0].email;
        connName = connUserRes[0].full_name;
      }

      const buildEmail = (recipientName, otherName) => `
        <div style="font-family: -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 24px; background: #ffffff;">
          <div style="text-align: center; margin-bottom: 28px;">
            <img src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/692849a292f36c965c3b4f87/9f645c128_Transparent.png" alt="Waldo" style="height: 36px;" />
          </div>
          <div style="text-align: center; font-size: 48px; margin-bottom: 16px;">📍</div>
          <h2 style="color: #111; text-align: center; font-size: 22px; margin-bottom: 10px;">
            You're both in ${city}!
          </h2>
          <p style="color: #555; text-align: center; font-size: 15px; line-height: 1.6; margin-bottom: 12px;">
            Hey ${recipientName}, you and <strong>${otherName}</strong> are both in <strong>${city}, ${country}</strong> right now.
          </p>
          <p style="color: #555; text-align: center; font-size: 15px; margin-bottom: 36px;">
            Why not reach out and grab a coffee? ☕
          </p>
          <div style="text-align: center; padding-top: 24px; border-top: 1px solid #eee;">
            <p style="color: #aaa; font-size: 12px; margin: 0;">— Waldo · <a href="https://waldo.community" style="color: #aaa;">waldo.community</a></p>
          </div>
        </div>
      `;

      // Notify both users
      await base44.asServiceRole.integrations.Core.SendEmail({
        to: user.email,
        subject: `You and ${connName} are both in ${city}! 🌍`,
        body: buildEmail(user.full_name, connName)
      });

      await base44.asServiceRole.integrations.Core.SendEmail({
        to: connEmail,
        subject: `You and ${user.full_name} are both in ${city}! 🌍`,
        body: buildEmail(connName, user.full_name)
      });

      notifiedCount++;
      console.log(`Proximity alert sent: ${user.full_name} + ${connName} in ${city}`);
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
});