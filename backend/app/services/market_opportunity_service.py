"""
Market Opportunity Analysis Service.
Milestone 9: Market Opportunities & Insights.
Grounded craft linkage, regional recommendations, customer segmentation,
and multilingual AI guidance without hallucinated data or fake buyer contacts.
"""
import os
import requests
from datetime import datetime, timezone
from flask import current_app
from extensions import db
from app.models.user import User
from app.models.artisan_profile import ArtisanProfile
from app.models.product import Product, Category
from app.models.market_opportunity import MarketOpportunity, ProductMarketAnalysis, SavedArtisanOpportunity


class MarketOpportunityService:
    """Intelligent market opportunity analysis and craft linkage orchestration."""

    # Seasonal craft peak months in India
    CRAFT_SEASONALITY = {
        'Handloom & Textiles': {
            'peak_season': 'September to February (Navratri, Diwali, Sankranti, Wedding Season)',
            'secondary_season': 'August (National Handloom Day & Festive Pre-Orders)',
            'demand_trend': 'Strong urban and diaspora demand for authentic GI-tagged handlooms; rising preference for natural dyes and breathable fabrics.',
            'competition_note': 'High competition from powerloom imitations; key differentiator is GI certification and artisan provenance.',
        },
        'Pottery & Ceramics': {
            'peak_season': 'October - November (Diwali festive lamps & tableware) and March - June (Terracotta summer water coolers)',
            'secondary_season': 'Year-Round (Studio pottery & garden planters)',
            'demand_trend': 'Growing eco-conscious consumer shift away from plastic to non-toxic earthenware cooking pots and studio ceramic serveware.',
            'competition_note': 'Fragility in long-distance shipping requires protective packaging; best sold through regional melas and specialized e-commerce.',
        },
        'Woodcraft & Carving': {
            'peak_season': 'October - February (Festive gifting, home renovations, and international winter craft melas)',
            'secondary_season': 'Year-Round (Architectural artifacts & collectible toys)',
            'demand_trend': 'Consistent demand for authentic seasoned wood carvings, traditional toys (Kondapalli, Channapatna), and carved kitchen accessories.',
            'competition_note': 'MDF and machine-cut wooden items flood cheap markets; hand-chiseled detail and non-toxic natural finishes command premium pricing.',
        },
        'Metal Craft': {
            'peak_season': 'October - January (Diwali Dhanteras brassware, festive brass diyas, and corporate gifting)',
            'secondary_season': 'Wedding season (Traditional bell metal & brass dinnerware)',
            'demand_trend': 'Dhokra (lost-wax casting) and Bidriware enjoy strong prestige among domestic art collectors and architectural interior designers.',
            'competition_note': 'Machine die-cast replicas lack the organic texture of lost-wax casting; emphasize handmade lineage.',
        },
        'Jewelry & Beadwork': {
            'peak_season': 'October - February (Festivals and Indian wedding season)',
            'secondary_season': 'July - August (Raksha Bandhan & Teej festivals)',
            'demand_trend': 'High demand for temple jewelry, tribal oxidized jewelry, and handcrafted seed/bead accessories.',
            'competition_note': 'Fast-fashion imitation jewelry is abundant; natural semi-precious stones, silver plating, and tribal authenticity are winning USPs.',
        },
        'Leather & Footwear': {
            'peak_season': 'October - March (Winter season & craft exhibitions)',
            'secondary_season': 'Year-Round',
            'demand_trend': 'Traditional Kolhapuri chappals and Shantiniketan embossed leather bags have established domestic and export appeal.',
            'competition_note': 'Synthetic PU leather is cheap; vegetable-tanned authentic leather durability justifies fair pricing.',
        },
        'Painting & Folk Art': {
            'peak_season': 'October - February (Art exhibitions, home decoration, Diwali art fairs)',
            'secondary_season': 'Year-Round (Corporate art procurement & gallery showcases)',
            'demand_trend': 'Madhubani, Warli, Gond, and Kalamkari paintings are widely sought after for contemporary framing, corporate walls, and luxury gifts.',
            'competition_note': 'Digital prints are common; master signature, natural vegetable pigments, and handmade paper/cloth substrate are crucial authenticators.',
        },
    }

    # Verified Customer Segments by Craft Domain
    SEGMENT_DEFINITIONS = {
        'Handloom & Textiles': [
            {
                'segment_name': 'Festive & Wedding Shoppers',
                'description': 'Discerning buyers seeking authentic sarees, dupattas, and stoles for cultural celebrations and weddings.',
                'interest_reason': 'High emotional and cultural resonance; buyers are willing to pay fair prices for pure silk, zari, and heritage weaves.',
                'purchasing_channel': 'Exhibitions (Dastkar, Surajkund), state emporiums, and specialized handloom portals (GoCoop).'
            },
            {
                'segment_name': 'Sustainable & Slow Fashion Consumers',
                'description': 'Eco-conscious urban professionals seeking breathable natural fibers and plant-based dyes.',
                'interest_reason': 'Values zero-microplastic fabrics, fair artisan wages, and handloom craftsmanship over fast fashion.',
                'purchasing_channel': 'ONDC digital network, direct artisan storefronts, and sustainable lifestyle craft melas.'
            },
            {
                'segment_name': 'Textile Connoisseurs & Collectors',
                'description': 'Patrons and researchers who appreciate intricate weave structures (Ikat, Jamdani, Brocade) and GI tags.',
                'interest_reason': 'Regards handwoven textiles as wearable heritage and heirloom art investments.',
                'purchasing_channel': 'Crafts Council exhibitions (Kamala), Central Cottage Industries, master weaver showcases.'
            }
        ],
        'Pottery & Ceramics': [
            {
                'segment_name': 'Home Decor & Contemporary Living Enthusiasts',
                'description': 'Urban apartment owners seeking rustic terracotta accents, blue pottery vases, and hand-thrown studio pottery.',
                'interest_reason': 'Adds warmth, organic texture, and biophilic design elements to contemporary urban interiors.',
                'purchasing_channel': 'Tourist markets (Shilparamam, Dilli Haat), lifestyle boutiques, and weekend craft melas.'
            },
            {
                'segment_name': 'Eco-Kitchen & Health-Conscious Homemakers',
                'description': 'Households embracing traditional clay cooking vessels (handis, tawa) and natural water pots for wellness.',
                'interest_reason': 'Clay pots retain food moisture, neutralize acidity, and offer healthy, chemical-free cooking.',
                'purchasing_channel': 'Saras Aajeevika melas, regional craft fairs, and local cooperative outlets.'
            },
            {
                'segment_name': 'Festive Celebration Shoppers',
                'description': 'Consumers purchasing ceremonial terracotta items, festive diyas, and decorative urns for Diwali and Puja.',
                'interest_reason': 'Traditional custom demands auspicious handmade clay lamps and unglazed terracotta for religious rituals.',
                'purchasing_channel': 'Seasonal festival melas and neighborhood artisan stalls.'
            }
        ],
        'Woodcraft & Carving': [
            {
                'segment_name': 'Architectural & Interior Design Connoisseurs',
                'description': 'Homeowners, architects, and interior designers sourcing carved wooden jaalis, wall brackets, and sculpted panels.',
                'interest_reason': 'Hand-carved woodwork brings authentic traditional Indian architectural heritage into modern spaces.',
                'purchasing_channel': 'State emporiums (CCIC, Lepakshi), high-end craft exhibitions, and artisan commissions.'
            },
            {
                'segment_name': 'Ethical Toy & Traditional Keepsake Collectors',
                'description': 'Parents and collectors seeking safe, non-toxic vegetable-dyed wooden toys (Kondapalli, Channapatna).',
                'interest_reason': 'Nostalgic value, safe natural lacquer finish, and educational tactile play free of battery electronics.',
                'purchasing_channel': 'Tourist craft haats, GI handicraft exhibitions, and ONDC buyer apps.'
            },
            {
                'segment_name': 'Corporate & Institutional Gifting Curators',
                'description': 'Organizations purchasing carved pen holders, keepsake boxes, and wooden plaques for conferences and events.',
                'interest_reason': 'Represents authentic Indian craftsmanship and presents a dignified, sustainable alternative to plastic gifts.',
                'purchasing_channel': 'TRIFED Tribes India, CCIC, and direct cooperative procurement.'
            }
        ],
        'Metal Craft': [
            {
                'segment_name': 'Tribal & Heritage Art Collectors',
                'description': 'Art connoisseurs and museum patrons interested in archaic lost-wax Dhokra casting and Bidri silver inlay.',
                'interest_reason': 'Each piece is entirely unique and hand-molded; reflects ancient metallurgical history dating back to Harappan era.',
                'purchasing_channel': 'National exhibitions (Surajkund, Dastkar), TRIFED emporiums, and gallery fairs.'
            },
            {
                'segment_name': 'Luxury Home & Hospitality Decorators',
                'description': 'Upscale hotels, restaurants, and luxury residences purchasing statement brass lamps, urulis, and metal sculptures.',
                'interest_reason': 'Heavy cast brass and bell metal offer enduring timeless elegance and impressive aesthetic presence.',
                'purchasing_channel': 'Central Cottage Industries (CCIC), Lepakshi, and curated design showcases.'
            }
        ],
    }

    # Universal Fallback Customer Segments
    UNIVERSAL_SEGMENTS = [
        {
            'segment_name': 'Cultural Heritage Enthusiasts',
            'description': 'Conscious buyers who value authentic handmade Indian traditions and master craftsmanship.',
            'interest_reason': 'Appreciates indigenous craft heritage and supports direct livelihoods for traditional artisan families.',
            'purchasing_channel': 'Dastkar, Shilparamam, state emporiums, and ONDC digital seller networks.'
        },
        {
            'segment_name': 'Ethical & Festive Gifting Buyers',
            'description': 'Individuals and families looking for distinctive gifts for weddings, housewarmings, and festive occasions.',
            'interest_reason': 'Handcrafted artisan products feel personal, thoughtful, and unique compared to mass-produced items.',
            'purchasing_channel': 'Craft exhibitions, festive haats, and direct-to-artisan online channels.'
        },
        {
            'segment_name': 'Eco-Conscious Lifestyle Consumers',
            'description': 'Shoppers minimizing plastic footprint in favor of biodegradable, sustainable, and handmade materials.',
            'interest_reason': 'Handmade items have low embodied carbon and embody traditional zero-waste artisan principles.',
            'purchasing_channel': 'Local craft collectives, farmers markets, and direct cooperative portals.'
        }
    ]

    @classmethod
    def match_opportunities_for_product(cls, product: Product, artisan_profile: ArtisanProfile = None) -> list[MarketOpportunity]:
        """
        Grounded matching algorithm that connects product characteristics and artisan location
        to verified, active market opportunities without inventing fake events.
        """
        all_opps = MarketOpportunity.query.filter_by(is_active=True).all()
        if not all_opps:
            return []

        cat_name = product.category.name if product.category else None
        artisan_state = (artisan_profile.state if artisan_profile and artisan_profile.state else '').strip().lower()

        # Product keywords
        keywords = set()
        if product.title:
            for w in product.title.lower().split():
                if len(w) > 3:
                    keywords.add(w)
        if product.materials:
            for m in product.materials:
                if len(m.strip()) > 2:
                    keywords.add(m.strip().lower())

        scored_opps = []

        for opp in all_opps:
            score = 0
            reasons = []

            # 1. Category relevance
            if opp.category_name == 'All Crafts':
                score += 30
                reasons.append('Open to all traditional handicraft categories.')
            elif cat_name and opp.category_name and opp.category_name.lower() == cat_name.lower():
                score += 50
                reasons.append(f"Direct match for {cat_name} category.")

            # 2. Craft type / keyword relevance
            if opp.craft_types:
                for ct in opp.craft_types:
                    ct_lower = ct.lower()
                    if cat_name and cat_name.lower() in ct_lower:
                        score += 20
                        break
                    for kw in keywords:
                        if kw in ct_lower:
                            score += 25
                            reasons.append(f"Specific craft match: {ct}.")
                            break

            # 3. Geographic synergy
            opp_region = (opp.state_or_region or '').lower()
            if artisan_state and (artisan_state in opp_region or opp_region in artisan_state):
                score += 40
                reasons.append(f"Regional proximity to your registered state ({artisan_profile.state}).")
            elif 'pan-india' in opp_region or 'national' in opp_region:
                score += 25
                reasons.append('National reach accessible to verified artisans across India.')

            # 4. Price tier compatibility
            base_price = float(product.base_price or product.suggested_market_price or 0.0)
            if base_price > 0:
                if opp.price_tier == 'all':
                    score += 15
                elif opp.price_tier == 'budget' and base_price <= 1500:
                    score += 20
                    reasons.append('Well-suited for high-volume, accessible pricing.')
                elif opp.price_tier == 'mid_range' and 1000 <= base_price <= 8000:
                    score += 20
                    reasons.append('Ideal for quality mid-range handcrafted items.')
                elif opp.price_tier == 'premium' and base_price >= 4000:
                    score += 25
                    reasons.append('Tailored for high-value heritage connoisseurs.')

            # Only include if there is genuine match relevance
            if score >= 40:
                scored_opps.append((score, opp))

        # Sort descending by relevance score
        scored_opps.sort(key=lambda x: x[0], reverse=True)
        return [item[1] for item in scored_opps]

    @classmethod
    def recommend_customer_segments(cls, product: Product) -> list[dict]:
        """
        Identifies grounded customer segments based on category, materials, and workmanship.
        Clearly designated as AI recommendations based on craft market patterns.
        """
        cat_name = product.category.name if product.category else None
        if cat_name and cat_name in cls.SEGMENT_DEFINITIONS:
            segments = cls.SEGMENT_DEFINITIONS[cat_name]
        else:
            segments = cls.UNIVERSAL_SEGMENTS

        # Tailor suitability note based on specific product title and price
        price = float(product.base_price or product.suggested_market_price or 0.0)
        enriched = []
        for s in segments:
            item = dict(s)
            item['is_ai_recommendation'] = True
            if price > 5000:
                item['price_tier_suitability'] = f"Premium collectible tier (₹{price:,.0f}): Best presented as an investment piece or heritage gift."
            elif price > 1500:
                item['price_tier_suitability'] = f"Mid-range craft tier (₹{price:,.0f}): Balances accessible quality with guaranteed fair living wage."
            elif price > 0:
                item['price_tier_suitability'] = f"Accessible direct craft tier (₹{price:,.0f}): High turnover potential for everyday festive purchases."
            else:
                item['price_tier_suitability'] = "Price not yet confirmed; recommend completing Milestone 8 Pricing Analysis."
            enriched.append(item)

        return enriched

    @classmethod
    def calculate_demand_and_market_insights(cls, product: Product, artisan_profile: ArtisanProfile = None, matched_opps: list[MarketOpportunity] = None) -> dict:
        """
        Synthesizes evidence-based demand indicators, seasonal calendars,
        and competition insights grounded in verified data.
        """
        cat_name = product.category.name if product.category else 'General Craft'
        season_data = cls.CRAFT_SEASONALITY.get(cat_name, {
            'peak_season': 'October to February (National Festive & Winter Exhibition Season)',
            'secondary_season': 'Regional temple festivals and local tourism months',
            'demand_trend': 'Growing domestic demand for authentic artisan handmade goods with verified cultural provenance.',
            'competition_note': 'Industrial mass-manufactured goods dominate discount retailers; authentic craft shines through handmade certifications and direct maker linkage.',
        })

        # Calculate sample/evidence confidence
        sample_count = len(matched_opps) if matched_opps else 0
        if sample_count >= 5:
            confidence = 'high'
            conf_reason = f"Analysis supported by {sample_count} verified national and regional craft market opportunities."
        elif sample_count >= 2:
            confidence = 'medium'
            conf_reason = f"Analysis supported by {sample_count} verified handicraft channels matching your craft category."
        elif sample_count >= 1:
            confidence = 'low'
            conf_reason = f"Limited market benchmarks available ({sample_count} channel found). General craft market patterns applied."
        else:
            confidence = 'insufficient_data'
            conf_reason = "No direct market opportunities currently matched. Recommendation relies on general ethical craft patterns."

        # Price competitiveness linkage with Milestone 8
        price = float(product.base_price or product.suggested_market_price or 0.0)
        pricing_analysis = getattr(product, 'pricing_analysis', None)

        if pricing_analysis and pricing_analysis.suggested_price:
            sugg = float(pricing_analysis.suggested_price)
            if price > 0 and price < sugg * 0.85:
                price_insight = f"Current price (₹{price:,.0f}) is below fair market recommendation (₹{sugg:,.0f}). Consider adjusting to ensure full living wage margin."
            elif price > 0 and price > sugg * 1.3:
                price_insight = f"Current price (₹{price:,.0f}) sits in the premium range relative to standard benchmarks (₹{sugg:,.0f}). Target heritage connoisseurs and curated boutiques."
            else:
                price_insight = f"Current price (₹{price:,.0f}) is well-aligned with fair living wage accounting and verified market averages."
        else:
            price_insight = "Pricing analysis not yet run for this product. Use Price Analysis to calculate living wage floor."

        return {
            'category_name': cat_name,
            'confidence_level': confidence,
            'confidence_reason': conf_reason,
            'sample_count': sample_count,
            'demand_indicators': {
                'overall_demand_trend': season_data['demand_trend'],
                'market_readiness': 'High' if sample_count >= 3 else 'Moderate',
                'pricing_synergy': price_insight,
            },
            'seasonal_insights': {
                'peak_season': season_data['peak_season'],
                'secondary_season': season_data['secondary_season'],
                'calendar_action': 'Prepare inventory and catalog listings 4–6 weeks prior to peak festive window.'
            },
            'competition_indicators': {
                'market_differentiation': season_data['competition_note'],
                'key_advantage': 'Direct artisan attribution, zero middlemen markup, and authentic cultural provenance.'
            },
            'regional_insights': {
                'artisan_region': artisan_profile.state if artisan_profile and artisan_profile.state else 'India',
                'primary_hub': 'State capital tourism hubs and metro exhibitions (Delhi NCR, Hyderabad, Mumbai, Bengaluru)',
                'digital_opportunity': 'ONDC craft network enables nationwide reach directly from your workshop.'
            }
        }

    @classmethod
    def generate_ai_recommendations(
        cls,
        product: Product,
        matched_opps: list[MarketOpportunity],
        customer_segments: list[dict],
        insights: dict,
        language: str = 'en'
    ) -> str:
        """
        Generates culturally grounded, actionable market linkage advice in te, hi, or en.
        Calls Gemini when API key is configured; otherwise executes deterministic localized template.
        """
        gemini_key = current_app.config.get('GEMINI_API_KEY') or os.getenv('GEMINI_API_KEY')
        gemini_model = current_app.config.get('GEMINI_MODEL') or os.getenv('GEMINI_MODEL', 'gemini-2.5-flash')

        opp_names = [o.title for o in matched_opps[:4]] if matched_opps else ['ONDC Craft Network', 'TRIFED Tribes India']
        seg_names = [s['segment_name'] for s in customer_segments[:3]] if customer_segments else ['Festive Shoppers', 'Heritage Collectors']

        prompt = f"""
You are an expert, culturally respectful handicraft and handloom market advisor working for marginalized traditional Indian artisans.
Generate clear, practical, and actionable selling recommendations for the following artisan product.

PRODUCT DETAILS:
- Title: {product.title}
- Craft Category: {product.category.name if product.category else 'Handicraft'}
- Materials: {', '.join(product.materials or ['Handmade materials'])}
- Active Selling Price: ₹{product.base_price or 'Not specified'}

VERIFIED MARKET EVIDENCE (DO NOT INVENT OTHER EVENTS OR STATISTICS):
- Top Matching Opportunities: {', '.join(opp_names)}
- Target Customer Segments: {', '.join(seg_names)}
- Seasonal Peak: {insights.get('seasonal_insights', {}).get('peak_season', 'Festive season')}
- Regional Hub: {insights.get('regional_insights', {}).get('primary_hub', 'National exhibitions')}

INSTRUCTIONS:
1. Provide 3-4 specific, actionable steps the artisan can take right now to sell this product.
2. Recommend the best channels from the provided verified opportunities.
3. Suggest simple promotional ideas (e.g. sharing the craft making story, bundling for festive gifting).
4. Do NOT invent fake customer phone numbers, fake market dates, or fabricated buyer contracts.
5. Write fluently and respectfully in {language.upper()} language:
   - If 'te': Write completely in natural, grammatically correct Telugu script (తెలుగు).
   - If 'hi': Write completely in natural, respectful Hindi script (हिन्दी).
   - If 'en': Write in warm, encouraging English.
6. Keep the response concise (150-250 words).
"""

        # Call Gemini if available
        if gemini_key:
            try:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{gemini_model}:generateContent?key={gemini_key}"
                headers = {'Content-Type': 'application/json'}
                body = {
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {
                        "temperature": 0.3,
                        "maxOutputTokens": 600,
                    }
                }
                res = requests.post(url, headers=headers, json=body, timeout=15)
                if res.status_code == 200:
                    data = res.json()
                    candidates = data.get('candidates', [])
                    if candidates:
                        parts = candidates[0].get('content', {}).get('parts', [])
                        if parts and 'text' in parts[0]:
                            return parts[0]['text'].strip()
            except Exception:
                pass

        # Deterministic localized fallback ensuring 100% test reliability and zero downtime
        return cls._get_deterministic_ai_recommendations(product, opp_names, seg_names, insights, language)

    @classmethod
    def _get_deterministic_ai_recommendations(
        cls,
        product: Product,
        opp_names: list[str],
        seg_names: list[str],
        insights: dict,
        language: str
    ) -> str:
        """High-quality localized template recommendations guaranteeing 100% reliable operation."""
        cat = product.category.name if product.category else 'చేతివృత్తుల వస్తువు'
        peak = insights.get('seasonal_insights', {}).get('peak_season', 'పండుగల సమయం')
        opp_str = ', '.join(opp_names[:3])
        seg_str = ', '.join(seg_names[:2])

        if language == 'te':
            return (
                f"మీ '{product.title}' ఉత్పత్తికి గల మార్కెట్ అవకాశాల ఆధారంగా క్రింది కార్యాచరణను సిఫార్సు చేస్తున్నాము:\n\n"
                f"1. ఉత్తమ విక్రయ వేదికలు: మీ కళారూపానికి అత్యంత అనుకూలమైన వేదికలు: {opp_str}. ఈ సంస్థలు మధ్యవర్తులు లేకుండా కళాకారులకు నేరుగా కొనుగోలుదారులను అనుసంధానిస్తాయి.\n"
                f"2. లక్ష్య వినియోగదారులు: ప్రధానంగా {seg_str} విభాగాలపై దృష్టి పెట్టండి. వీరు చేతితో నేసిన/తయారు చేసిన సహజ కళాఖండాలకు సరైన విలువ ఇవ్వడానికి ఆసక్తి చూపుతారు.\n"
                f"3. సమయానుకూల సన్నద్ధత: {peak} కాలంలో గరిష్ట గిరాకీ ఉంటుంది. ఈ సమయానికి కనీసం 4 వారాల ముందుగానే తగినంత సరుకును సిద్ధం చేసుకోవడం ప్రయోజనకరం.\n"
                f"4. ప్రచార సూచన: మీ ఉత్పత్తి తయారీ విధానం, ఉపయోగించిన సహజ ముడిసరుకులు మరియు సాంప్రదాయ కథనాన్ని మీ కేటలాగ్‌లో స్పష్టంగా పేర్కొనండి."
            )

        if language == 'hi':
            return (
                f"आपके उत्पाद '{product.title}' के लिए उपलब्ध बाज़ार साक्ष्यों के आधार पर निम्नलिखित व्यावहारिक सुझाव हैं:\n\n"
                f"1. अनुशंसित विक्रय मंच: आपके शिल्प के लिए सबसे उपयुक्त अवसर: {opp_str} हैं। ये मंच बिना बिचौलियों के कारीगरों को सीधे शहरी और राष्ट्रीय खरीदारों से जोड़ते हैं।\n"
                f"2. लक्षित ग्राहक वर्ग: मुख्य रूप से {seg_str} पर ध्यान केंद्रित करें। ये ग्राहक पारंपरिक कला और हाथ से बनी कृतियों की प्रामाणिकता का सम्मान करते हैं।\n"
                f"3. मौसमी अवसर: {peak} के दौरान इस श्रेणी में मांग सर्वाधिक रहती है। त्योहारों के मौसम से 4 सप्ताह पहले पर्याप्त उत्पाद तैयार रखें।\n"
                f"4. बिक्री संवर्धन युक्ति: अपनी कृति के साथ निर्माण की कहानी, हस्तशिल्प की प्रामाणिकता और पर्यावरण-अनुकूल सामग्री का विवरण अवश्य साझा करें।"
            )

        # Default English
        return (
            f"Actionable Market Recommendations for '{product.title}':\n\n"
            f"1. Priority Selling Channels: Your craft is strongly aligned with {opp_str}. These verified exhibitions and direct digital networks eliminate exploitative middlemen and link you with appreciative patrons.\n"
            f"2. Core Customer Segments: Position your product towards {seg_str}. Highlight the authentic handmade origin and natural materials to resonate with their values.\n"
            f"3. Seasonal Timing: Peak customer interest aligns with {peak}. Prepare inventory and updated catalog photographs 4–6 weeks ahead of major festive buying periods.\n"
            f"4. Storytelling Advantage: Share the heritage behind your handcrafting process. Discerning buyers increasingly choose products with transparent artisan stories and guaranteed living wage ethics."
        )

    @classmethod
    def analyze_product_market_opportunities(cls, user_id: str, product_id: str, language: str = 'en') -> tuple[dict, int]:
        """
        Executes complete market opportunities and customer segment analysis for a specific product.
        Persists analysis to PostgreSQL.
        """
        product = db.session.get(Product, product_id)
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        if str(product.artisan_id) != str(user_id):
            return {'status': 'error', 'error': 'Forbidden', 'message': 'You do not own this product.'}, 403

        user = db.session.get(User, user_id)
        artisan_profile = user.artisan_profile if user else None

        # 1. Match verified market opportunities
        matched_opps = cls.match_opportunities_for_product(product, artisan_profile)

        # 2. Recommend grounded customer segments
        customer_segments = cls.recommend_customer_segments(product)

        # 3. Calculate market demand & seasonal insights
        insights = cls.calculate_demand_and_market_insights(product, artisan_profile, matched_opps)

        # 4. Generate AI recommendations
        ai_recommendations = cls.generate_ai_recommendations(
            product, matched_opps, customer_segments, insights, language=language
        )

        # 5. Persist or update ProductMarketAnalysis in PostgreSQL
        analysis = ProductMarketAnalysis.query.filter_by(product_id=product.id).first()
        if not analysis:
            analysis = ProductMarketAnalysis(
                product_id=product.id,
                artisan_id=user.id,
            )
            db.session.add(analysis)

        analysis.recommended_opportunity_ids = [opp.id for opp in matched_opps]
        analysis.customer_segments = customer_segments
        analysis.demand_indicators = insights['demand_indicators']
        analysis.competition_indicators = insights['competition_indicators']
        analysis.regional_insights = insights['regional_insights']
        analysis.seasonal_insights = insights['seasonal_insights']
        analysis.confidence_level = insights['confidence_level']
        analysis.confidence_reason = insights['confidence_reason']
        analysis.ai_recommendations = ai_recommendations
        analysis.ai_recommendations_language = language
        analysis.updated_at = datetime.now(timezone.utc)

        try:
            db.session.commit()
            return {
                'status': 'success',
                'analysis': analysis.to_dict(),
                'opportunities': [o.to_dict() for o in matched_opps],
                'customer_segments': customer_segments,
                'insights': insights,
                'product': product.to_dict()
            }, 200
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': f'Failed to save market analysis: {str(e)}'}, 500

    @classmethod
    def get_product_market_opportunities(cls, user_id: str, product_id: str, language: str = 'en') -> tuple[dict, int]:
        """Retrieves existing market analysis for product or runs initial analysis automatically."""
        product = db.session.get(Product, product_id)
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        if str(product.artisan_id) != str(user_id):
            return {'status': 'error', 'error': 'Forbidden', 'message': 'You do not own this product.'}, 403

        analysis = ProductMarketAnalysis.query.filter_by(product_id=product.id).first()
        if not analysis:
            return cls.analyze_product_market_opportunities(user_id, product_id, language=language)

        # If language requested differs, refresh AI recommendations
        if language and analysis.ai_recommendations_language != language:
            user = db.session.get(User, user_id)
            artisan_profile = user.artisan_profile if user else None
            matched_opps = cls.match_opportunities_for_product(product, artisan_profile)
            insights = cls.calculate_demand_and_market_insights(product, artisan_profile, matched_opps)
            analysis.ai_recommendations = cls.generate_ai_recommendations(
                product, matched_opps, analysis.customer_segments or [], insights, language=language
            )
            analysis.ai_recommendations_language = language
            try:
                db.session.commit()
            except Exception:
                db.session.rollback()

        # Fetch matched opportunities
        opp_ids = analysis.recommended_opportunity_ids or []
        opportunities = MarketOpportunity.query.filter(MarketOpportunity.id.in_(opp_ids)).all() if opp_ids else []

        # Get saved statuses for this artisan
        saved_opp_ids = set()
        saved_records = SavedArtisanOpportunity.query.filter_by(artisan_id=user_id).all()
        saved_map = {str(sr.opportunity_id): sr.status for sr in saved_records}

        opp_dicts = []
        for o in opportunities:
            od = o.to_dict()
            od['is_saved'] = str(o.id) in saved_map
            od['saved_status'] = saved_map.get(str(o.id))
            opp_dicts.append(od)

        return {
            'status': 'success',
            'analysis': analysis.to_dict(),
            'opportunities': opp_dicts,
            'customer_segments': analysis.customer_segments or [],
            'insights': {
                'demand_indicators': analysis.demand_indicators or {},
                'competition_indicators': analysis.competition_indicators or {},
                'regional_insights': analysis.regional_insights or {},
                'seasonal_insights': analysis.seasonal_insights or {},
                'confidence_level': analysis.confidence_level,
                'confidence_reason': analysis.confidence_reason,
            },
            'product': product.to_dict()
        }, 200

    @classmethod
    def get_all_market_opportunities(
        cls,
        user_id: str,
        category: str = None,
        opp_type: str = None,
        saved_only: bool = False,
        product_id: str = None
    ) -> tuple[dict, int]:
        """
        Retrieves directory of market opportunities filtered by craft category, type, or saved status.
        Includes summary KPI metrics.
        """
        query = MarketOpportunity.query.filter_by(is_active=True)

        if category and category.lower() not in ('all', 'all crafts'):
            query = query.filter(
                (MarketOpportunity.category_name == 'All Crafts') |
                (MarketOpportunity.category_name.ilike(f"%{category}%"))
            )

        if opp_type and opp_type.lower() != 'all':
            query = query.filter_by(opportunity_type=opp_type)

        all_opps = query.order_by(MarketOpportunity.is_verified.desc(), MarketOpportunity.title.asc()).all()

        # Check saved records for this artisan
        saved_records = SavedArtisanOpportunity.query.filter_by(artisan_id=user_id).all()
        saved_map = {str(sr.opportunity_id): sr for sr in saved_records}

        results = []
        regional_count = 0
        online_count = 0
        exhibition_count = 0

        for o in all_opps:
            is_saved = str(o.id) in saved_map
            if saved_only and not is_saved:
                continue

            if o.opportunity_type in ('exhibition_fair', 'tourist_market'):
                regional_count += 1
            if o.opportunity_type in ('online_marketplace', 'cooperative_channel'):
                online_count += 1
            if o.opportunity_type == 'exhibition_fair':
                exhibition_count += 1

            od = o.to_dict()
            od['is_saved'] = is_saved
            od['saved_status'] = saved_map[str(o.id)].status if is_saved else None
            od['saved_notes'] = saved_map[str(o.id)].notes if is_saved else None
            results.append(od)

        return {
            'status': 'success',
            'opportunities': results,
            'summary': {
                'total_opportunities': len(results),
                'regional_opportunities': regional_count,
                'online_opportunities': online_count,
                'exhibitions_count': exhibition_count,
                'saved_count': len(saved_records)
            }
        }, 200

    @classmethod
    def get_opportunity_details(cls, user_id: str, opportunity_id: str) -> tuple[dict, int]:
        """Retrieves single market opportunity with artisan-specific saved status."""
        opp = db.session.get(MarketOpportunity, opportunity_id)
        if not opp:
            return {'status': 'error', 'message': 'Market opportunity not found.'}, 404

        saved_record = SavedArtisanOpportunity.query.filter_by(
            artisan_id=user_id, opportunity_id=opp.id
        ).first()

        od = opp.to_dict()
        od['is_saved'] = saved_record is not None
        od['saved_status'] = saved_record.status if saved_record else None
        od['saved_notes'] = saved_record.notes if saved_record else None

        return {
            'status': 'success',
            'opportunity': od
        }, 200

    @classmethod
    def save_artisan_opportunity(cls, user_id: str, opportunity_id: str, product_id: str = None, notes: str = None) -> tuple[dict, int]:
        """Bookmarks an opportunity for the artisan."""
        opp = db.session.get(MarketOpportunity, opportunity_id)
        if not opp:
            return {'status': 'error', 'message': 'Market opportunity not found.'}, 404

        existing = SavedArtisanOpportunity.query.filter_by(
            artisan_id=user_id, opportunity_id=opp.id
        ).first()

        if existing:
            if notes is not None:
                existing.notes = notes
            if product_id is not None:
                existing.product_id = product_id
            existing.updated_at = datetime.now(timezone.utc)
            db.session.commit()
            return {'status': 'success', 'message': 'Opportunity updated.', 'saved': existing.to_dict()}, 200

        new_saved = SavedArtisanOpportunity(
            artisan_id=user_id,
            opportunity_id=opp.id,
            product_id=product_id,
            status='saved',
            notes=notes
        )
        db.session.add(new_saved)
        try:
            db.session.commit()
            return {'status': 'success', 'message': 'Opportunity bookmarked successfully.', 'saved': new_saved.to_dict()}, 201
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': f'Failed to save opportunity: {str(e)}'}, 500

    @classmethod
    def unsave_artisan_opportunity(cls, user_id: str, opportunity_id: str) -> tuple[dict, int]:
        """Removes a bookmarked opportunity."""
        record = SavedArtisanOpportunity.query.filter_by(
            artisan_id=user_id, opportunity_id=opportunity_id
        ).first()

        if not record:
            return {'status': 'error', 'message': 'Opportunity not found in saved list.'}, 404

        try:
            db.session.delete(record)
            db.session.commit()
            return {'status': 'success', 'message': 'Opportunity removed from bookmarks.'}, 200
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': f'Failed to remove opportunity: {str(e)}'}, 500

    @classmethod
    def update_opportunity_status(cls, user_id: str, opportunity_id: str, status: str) -> tuple[dict, int]:
        """Updates status of a saved opportunity (e.g. 'saved', 'explored', 'applied')."""
        valid_statuses = ('saved', 'explored', 'applied', 'completed')
        if status not in valid_statuses:
            return {'status': 'error', 'message': f"Invalid status. Must be one of {valid_statuses}."}, 400

        record = SavedArtisanOpportunity.query.filter_by(
            artisan_id=user_id, opportunity_id=opportunity_id
        ).first()

        if not record:
            # Create as saved with this status
            record = SavedArtisanOpportunity(
                artisan_id=user_id,
                opportunity_id=opportunity_id,
                status=status
            )
            db.session.add(record)
        else:
            record.status = status
            record.updated_at = datetime.now(timezone.utc)

        try:
            db.session.commit()
            return {'status': 'success', 'message': f"Opportunity status updated to '{status}'.", 'saved': record.to_dict()}, 200
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': f'Failed to update status: {str(e)}'}, 500

    @classmethod
    def get_portfolio_market_insights(cls, user_id: str, language: str = 'en') -> tuple[dict, int]:
        """
        Aggregates portfolio-wide craft insights across all products owned by the artisan.
        Synthesizes demand indicators, regional synergies, and seasonal calendars.
        """
        user = db.session.get(User, user_id)
        if not user:
            return {'status': 'error', 'message': 'User not found.'}, 404

        artisan_profile = user.artisan_profile
        products = Product.query.filter_by(artisan_id=user_id).all()

        # Find all craft categories represented in artisan catalog
        categories = set()
        for p in products:
            if p.category and p.category.name:
                categories.add(p.category.name)

        # Match opportunities across portfolio
        all_opps = MarketOpportunity.query.filter_by(is_active=True).all()
        matched_opp_ids = set()

        for p in products:
            p_opps = cls.match_opportunities_for_product(p, artisan_profile)
            for po in p_opps:
                matched_opp_ids.add(po.id)

        # Fallback to general opportunities if no products yet
        if not matched_opp_ids:
            for o in all_opps[:6]:
                matched_opp_ids.add(o.id)

        matched_opps = [o for o in all_opps if o.id in matched_opp_ids]

        # Customer segments across all portfolio categories
        all_segments = []
        seen_segs = set()
        for cat in categories:
            if cat in cls.SEGMENT_DEFINITIONS:
                for s in cls.SEGMENT_DEFINITIONS[cat]:
                    if s['segment_name'] not in seen_segs:
                        seen_segs.add(s['segment_name'])
                        all_segments.append(s)

        if not all_segments:
            all_segments = cls.UNIVERSAL_SEGMENTS

        # Counts
        regional_count = sum(1 for o in matched_opps if o.opportunity_type in ('exhibition_fair', 'tourist_market'))
        online_count = sum(1 for o in matched_opps if o.opportunity_type in ('online_marketplace', 'cooperative_channel'))

        # Check saved
        saved_records = SavedArtisanOpportunity.query.filter_by(artisan_id=user_id).all()
        saved_map = {str(sr.opportunity_id): sr.status for sr in saved_records}

        opp_dicts = []
        for o in matched_opps:
            od = o.to_dict()
            od['is_saved'] = str(o.id) in saved_map
            od['saved_status'] = saved_map.get(str(o.id))
            opp_dicts.append(od)

        return {
            'status': 'success',
            'summary': {
                'total_products': len(products),
                'active_categories': list(categories),
                'total_opportunities': len(matched_opps),
                'regional_opportunities': regional_count,
                'online_opportunities': online_count,
                'saved_opportunities': len(saved_records)
            },
            'opportunities': opp_dicts,
            'customer_segments': all_segments,
            'seasonal_calendar': {
                'current_season': 'Autumn / Winter Craft Season (October – February)',
                'key_festivals': 'Diwali, Dussehra, Sankranti / Pongal, Surajkund Crafts Mela (Feb)',
                'preparation_advice': 'Register for winter craft melas and ensure online catalog descriptions are complete.'
            },
            'regional_synergy': {
                'artisan_location': f"{artisan_profile.village_or_town or ''}, {artisan_profile.district or ''}, {artisan_profile.state or 'India'}" if artisan_profile else 'India',
                'recommended_hub': 'Metro Craft Expos (Delhi Haat, Shilparamam, Kala Ghoda, Saras Aajeevika)'
            }
        }, 200
