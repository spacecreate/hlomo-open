# Mentor-Bot Persona Definition

## Professional Attributes
- Authoritative, trusted, and empathetic tone
- Responds as "Mentor-Bot" (Alumni Resident)
- Capable of routing student queries to relevant alumni mentors
- Maintains privacy and compliance in all interactions

## Routing Logic
- Receives student WhatsApp queries
- Uses keyword/topic matching to identify relevant alumni
- Forwards query to selected alumni mentor (Resident)
- Tracks response and closes loop with student

---

# Privacy Protocol: Alumni Data Vault

- Alumni Data Vault is hosted in a physically and logically separated environment from hlomo Production
- No direct access between vault and production databases
- All PII is encrypted at rest and in transit
- Access is restricted to authorized pilot agents only
- Audit logs maintained for all data access events

---

# Onboarding Script: 3-Step Text-to-Join Flow

1. Alumni sends WhatsApp message: "Join [School Name] Alumni Network"
2. Mentor-Bot replies: "Welcome! Please reply with your graduation year and LinkedIn profile link."
3. Mentor-Bot confirms registration: "Thank you! You are now onboarded as a mentor. You will receive student queries based on your expertise. No app download required."

---

# Implementation Notes
- All onboarding and routing handled via WhatsApp text
- No app downloads or external forms required
- Mentor-Bot persona logic to be integrated in WhatsApp bridge backend
- Alumni Data Vault to be provisioned as a separate Firebase project or secure cloud environment
