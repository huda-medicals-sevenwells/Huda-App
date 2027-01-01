# Huda Medicals: rules for using the website safely (licence protection)

Made Dec 28, 2026 from public information found online. This is NOT legal advice and it cannot promise that a licence will never be suspended or fined. The Drugs Control Department decides. Keep this file in the repo and read it before any change that shows prices, discounts, medicine names or ads. Questions for the Department are in EMAIL-TO-DRUGS-CONTROL.md.

## 1. What I found (with sources)

1. **Prescription medicines (Schedule H, H1, X) cannot be advertised to the public.** At present manufacturers may not advertise them without the Central Government's prior sanction. Source: https://www.businesstoday.in/industry/pharma/story/govt-plans-tighter-rules-for-prescription-drug-ads-what-will-change-560706-2026-10-09
2. **New draft rule (Sept 28, 2026) extends this to retail and wholesale licence holders.** It is a draft, not yet in force, and may change. Sources: https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2321172 and https://www.business-standard.com/health/health-ministry-proposes-stricter-rules-prescription-drug-advertisements-126100900592_1.html
3. **Drugs and Magic Remedies (Objectionable Advertisements) Act, 1954.** Misleading ads and claims to cure listed diseases are banned. The Tamil Nadu Drugs Control Directorate enforces it. Sources: https://www.indiacode.nic.in/indiacode/bitstream/123456789/1412/1/A1954-21.pdf and https://drugscontrol.tn.gov.in/about_us.html
4. **Discounts.** Selling below MRP is allowed, but vague, exaggerated or misleading discount claims can be acted on. Delhi's Drugs Control issued an advisory on discount boards. The Kerala High Court backed the Drugs Controller's power to act against misleading pharmacy discount boards. Telangana does not allow discount boards outside medical shops. I found NO Tamil Nadu rule on this, so ask the Department. Sources: https://drugs.delhi.gov.in/sites/default/files/drugs/universal/discount_board_adivisory.pdf , https://medicaldialogues.in/news/industry/pharma/kerala-hc-backs-drugs-controllers-power-to-act-against-misleading-pharmacy-discount-boards-177238 , https://telanganatoday.com/medical-shops-in-hyderabad-flout-drug-discount-rules
5. **Google Ads (India).** Ads and landing pages may not promote prescription drugs. Online pharmacies that promote prescription drug services need LegitScript certification and Google approval. Sources: https://support.google.com/adspolicy/answer/176031 and https://ppc.land/google-opens-ads-to-india-pharmacies-and-new-zealand-telemedicine-via-legitscript
6. **Not found / unclear (ask the Department):** a Tamil Nadu rule on discount boards; whether a website that lists medicine names and a WhatsApp ordering flow counts as "advertisement" or as "online sale"; any final national rule for online pharmacies.

## 2. What the website does now (updated Dec 29, 2026)

- **Prescription (Rx) medicines show NO price, MRP, special price or % off per item** anywhere: cards, search, cart, WhatsApp message.
- **No "cheaper generic" comparison for Rx medicines** (no pop-up, no "same contents, lower price" list). Generic pop-ups for non-Rx items stay.
- **Offers are shown Apollo style: by category, with the percentage and short terms, no drug names and no prices.** Current lines (Dec 29): "Prescribed branded medicines: 10% off + 2% cashback on your bill", "Choose a genuine generic alternative: 4x the benefit. Up to 40% off + 8% cashback", "Bill above Rs 1,000: extra 5% off", "Cashback valid 30 days. Daily needs get no offer. Not on every item. Offers can change." They appear in the offer pop-up (a built-in offer card), the Terms, the cart note and the generic-pop-up box.
- **One switch:** in index.html the line `const OFFER_DETAILS = true;`. Set it to `false` and every offer place shows only "Discount on your bill. Ask in the shop." (no percentages, no poster). Do this at once if the Department says percentages are not allowed.
- **No sorting by price or by discount.**
- Non-prescription items (daily needs, surgical, OTC) keep their normal prices.
- How a medicine counts as Rx: the data field `rx` in special-items.json and the `r` flag in reference-catalog.json. Keep these flags right (ask your pharmacist to check them).
- Prescription medicines are given only against a valid prescription (shown at pickup or delivery).

**Owner's decision (Dec 29, 2026):** the owner chose to keep offers visible, like Apollo, 1mg and others do. Apollo's partner offers use wording such as "flat 10% off on prescription medicines" with conditions (items excluded, minimum order, validity). The offer says "prescribed branded medicines" (it names the offer category, not any medicine) and shows no prices. Risk to remember: the legal position of such offers is disputed (section 1, points 2 and 4; large online pharmacies have received notices), and the Sept 2026 draft rule may later cover retail licence holders. Review this decision when the Department replies.

## 3. Rules for you and your staff (outside the website)

1. **Never** post names or prices of individual prescription medicines, or "x% off" on a named prescription medicine, on: WhatsApp Channel or Status, Instagram or Facebook, Google Business Profile, flyers, banners, QR posters, discount boards.
2. **Offer wording everywhere** (poster, board, social media): use the same category lines as the site. Do not exaggerate ("biggest discount", "cheapest"). Say what is excluded (daily needs, validity of cashback).
3. **Old poster files:** `offer-poster.png` and `.webp` show the OLD numbers (10% + 5%, up to 45%). The site no longer uses them. Delete them from the repo, and check `og-image.png` and the printed QR poster for old numbers too.
4. **Google or Facebook ads:** advertise the shop (place, timings, delivery areas, WhatsApp, daily needs). No prescription medicine names or prices. Google may need extra approval for pharmacies.
5. **Dispensing:** Schedule H, H1 and X medicines only against a valid prescription, with the records required under your licence. Check expiry. Keep bills.
6. **Licence copies:** keep both licences displayed in the shop and shown on the site's About page.
7. **Pharmacy-to-pharmacy network:** stays on hold until the Department confirms in writing.
8. **Keep every reply from the Department** (email, letter) in a folder. It is your proof.

## 4. Known limits

- The data files `special-items.json` and `generic-map.json` still hold prices for prescription items. They are not displayed, but anyone who opens those files can read them. If you want, a later step can move prices out of the public repo into the private one.
- Customers can still type a prescription medicine's name in the search and send a request. That is normal ordering. Prices stay hidden.

## 5. Open questions (sent in the email)

See EMAIL-TO-DRUGS-CONTROL.md. When the Department replies, write the answer here and update the site if needed.

## 6. History

- Dec 28, 2026: file created; Rx prices and discounts hidden; offers made general.
- Dec 29, 2026: owner chose Apollo-style offers; category lines with percentages shown again behind the OFFER_DETAILS switch; per-item Rx prices stay hidden. New numbers: 10% + 2% cashback (prescribed branded), up to 40% + 8% cashback (generic alternative, 4x), extra 5% off above Rs 1,000.
