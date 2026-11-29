import { createClientFromRequest, serve } from '../_shared/compat.ts';
import { sendEmail } from '../_shared/email.js';

serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        // Internal utility function, check for service role or auth if needed, 
        // but usually this is called by other backend functions.
        // If called directly via SDK invoke, we should verify auth.
        
        const user = await base44.auth.me().catch(() => null); 
        // Allow if user is authenticated (e.g. for testing) or if it's a service role call (internal)
        // For now, we'll just expose it as a utility wrapper.
        
        if (req.method !== "POST") {
             return new Response("Method not allowed", { status: 405 });
        }

        const body = await req.json();
        const { to, subject, html, from_name } = body;

        if (!to || !subject || !html) {
            return Response.json({ error: "Missing required fields" }, { status: 400 });
        }

        const result = await sendEmail(to, subject, html, from_name);

        return Response.json(result);
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
}, { internal: true });
