import { invitationContent, PROSPECTOR_INTRO, PROSPECTOR_GENESIS, PROSPECTOR_SCALE } from "../../lib/invitationContent.js";

const escape = (value) => String(value ?? "").replace(/[&<>"']/g, char =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

// Keep the unique invitation link in the CTA, not in remote image URLs.
export function buildInvitationEmail(invite, invitationLink, clientUrl) {
  const link = String(invitationLink);
  const base = new URL(clientUrl);
  const content = invitationContent(invite.recipientRole);
  const imageUrl = new URL("/rink/invitation-" + content.image + ".jpg", base).href;
  const brandUrl = new URL("/rink/prospector-64.png", base).href;
  const supportUrl = new URL("/contact", base).href;
  const pricingUrl = new URL("/pricing", base).href;
  const youth = invite.recipientRole === "YOUTH_PLAYER";
  const trustMessage = "If you are unsure about this invitation, you do not need to click any email link. Type hockeycards.online or unitedsportsprospects.com directly into your browser, or search Google for United Sports Prospects. The personal invitation button is needed to connect this invitation to your account.";
  const role = content.label === "The Prospector" ? "" : content.label;
  const sender = escape(invite.inviterName);
  const player = escape(invite.playerName);
  const subject = role ? content.headline + " | The Prospector" : "You're invited | The Prospector";
  const text = [
    "THE PROSPECTOR — YOUR PLAYER. YOUR PLAY.",
    content.headline,
    content.tagline,
    invite.inviterName + (youth ? " invited you, as the parent or legal guardian, to The Prospector for your young athlete " : " invited you to The Prospector for ") + invite.playerName + ".",
    "What is The Prospector? " + PROSPECTOR_INTRO,
    PROSPECTOR_SCALE.players + " | " + PROSPECTOR_SCALE.countries,
    PROSPECTOR_GENESIS,
    role ? "Suggested membership: " + role + (youth ? ". A parent or legal guardian must use a Family Hub." : ". You can choose another account type during signup.") : "",
    content.benefitTitle + " " + content.description,
    content.cta + ": " + link,
    "New members must start a 14-day free trial before accepting an invitation. Plans renew monthly unless canceled before the trial ends. Pricing: " + pricingUrl,
    "Use the email address that received this invitation. A parent or legal guardian must manage any player under 19. Contributor recognition is subject to player verification and consent.",
    trustMessage,
    "Your invitation expires in 14 days. No account or subscription has been created for you. If you're not interested, you can simply decline by ignoring this email. To request no further invitations, contact us: " + supportUrl,
    "United Sports Prospects | " + base.origin,
  ].filter(Boolean).join("\n\n");
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(subject)}</title></head>
<body style="margin:0;padding:0;background:#e8eef3;color:#e7eff5;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e8eef3;"><tr><td align="center" style="padding:20px 8px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#101f2e;border-radius:14px;overflow:hidden;">
<tr><td style="padding:22px 28px;background:#0b1724;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td><img src="${escape(brandUrl)}" width="44" height="44" alt="" style="display:block;border:0;"></td><td style="padding-left:12px;font-size:15px;font-weight:bold;letter-spacing:2px;color:#d2e8f5;">THE PROSPECTOR</td></tr></table>
</td></tr>
<tr><td><img src="${escape(imageUrl)}" width="600" alt="${escape(content.imageAlt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;"></td></tr>
<tr><td style="padding:30px 28px 10px;">
<p style="margin:0 0 8px;font-size:12px;letter-spacing:2px;font-weight:bold;color:#91e3ba;">YOU’RE INVITED &nbsp; • &nbsp; THE PROSPECTOR</p>
<h1 style="margin:0 0 10px;font-size:38px;line-height:1.04;color:#ffffff;">${escape(content.headline)}</h1>
<p style="font-size:19px;font-weight:bold;margin:0 0 18px;color:#b9e9d2;">${escape(content.tagline)}</p>
<p style="font-size:17px;line-height:1.6;margin:0;color:#e7eff5;"><strong>${sender}</strong> invited you ${youth ? "as the parent or legal guardian " : ""}to The Prospector for <strong>${player}</strong>.</p>
</td></tr>
<tr><td style="padding:20px 28px 8px;">
<h2 style="font-size:21px;margin:0 0 9px;color:#ffffff;">What is The Prospector?</h2>
<p style="font-size:15px;line-height:1.6;margin:0 0 17px;color:#d4e2ed;">${escape(PROSPECTOR_INTRO)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#142c3a;border-top:1px solid #35536a;border-bottom:1px solid #35536a;"><tr>
<td width="50%" style="padding:14px 12px;border-right:1px solid #35536a;"><strong style="display:block;font-size:21px;color:#91e3ba;">260,000+</strong><span style="color:#d4e2ed;font-size:12px;">PLAYER PROFILES</span></td>
<td width="50%" style="padding:14px 12px;"><strong style="display:block;font-size:21px;color:#91e3ba;">110</strong><span style="color:#d4e2ed;font-size:12px;">COUNTRIES</span></td>
</tr></table>
<p style="font-size:14px;line-height:1.55;margin:15px 0 0;color:#d4e2ed;">${escape(PROSPECTOR_GENESIS)}</p>
</td></tr>
${role ? `<tr><td style="padding:10px 28px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#20384b;border:1px solid #3c566c;border-radius:8px;"><tr><td style="padding:16px;"><p style="font-size:12px;color:#b7d1e0;margin:0 0 6px;">SUGGESTED MEMBERSHIP</p><p style="font-weight:bold;color:#ffffff;font-size:19px;margin:0;">${escape(role)}</p><p style="font-size:13px;color:#d0dfea;margin:7px 0 0;">${youth ? 'A parent or legal guardian must use a Family Hub.' : "Choose the membership that's right for you during signup."}</p></td></tr></table></td></tr>` : ""}
<tr><td style="padding:16px 28px;">
<p style="font-size:19px;font-weight:bold;margin:0 0 9px;color:#ffffff;">${escape(content.benefitTitle)}</p>
<p style="font-size:15px;line-height:1.6;color:#d4e2ed;margin:0;">${escape(content.description)}</p>
</td></tr>
<tr><td style="padding:12px 28px 4px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#8ce0b7" style="border-radius:8px;"><a href="${escape(link)}" style="display:block;padding:18px 15px;background:#8ce0b7;border-radius:8px;color:#102e26;font-size:18px;font-weight:bold;text-decoration:none;">${escape(content.cta)} &rarr;</a></td></tr></table>
</td></tr>
<tr><td style="padding:18px 28px 26px;">
<p style="margin:0 0 8px;font-size:20px;font-weight:bold;color:#91e3ba;">14 days free for new members</p>
<p style="margin:0;font-size:14px;line-height:1.6;color:#d4e2ed;">Activate a trial before accepting. Plans renew monthly unless canceled before the trial ends. <a href="${escape(pricingUrl)}" style="color:#b7e9ff;">View membership pricing.</a> Use the email address that received the invitation. For players under 19, a parent or legal guardian must manage the profile.</p>
</td></tr>
<tr><td style="padding:22px 28px;background:#0b1724;border-top:1px solid #31465a;font-size:12px;line-height:1.65;color:#c0d1df;">
<p style="margin:0 0 10px;"><strong style="color:#e3eef5;">Prefer to verify this invitation yourself?</strong><br>${escape(trustMessage)}</p>
<p style="margin:0 0 10px;">Your invitation expires in 14 days. No account or subscription has been created for you. Not interested? You can ignore this email. To request no further invitations, <a href="${escape(supportUrl)}" style="color:#b7e9ff;">contact us</a>.</p>
<p style="margin:0;font-weight:bold;color:#e3eef5;">United Sports Prospects</p><a href="${escape(base.origin)}" style="color:#b7e9ff;">${escape(base.hostname)}</a>
</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, text, html };
}
