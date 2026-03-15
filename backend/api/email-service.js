import { Resend } from 'resend';

// Initialize Resend
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'noreply@hlomo.com';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'hello@hlomo.com';

/**
 * Send community invitation email
 */
export async function sendCommunityInvitation({ 
  toEmail, 
  communityName, 
  inviterName, 
  inviteLink 
}) {
  if (!resend) {
    console.warn('⚠️ Resend not configured - skipping email');
    return { success: false, error: 'Email service not configured' };
  }

  try {
    const { data, error } = await resend.emails.send({
      from: `Hlomo <${FROM_EMAIL}>`,
      to: [toEmail],
      subject: `${inviterName} invited you to join ${communityName} on Hlomo`,
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Join ${communityName} on Hlomo</title>
          </head>
          <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f9fafb;">
            <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f9fafb; padding: 40px 20px;">
              <tr>
                <td align="center">
                  <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 16px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                    
                    <!-- Header -->
                    <tr>
                      <td style="padding: 40px 40px 20px; text-align: center;">
                        <h1 style="margin: 0; color: #1A2B44; font-size: 28px; font-weight: 700;">You're Invited!</h1>
                      </td>
                    </tr>
                    
                    <!-- Body -->
                    <tr>
                      <td style="padding: 0 40px 40px;">
                        <p style="color: #4b5563; font-size: 16px; line-height: 24px; margin: 0 0 20px;">
                          <strong>${inviterName}</strong> has invited you to join <strong>${communityName}</strong> on Hlomo.
                        </p>
                        
                        <p style="color: #4b5563; font-size: 16px; line-height: 24px; margin: 0 0 30px;">
                          Hlomo is an AI-powered community platform that helps connect people meaningfully. Join to stay connected with your community!
                        </p>
                        
                        <!-- CTA Button -->
                        <table width="100%" cellpadding="0" cellspacing="0">
                          <tr>
                            <td align="center" style="padding: 20px 0;">
                              <a href="${inviteLink}" style="display: inline-block; padding: 16px 32px; background-color: #F97316; color: #ffffff; text-decoration: none; border-radius: 8px; font-size: 16px; font-weight: 600;">
                                Join ${communityName}
                              </a>
                            </td>
                          </tr>
                        </table>
                        
                        <p style="color: #6b7280; font-size: 14px; line-height: 20px; margin: 20px 0 0; text-align: center;">
                          Or copy this link: <br>
                          <a href="${inviteLink}" style="color: #F97316; word-break: break-all;">${inviteLink}</a>
                        </p>
                      </td>
                    </tr>
                    
                    <!-- Footer -->
                    <tr>
                      <td style="padding: 20px 40px; border-top: 1px solid #e5e7eb; text-align: center;">
                        <p style="color: #9ca3af; font-size: 12px; line-height: 18px; margin: 0;">
                          This invitation was sent by ${inviterName} via Hlomo<br>
                          <a href="https://hlomo.com" style="color: #F97316; text-decoration: none;">hlomo.com</a>
                        </p>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </body>
        </html>
      `,
      text: `
${inviterName} invited you to join ${communityName} on Hlomo

Hlomo is an AI-powered community platform that helps connect people meaningfully.

Click here to join: ${inviteLink}

This invitation was sent via Hlomo - hlomo.com
      `
    });

    if (error) {
      console.error('❌ Email send error:', error);
      return { success: false, error: error.message };
    }

    console.log('✅ Invitation email sent to:', toEmail);
    return { success: true, data };
  } catch (error) {
    console.error('❌ Failed to send invitation email:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Send admin notification email
 */
export async function sendAdminNotification({ 
  subject, 
  body, 
  data 
}) {
  if (!resend) {
    console.warn('⚠️ Resend not configured - skipping email');
    return { success: false, error: 'Email service not configured' };
  }

  try {
    const dataHtml = data ? `
      <div style="background-color: #f3f4f6; padding: 15px; border-radius: 6px; margin-top: 20px;">
        <pre style="margin: 0; overflow-x: auto;">${JSON.stringify(data, null, 2)}</pre>
      </div>
    ` : '';

    const { data: emailData, error } = await resend.emails.send({
      from: `Hlomo Admin <${FROM_EMAIL}>`,
      to: [ADMIN_EMAIL],
      subject: subject,
      html: `
        <!DOCTYPE html>
        <html>
          <body style="font-family: Arial, sans-serif; padding: 20px; background-color: #f9fafb;">
            <div style="max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 8px;">
              <h2 style="color: #1A2B44; margin-bottom: 20px;">${subject}</h2>
              <p style="color: #4b5563; line-height: 1.6;">${body}</p>
              ${dataHtml}
              <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
              <p style="color: #9ca3af; font-size: 12px;">
                Sent from Hlomo Admin System<br>
                <a href="https://hlomo.com" style="color: #F97316;">hlomo.com</a>
              </p>
            </div>
          </body>
        </html>
      `
    });

    if (error) {
      console.error('❌ Admin email error:', error);
      return { success: false, error: error.message };
    }

    console.log('✅ Admin notification sent');
    return { success: true, data: emailData };
  } catch (error) {
    console.error('❌ Failed to send admin notification:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Send welcome email to new user
 */
export async function sendWelcomeEmail({ 
  toEmail, 
  userName 
}) {
  if (!resend) {
    console.warn('⚠️ Resend not configured - skipping email');
    return { success: false, error: 'Email service not configured' };
  }

  try {
    const { data, error } = await resend.emails.send({
      from: `Hlomo <${FROM_EMAIL}>`,
      to: [toEmail],
      subject: 'Welcome to Hlomo! 🎉',
      html: `
        <!DOCTYPE html>
        <html>
          <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; margin: 0; padding: 40px 20px; background-color: #f9fafb;">
            <div style="max-width: 600px; margin: 0 auto; background-color: white; padding: 40px; border-radius: 16px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
              <h1 style="color: #1A2B44; margin-bottom: 20px;">Welcome to Hlomo, ${userName}! 🎉</h1>
              
              <p style="color: #4b5563; font-size: 16px; line-height: 24px;">
                Thank you for joining Hlomo, your AI-powered community connection platform.
              </p>
              
              <p style="color: #4b5563; font-size: 16px; line-height: 24px;">
                Here's what you can do next:
              </p>
              
              <ul style="color: #4b5563; font-size: 16px; line-height: 28px;">
                <li>Create your first community</li>
                <li>Invite members to join</li>
                <li>Connect your WhatsApp group for AI-powered insights</li>
                <li>Start building meaningful connections</li>
              </ul>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="https://hlomo.com/dashboard.html" style="display: inline-block; padding: 16px 32px; background-color: #F97316; color: white; text-decoration: none; border-radius: 8px; font-weight: 600;">
                  Go to Dashboard
                </a>
              </div>
              
              <p style="color: #6b7280; font-size: 14px; line-height: 20px; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                Need help? Reply to this email or visit our <a href="https://hlomo.com/contact.html" style="color: #F97316;">contact page</a>.
              </p>
            </div>
          </body>
        </html>
      `
    });

    if (error) {
      console.error('❌ Welcome email error:', error);
      return { success: false, error: error.message };
    }

    console.log('✅ Welcome email sent to:', toEmail);
    return { success: true, data };
  } catch (error) {
    console.error('❌ Failed to send welcome email:', error);
    return { success: false, error: error.message };
  }
}

export default {
  sendCommunityInvitation,
  sendAdminNotification,
  sendWelcomeEmail
};
