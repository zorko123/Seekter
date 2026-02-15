# Affiliate Program Setup Guide

## Overview

The affiliate system uses Dodo Payments discount codes for tracking. When a user enters a discount code during checkout, it's automatically tracked and attributed to the affiliate.

## Setup Steps

### 1. Create Discount Code in Dodo Payments

**IMPORTANT:** You must create the discount code in your Dodo Payments dashboard FIRST before creating the affiliate in the backend.

1. Log into your Dodo Payments dashboard
2. Navigate to Discount Codes / Promo Codes section
3. Create a new discount code (e.g., "YOUTUBE20" for 20% off)
4. Configure the discount amount/percentage
5. Set any restrictions (e.g., one-time use, expiration date)
6. Save the discount code

### 2. Create Affiliate in Backend

1. Go to `/backend/affiliates` in the admin panel
2. Click "Create Affiliate"
3. Fill in the form:
   - **Name**: e.g., "Youtuber XYZ"
   - **Discount Code**: Enter the EXACT code you created in Dodo Payments (e.g., "YOUTUBE20")
   - **Tier 1 Commission %**: Base commission rate (e.g., 20%)
   - **Tier 1 Threshold**: Number of active subscribers before moving to next tier (e.g., 100)
   - **Tier 2 Commission %**: Additional percentage per tier (e.g., 5% means 20% → 25% → 30%)
   - **Notes**: Optional internal notes

4. Click "Create Affiliate"

The system will automatically:
- Generate a tracking slug from the affiliate name (e.g., "youtuber-xyz")
- Create a unique tracking link: `/affiliate/youtuber-xyz`

### 3. Share Tracking Link with Affiliate

Share the tracking link with your affiliate partner. They can use it to:
- View their referral stats
- See total revenue generated
- Track commissions earned
- Monitor active subscribers

## Commission Structure

### Progressive Tier System

The commission structure works as follows:

- **Tier 1**: First 100 active subscribers → 20% commission
- **Tier 2**: Next 100 active subscribers (101-200) → 25% commission (20% + 5%)
- **Tier 3**: Next 100 active subscribers (201-300) → 30% commission (20% + 10%)
- And so on...

### Important Notes:

1. **Only Active Subscriptions Count**: Commissions are calculated based on ACTIVE subscriptions only. If a user cancels or their subscription expires, they're removed from the count.

2. **Tier Calculation**: Each group of 100 active subscribers gets the commission rate for that tier. If someone from Tier 1 becomes inactive, only the remaining active Tier 1 subscribers count.

3. **Example**:
   - Affiliate has 150 active subscribers
   - First 100: 20% commission on their payments
   - Next 50: 25% commission on their payments
   - If 20 from the first 100 become inactive, there are now 80 active in Tier 1 and 50 in Tier 2

## Tracking

### How It Works

1. User enters discount code during checkout in Dodo Payments
2. Webhook captures the payment with the discount code
3. System matches discount code to affiliate profile
4. Payment is tracked and commission calculated based on active subscription status

### Admin Dashboard

- View all affiliates and their performance
- See total commissions owed
- Track individual referrals
- Monitor active vs inactive subscribers

### Affiliate Dashboard

- Affiliates can view their own stats at their tracking link
- See total referrals, revenue, and commissions
- Monitor current tier and progress to next tier
- View recent referrals

## FAQ

**Q: Do I need to create the discount code in Dodo Payments?**
A: Yes! The discount code must exist in Dodo Payments first. The backend only tracks which discount codes belong to which affiliate.

**Q: What if I change the discount code in Dodo Payments?**
A: You'll need to update the affiliate record in the backend to match the new code.

**Q: Can I use the same discount code for multiple affiliates?**
A: No, each discount code should be unique to one affiliate for accurate tracking.

**Q: How are commissions calculated for recurring payments?**
A: Each recurring payment is tracked separately. The commission rate is based on the user's position in the active subscribers list at the time of that payment.

**Q: What happens if a user cancels their subscription?**
A: They're removed from the active count, and future payments won't generate commissions. Historical commissions remain.
