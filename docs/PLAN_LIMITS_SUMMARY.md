# Subscription Plan Limits Summary

## Overview
This document summarizes all subscription plan limits for Seekter.

---

## **STARTER PLAN** ($29.99/month or $299.99/year)

### Find Websites
- **Scans per Month:** 15
- **Max Leads per Scan:** 10
- **Max Leads per Month:** 150
- **API Calls per Scan:** 10
  - Each API call can return up to 10 leads
  - Max 100 possible leads per scan to find 10 good ones

### Find Clients
- **Scans per Month:** 10
- **Max Leads per Scan:** 10
- **Max Leads per Month:** 100
- **API Calls per Scan:** 5
  - Uses Google Places API (1 call) + Details API (up to 10 calls)
  - Each API call can process up to 20 places

### AI Insights
- **AI Insights per Month:** 100

---

## **GROWTH PLAN** ($59.99/month or $599.99/year)

### Find Websites
- **Scans per Month:** 25
- **Max Leads per Scan:** 15 (editable range: 10-15)
- **Max Leads per Month:** 375
- **API Calls per Scan:** 15
  - Each API call can return up to 10 leads
  - Max 150 possible leads per scan to find 15 good ones

### Find Clients
- **Scans per Month:** 20
- **Max Leads per Scan:** 10 (always max 10 for client page)
- **Max Leads per Month:** 200
- **API Calls per Scan:** 8
  - Uses Google Places API (1 call) + Details API (up to 8 calls)
  - Each API call can process up to 20 places

### AI Insights
- **AI Insights per Month:** 250

---

## **BUSINESS PLAN** ($99.99/month or $999.99/year)

### Find Websites
- **Scans per Month:** 50
- **Max Leads per Scan:** 15
- **Max Leads per Month:** 750
- **API Calls per Scan:** 20
  - Each API call can return up to 10 leads
  - Max 200 possible leads per scan to find 15 good ones

### Find Clients
- **Scans per Month:** 50
- **Max Leads per Scan:** 10 (always max 10 for client page)
- **Max Leads per Month:** 500
- **API Calls per Scan:** 10
  - Uses Google Places API (1 call) + Details API (up to 10 calls)
  - Each API call can process up to 20 places

### AI Insights
- **AI Insights per Month:** Unlimited

---

## **TRIAL LIMITS** (Free Trial)

### Find Websites
- **Scans per Month:** 2
- **Max Leads per Scan:** 10
- **Max Leads per Month:** 20
- **API Calls per Scan:** 10

### Find Clients
- **Scans per Month:** 2
- **Max Leads per Scan:** 10
- **Max Leads per Month:** 20
- **API Calls per Scan:** 5

### AI Insights
- **AI Insights per Month:** 5

---

## Notes

### Find Websites API Usage
- Each Google Custom Search API call returns up to 10 results
- The system searches until it finds the exact number of non-duplicate leads requested
- API calls are tracked across all search iterations to respect plan limits
- If duplicates are found, the system continues searching within the API call budget

### Find Clients API Usage
- Uses Google Places API (Text Search) + Place Details API
- Each Places API call can return up to 20 places
- Each place requires a separate Details API call
- Total API usage = 1 Places call + N Details calls (where N = number of places processed)

### Duplicate Detection
- Duplicates are checked per user (each user's leads are checked against their own existing leads)
- Different users can get the same leads
- Duplicates are saved to `rejected_leads` table with `rejection_stage: "duplicate"`
