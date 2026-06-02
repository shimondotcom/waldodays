import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import Stripe from 'npm:stripe@14';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    
    // Verify admin access (this will be run as a scheduled task)
    const user = await base44.auth.me();
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized - Admin access required' }, { status: 403 });
    }

    const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY'));
    const now = Math.floor(Date.now() / 1000);
    
    // Get all users with expired trials
    const allUsers = await base44.asServiceRole.entities.User.filter({});
    let reducedCount = 0;
    const results = [];

    for (const user of allUsers) {
      try {
        // Check if user has a Stripe subscription
        const customers = await stripe.customers.list({ email: user.email, limit: 1 });
        if (customers.data.length === 0) continue;

        const customerId = customers.data[0].id;
        const subscriptions = await stripe.subscriptions.list({
          customer: customerId,
          limit: 1,
        });

        if (subscriptions.data.length === 0) continue;

        const sub = subscriptions.data[0];
        
        // Check if trial expired and user didn't convert
        const trialExpired = sub.trial_end && sub.trial_end < now && sub.status !== 'active';
        
        if (trialExpired) {
          // Get user's connections sorted by created_date
          const connections = await base44.asServiceRole.entities.Connection.filter({
            user_id: user.id
          }, 'created_date');

          // Keep only the first 5 connections
          if (connections.length > 5) {
            const connectionsToDelete = connections.slice(5);
            
            for (const conn of connectionsToDelete) {
              await base44.asServiceRole.entities.Connection.delete(conn.id);
            }
            
            reducedCount++;
            results.push({
              user_id: user.id,
              user_email: user.email,
              connections_before: connections.length,
              connections_after: 5,
              deleted: connectionsToDelete.length
            });
            
            console.log(`Reduced connections for ${user.email} from ${connections.length} to 5`);
          }
        }
      } catch (error) {
        console.error(`Error processing user ${user.email}:`, error.message);
      }
    }

    return Response.json({
      success: true,
      users_processed: allUsers.length,
      users_reduced: reducedCount,
      details: results
    });

  } catch (error) {
    console.error('Trial reduction error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});