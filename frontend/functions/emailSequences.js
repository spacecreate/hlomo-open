/**
 * hlomo Communication Sequences (V2)
 * Tone: Warm, Sovereign, Human, "Velvet Rope"
 */

const { onRequest } = require('firebase-functions/v2/https');
const { onCall } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');
const { defineSecret } = require('firebase-functions/params');

const resendApiKey = defineSecret('RESEND_API_KEY');

// ============================================
// 1. THE WAITLIST WELCOME ("The Lobby")
// ============================================
exports.sendWaitlistWelcome = onRequest(async (request, response) => {
    // Enable CORS
    response.set('Access-Control-Allow-Origin', '*');
    response.set('Access-Control-Allow-Methods', 'POST');
    response.set('Access-Control-Allow-Headers', 'Content-Type');
    
    if (request.method === 'OPTIONS') {
        response.status(204).send('');
        return;
    }

    try {
        const { email, name } = request.body;
        const firstName = name ? name.split(' ')[0] : 'there';

        const emailHtml = `
<!DOCTYPE html>
<html>
<head>
    <style>
        body { font-family: 'Georgia', serif; line-height: 1.8; color: #2C2C2C; background: #FAFAFA; }
        .container { max-width: 600px; margin: 40px auto; background: white; }
        .header { background: linear-gradient(135deg, #1A2B44 0%, #2D3E56 100%); color: white; padding: 50px 40px; text-align: center; }
        .header h1 { margin: 0; font-size: 32px; font-weight: 300; letter-spacing: 1px; }
        .header p { margin: 15px 0 0 0; opacity: 0.9; font-size: 16px; font-style: italic; }
        .content { padding: 50px 40px; }
        .content p { margin: 0 0 20px 0; font-size: 16px; }
        .highlight { background: #FEF3E2; border-left: 4px solid #F97316; padding: 25px; margin: 30px 0; }
        .highlight h3 { margin: 0 0 15px 0; color: #F97316; font-size: 18px; }
        .highlight ul { margin: 10px 0; padding-left: 20px; }
        .highlight li { margin: 8px 0; }
        .cta-box { background: #F9FAFB; padding: 25px; text-align: center; margin: 30px 0; border-radius: 8px; }
        .cta-box p { margin: 0 0 10px 0; font-size: 15px; color: #6B7280; }
        .cta-box strong { font-size: 17px; color: #1A2B44; }
        .footer { background: #1A2B44; color: #B8C5D6; padding: 40px; text-align: center; font-size: 14px; }
        .footer .signature { font-size: 16px; margin-bottom: 10px; color: white; }
        .footer .tagline { font-style: italic; opacity: 0.8; margin-top: 5px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Welcome to the Lobby</h1>
            <p>You're on the list 📋</p>
        </div>
        
        <div class="content">
            <p>Hi ${firstName},</p>
            
            <p>Welcome to <strong>hlomo</strong>.</p>
            
            <p>You have officially secured your spot in the queue.</p>
            
            <p>We are currently onboarding communities in specific "waves" to ensure every single Pilot receives the architectural support they need. We aren't building fast, breakable software; we are building <em>sovereign digital homes</em>, and that takes care.</p>
            
            <div class="highlight">
                <h3>What happens now?</h3>
                <ul>
                    <li><strong>You are in the system.</strong> We review the waitlist weekly.</li>
                    <li><strong>When a spot opens:</strong> You will receive an email unlocking your ability to create a Community.</li>
                    <li><strong>In the meantime:</strong> Keep an eye on your inbox. We share updates on our "Resident Intelligence" (Steward & Harmony) and the architecture of belonging.</li>
                </ul>
            </div>
            
            <div class="cta-box">
                <p>If you have a specific community ready to migrate (e.g., a school, NGO, or support group) and need to skip the line, reply to this email with <strong>"PILOT READY"</strong> and tell us a bit about it.</p>
            </div>
            
            <p>Glad you're here.</p>
            
            <p>Warmly,<br>
            <strong>Tracy & The hlomo Team</strong><br>
            <em>Building Sovereign Community Infrastructure</em></p>
        </div>
        
        <div class="footer">
            <div class="signature">hlomo</div>
            <div class="tagline">Resident Intelligence for Communities</div>
            <p style="margin-top: 20px; font-size: 13px;">
                <a href="https://hlomo.com" style="color: #F97316; text-decoration: none;">hlomo.com</a> | 
                <a href="https://hlomo.com/our-story.html" style="color: #B8C5D6; text-decoration: none;">Our Story</a>
            </p>
        </div>
    </div>
</body>
</html>`;

        const emailText = `
Hi ${firstName},

Welcome to hlomo.

You have officially secured your spot in the queue.

We are currently onboarding communities in specific "waves" to ensure every single Pilot receives the architectural support they need. We aren't building fast, breakable software; we are building sovereign digital homes, and that takes care.

What happens now?
• You are in the system. We review the waitlist weekly.
• When a spot opens: You will receive an email unlocking your ability to create a Community.
• In the meantime: Keep an eye on your inbox. We share updates on our "Resident Intelligence" (Steward & Harmony) and the architecture of belonging.

If you have a specific community ready to migrate (e.g., a school, NGO, or support group) and need to skip the line, reply to this email with "PILOT READY" and tell us a bit about it.

Glad you're here.

Warmly,
Tracy & The hlomo Team
Building Sovereign Community Infrastructure

---
hlomo | Resident Intelligence for Communities
https://hlomo.com
`;

        const resendResponse = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                from: 'Tracy @ hlomo <noreply@hlomo.com>',
                reply_to: 'hello@hlomo.com',
                to: [email],
                subject: 'Welcome to the Lobby (You\'re on the list) 📋',
                html: emailHtml,
                text: emailText
            })
        });

        if (!resendResponse.ok) {
            const errorText = await resendResponse.text();
            console.error('Resend API error:', errorText);
            throw new Error('Failed to send email');
        }

        response.json({ success: true, message: 'Waitlist welcome email sent' });
        
    } catch (error) {
        console.error('Error sending waitlist welcome:', error);
        response.status(500).json({ error: 'Failed to send email' });
    }
});

// ============================================
// 2. THE INVITATION ACCEPTANCE ("The Keys")
// ============================================
// This is called from inviteMembers.js acceptInvite function
// Already implemented with welcome email

// ============================================
// 3. THE GENERAL ENQUIRY ("The Front Desk")
// ============================================
exports.sendContactAutoReply = onCall(
    { secrets: [resendApiKey] },
    async (request) => {
        const { email, name, subject: originalSubject, message } = request.data;
        const firstName = name ? name.split(' ')[0] : 'there';

        const emailHtml = `
<!DOCTYPE html>
<html>
<head>
    <style>
        body { font-family: 'Georgia', serif; line-height: 1.8; color: #2C2C2C; background: #FAFAFA; }
        .container { max-width: 600px; margin: 40px auto; background: white; }
        .header { background: linear-gradient(135deg, #1A2B44 0%, #2D3E56 100%); color: white; padding: 50px 40px; text-align: center; }
        .header h1 { margin: 0; font-size: 32px; font-weight: 300; letter-spacing: 1px; }
        .header p { margin: 15px 0 0 0; opacity: 0.9; font-size: 16px; }
        .content { padding: 50px 40px; }
        .content p { margin: 0 0 20px 0; font-size: 16px; }
        .info-box { background: #EFF6FF; border-left: 4px solid #3B82F6; padding: 25px; margin: 30px 0; }
        .info-box ul { margin: 10px 0; padding-left: 20px; }
        .info-box li { margin: 8px 0; }
        .footer { background: #1A2B44; color: #B8C5D6; padding: 40px; text-align: center; font-size: 14px; }
        .footer .signature { font-size: 16px; margin-bottom: 5px; color: white; }
        .footer .title { font-size: 13px; opacity: 0.8; margin-bottom: 15px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>We got it.</h1>
            <p>Hello from hlomo 👋</p>
        </div>
        
        <div class="content">
            <p>Hi ${firstName},</p>
            
            <p>Thanks for reaching out to hlomo.</p>
            
            <p>We have received your message. Since we are a small team deep in our "Building Phase" (deploying our Sovereign Pilots), our human response time might be a little slower than usual.</p>
            
            <div class="info-box">
                <ul style="list-style: none; padding: 0;">
                    <li><strong>If this is about a Pilot:</strong> We are reviewing these priority requests daily.</li>
                    <li><strong>If this is a technical issue:</strong> Our team (V) has been alerted.</li>
                    <li><strong>If this is a general query:</strong> We will get back to you as soon as we come up for air.</li>
                </ul>
            </div>
            
            <p>In the meantime, you can learn more about our philosophy of Resident Intelligence on our <a href="https://hlomo.com/our-story.html" style="color: #F97316; text-decoration: none;">website</a>.</p>
            
            <p>Speak soon,</p>
            
            <p><strong>Tracy</strong><br>
            <em>Founder, hlomo</em></p>
        </div>
        
        <div class="footer">
            <div class="signature">hlomo</div>
            <div class="title">Resident Intelligence for Communities</div>
            <p style="margin-top: 20px; font-size: 13px;">
                <a href="https://hlomo.com" style="color: #F97316; text-decoration: none;">hlomo.com</a>
            </p>
        </div>
    </div>
</body>
</html>`;

        const emailText = `
Hi ${firstName},

Thanks for reaching out to hlomo.

We have received your message. Since we are a small team deep in our "Building Phase" (deploying our Sovereign Pilots), our human response time might be a little slower than usual.

• If this is about a Pilot: We are reviewing these priority requests daily.
• If this is a technical issue: Our team (V) has been alerted.
• If this is a general query: We will get back to you as soon as we come up for air.

In the meantime, you can learn more about our philosophy of Resident Intelligence on our website: https://hlomo.com/our-story.html

Speak soon,

Tracy
Founder, hlomo

---
hlomo | Resident Intelligence for Communities
https://hlomo.com
`;

        try {
            // Send auto-reply to user
            const resendResponse = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${resendApiKey.value()}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    from: 'Tracy @ hlomo <noreply@hlomo.com>',
                    reply_to: 'hello@hlomo.com',
                    to: [email],
                    subject: 'We got it. (Hello from hlomo) 👋',
                    html: emailHtml,
                    text: emailText
                })
            });

            if (!resendResponse.ok) {
                const errorData = await resendResponse.json();
                console.error('Resend API error:', errorData);
                throw new Error(`Failed to send auto-reply: ${errorData.message || 'Unknown error'}`);
            }

            // Send notification to Tracy
            await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${resendApiKey.value()}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    from: 'hlomo Contact Form <noreply@hlomo.com>',
                    to: ['hello@hlomo.com'],
                    subject: `New Contact Form: ${originalSubject || 'General Enquiry'}`,
                    html: `
                        <h2>New Contact Form Submission</h2>
                        <p><strong>From:</strong> ${name} (${email})</p>
                        <p><strong>Subject:</strong> ${originalSubject || 'N/A'}</p>
                        <p><strong>Message:</strong></p>
                        <p style="white-space: pre-wrap;">${message}</p>
                        <hr>
                        <p style="font-size: 12px; color: #666;">Auto-reply sent to user.</p>
                    `
                })
            });

            return { success: true, message: 'Auto-reply sent successfully' };

        } catch (error) {
            console.error('Error sending contact auto-reply:', error);
            throw new Error(error.message || 'Failed to send auto-reply');
        }
    }
);
