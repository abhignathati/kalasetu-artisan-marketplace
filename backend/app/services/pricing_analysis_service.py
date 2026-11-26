"""
Evidence-Based Market Price Analysis Service.
Calculates fair, sustainable selling prices for traditional artisans by synthesizing:
1. Transparent production costs (raw materials, labor hours x fair living wage, packaging, overhead).
2. Verified market comparable benchmarks (government co-ops, TRIFED, State Emporiums, fair-trade platforms).
3. Grounded AI explanations in Telugu, Hindi, and English protecting artisans from predatory underpricing.
"""
import os
import json
import statistics
import requests
from datetime import datetime, timezone
from flask import current_app
from extensions import db
from app.models.product import Product, ProductPricingAnalysis, MarketPriceBenchmark
from app.models.user import User


class PricingAnalysisService:
    """Orchestrates market comparable research, cost-plus calculation, and AI explanation."""

    DEFAULT_HOURLY_RATE = 100.0  # INR fair hourly wage baseline
    DEFAULT_MARGIN_PERCENT = 25.0  # Fair artisan profit margin

    LANGUAGE_NAMES = {
        'te': 'Telugu (తెలుగు)',
        'hi': 'Hindi (हिन्दी)',
        'en': 'English'
    }

    @classmethod
    def get_market_comparables(cls, product: Product) -> list[MarketPriceBenchmark]:
        """
        Finds relevant, verified market comparable benchmarks for a product.
        Matches on:
        1. Custom benchmarks linked directly to this product.
        2. Cluster benchmarks matching craft type / title keywords.
        3. Category benchmarks matching product category.
        """
        # 1. Product-specific benchmarks (added by artisan or previously saved)
        specific_benchmarks = []
        if getattr(product, 'id', None):
            specific_query = MarketPriceBenchmark.query.filter_by(product_id=product.id)
            specific_benchmarks = specific_query.all()

        # 2. Global benchmarks (product_id IS NULL)
        global_query = MarketPriceBenchmark.query.filter(MarketPriceBenchmark.product_id.is_(None))

        # Check craft type or title keywords
        keywords = []
        if getattr(product, 'title', None):
            for word in str(product.title).split():
                clean_word = word.strip().lower()
                if len(clean_word) > 3 and clean_word not in ('handcrafted', 'traditional', 'authentic', 'piece', 'item'):
                    keywords.append(clean_word)

        if getattr(product, 'materials', None):
            mats = product.materials if isinstance(product.materials, list) else [str(product.materials)]
            for mat in mats:
                if len(str(mat).strip()) > 2:
                    keywords.append(str(mat).strip().lower())

        cat_name = None
        if getattr(product, 'category', None) and getattr(product.category, 'name', None):
            cat_name = product.category.name
        elif getattr(product, 'category_id', None):
            from app.models.product import Category
            try:
                cat_obj = db.session.get(Category, product.category_id)
                if cat_obj:
                    cat_name = cat_obj.name
            except Exception:
                pass
        elif getattr(product, 'category_name', None):
            cat_name = product.category_name

        # Filter global benchmarks by category or keywords
        matched_globals = []
        all_globals = global_query.all()

        for bm in all_globals:
            is_match = False
            # Category match (exact or substring, case-insensitive)
            if cat_name and bm.category_name:
                c1 = cat_name.lower().strip()
                c2 = bm.category_name.lower().strip()
                if c1 == c2 or c1 in c2 or c2 in c1:
                    is_match = True

            # Keyword / craft type match
            if bm.craft_type:
                craft_lower = bm.craft_type.lower()
                for kw in keywords:
                    if kw in craft_lower or craft_lower in kw:
                        is_match = True
                        break

            if bm.comparable_title:
                title_lower = bm.comparable_title.lower()
                for kw in keywords:
                    if kw in title_lower:
                        is_match = True
                        break

            if is_match:
                matched_globals.append(bm)

        # Combine specific + matched globals, preserving uniqueness
        combined = list(specific_benchmarks)
        seen_ids = {str(b.id) for b in specific_benchmarks}

        for bm in matched_globals:
            if str(bm.id) not in seen_ids:
                combined.append(bm)
                seen_ids.add(str(bm.id))

        return combined

    @classmethod
    def calculate_market_statistics(cls, comparables: list[MarketPriceBenchmark]) -> dict:
        """
        Calculates lowest, average, median, and highest observed market prices.
        Computes data confidence level based on sample size and relevance.
        """
        if not comparables:
            return {
                'lowest_price': None,
                'average_price': None,
                'median_price': None,
                'highest_price': None,
                'sample_count': 0,
                'confidence_level': 'insufficient_data',
                'explanation': 'Market data is currently insufficient for a reliable recommendation.'
            }

        prices = [float(c.observed_price) for c in comparables if c.observed_price and float(c.observed_price) > 0]
        if not prices:
            return {
                'lowest_price': None,
                'average_price': None,
                'median_price': None,
                'highest_price': None,
                'sample_count': 0,
                'confidence_level': 'insufficient_data',
                'explanation': 'Market data is currently insufficient for a reliable recommendation.'
            }

        sample_count = len(prices)
        lowest = min(prices)
        highest = max(prices)
        avg = round(sum(prices) / sample_count, 2)
        med = round(statistics.median(prices), 2)

        if sample_count >= 3:
            confidence = 'high'
        elif sample_count >= 1:
            confidence = 'medium'
        else:
            confidence = 'insufficient_data'

        return {
            'lowest_price': lowest,
            'average_price': avg,
            'median_price': med,
            'highest_price': highest,
            'sample_count': sample_count,
            'confidence_level': confidence,
            'explanation': f'Analysis based on {sample_count} verified artisan benchmark observations.'
        }

    @classmethod
    def compute_fair_pricing(cls, cost_inputs: dict, market_stats: dict, current_base_price: float = None) -> dict:
        """
        Synthesizes transparent cost-plus accounting with market evidence.
        Guarantees living wage floor and prevents exploitative underpricing.
        """
        mat_cost = max(0.0, float(cost_inputs.get('material_cost') or 0.0))
        labor_hours = max(0.0, float(cost_inputs.get('labor_hours') or 0.0))
        hourly_rate = max(0.0, float(cost_inputs.get('hourly_rate') or cls.DEFAULT_HOURLY_RATE))
        packaging_cost = max(0.0, float(cost_inputs.get('packaging_cost') or 0.0))
        other_cost = max(0.0, float(cost_inputs.get('other_cost') or 0.0))
        margin_pct = max(0.0, min(100.0, float(cost_inputs.get('desired_margin_percent') or cls.DEFAULT_MARGIN_PERCENT)))

        labor_cost = round(labor_hours * hourly_rate, 2)
        total_production_cost = round(mat_cost + labor_cost + packaging_cost + other_cost, 2)

        # Baseline fair price before market adjustment
        profit_amount = round(total_production_cost * (margin_pct / 100.0), 2)
        cost_plus_fair_price = round(total_production_cost + profit_amount, 2)

        # Living wage floor: minimum 15% margin over total cost
        cost_floor = round(total_production_cost * 1.15, 2)

        market_avg = market_stats.get('average_price')
        market_min = market_stats.get('lowest_price')
        market_max = market_stats.get('highest_price')

        if market_avg is not None and market_avg > 0:
            # Case A: Market data available
            if cost_plus_fair_price < market_avg:
                # Artisan is underpricing relative to market!
                # Weight cost-plus and market average to capture fair value
                suggested_price = round((cost_plus_fair_price * 0.45) + (market_avg * 0.55), -1)
                suggested_min = max(cost_floor, round(market_min, -1) if market_min else cost_floor)
                suggested_max = round(max(market_max or (suggested_price * 1.25), suggested_price * 1.15), -1)
            else:
                # Artisan's cost is premium / higher complexity
                suggested_price = round(cost_plus_fair_price, -1)
                suggested_min = round(max(cost_floor, market_avg), -1)
                suggested_max = round(cost_plus_fair_price * 1.25, -1)
        else:
            # Case B: Insufficient market data - purely cost-plus driven
            suggested_price = round(max(cost_floor, cost_plus_fair_price), -1) if total_production_cost > 0 else round(current_base_price or 500.0, -1)
            suggested_min = round(cost_floor if total_production_cost > 0 else (suggested_price * 0.85), -1)
            suggested_max = round(suggested_price * 1.30, -1)

        # Ensure suggested price is within min/max bounds
        if suggested_min > suggested_max:
            suggested_max = round(suggested_min * 1.25, -1)
        suggested_price = max(suggested_min, min(suggested_price, suggested_max))

        breakdown = {
            'material_cost': mat_cost,
            'labor_hours': labor_hours,
            'hourly_rate': hourly_rate,
            'labor_cost': labor_cost,
            'packaging_cost': packaging_cost,
            'other_cost': other_cost,
            'total_production_cost': total_production_cost,
            'desired_margin_percent': margin_pct,
            'profit_margin_amount': profit_amount,
            'cost_plus_price': cost_plus_fair_price,
            'cost_floor': cost_floor,
            'suggested_price': suggested_price,
            'suggested_min_price': suggested_min,
            'suggested_max_price': suggested_max,
            'current_base_price': current_base_price,
            'market_avg': market_avg,
            'market_min': market_min,
            'market_max': market_max
        }

        return breakdown

    @classmethod
    def generate_ai_explanation(
        cls,
        product: Product,
        breakdown: dict,
        market_stats: dict,
        language: str = 'en'
    ) -> str:
        """
        Generates a transparent, grounded explanation of the pricing recommendation
        in the artisan's chosen language (te, hi, en) using Gemini or OpenAI.
        """
        gemini_key = current_app.config.get('GEMINI_API_KEY') or os.getenv('GEMINI_API_KEY')
        openai_key = current_app.config.get('OPENAI_API_KEY') or os.getenv('OPENAI_API_KEY')

        gemini_model = current_app.config.get('GEMINI_MODEL') or os.getenv('GEMINI_MODEL', 'gemini-2.5-flash')
        openai_model = current_app.config.get('OPENAI_MODEL') or os.getenv('OPENAI_MODEL', 'gpt-4o-mini')

        lang_label = cls.LANGUAGE_NAMES.get(language, 'English')

        prompt = f"""
You are an expert, ethical Indian handicraft pricing advisor dedicated to protecting marginalized artisans from middleman exploitation.

Explain this fair pricing recommendation to the artisan in {lang_label} ({language}).

PRODUCT DETAILS:
- Title: {product.title}
- Category: {product.category.name if product.category else 'Handicraft'}
- Materials: {', '.join(product.materials or []) or 'Natural Materials'}
- Artisan Base Price: ₹{breakdown.get('current_base_price') or 'Not set'}

COST BREAKDOWN:
- Raw Materials: ₹{breakdown.get('material_cost')}
- Labor: {breakdown.get('labor_hours')} hours @ ₹{breakdown.get('hourly_rate')}/hr = ₹{breakdown.get('labor_cost')}
- Packaging & Logistics: ₹{breakdown.get('packaging_cost') + breakdown.get('other_cost')}
- Total Production Cost: ₹{breakdown.get('total_production_cost')}
- Target Margin: {breakdown.get('desired_margin_percent')}%

MARKET EVIDENCE:
- Observed Benchmark Range: ₹{market_stats.get('lowest_price') or 'N/A'} - ₹{market_stats.get('highest_price') or 'N/A'}
- Market Average: ₹{market_stats.get('average_price') or 'N/A'} (based on {market_stats.get('sample_count')} verified benchmarks)

RECOMMENDATION:
- Suggested Fair Price: ₹{breakdown.get('suggested_price')}
- Recommended Fair Range: ₹{breakdown.get('suggested_min_price')} to ₹{breakdown.get('suggested_max_price')}

INSTRUCTIONS:
1. Explain concisely (3 to 4 short paragraphs) in simple, supportive language.
2. Address:
   - Why this suggested range (₹{breakdown.get('suggested_min_price')} - ₹{breakdown.get('suggested_max_price')}) ensures fair compensation for their {breakdown.get('labor_hours')} crafting hours.
   - How their price compares with verified market observations.
   - Tell them if their current price (₹{breakdown.get('current_base_price')}) risks underpricing their hard work.
   - Mention what justifies ethical buyer willingness to pay (authentic handcrafting, traditional technique, fair artisan wages).
3. Strictly do not invent fake government schemes or ungrounded statistics.
4. Output purely the plain text explanation in {lang_label}. No JSON fences, no markdown titles.
"""

        # Call Gemini if available
        if gemini_key:
            try:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{gemini_model}:generateContent?key={gemini_key}"
                headers = {'Content-Type': 'application/json'}
                body = {
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {"temperature": 0.3, "maxOutputTokens": 600}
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

        # Call OpenAI fallback if available
        if openai_key:
            try:
                url = "https://api.openai.com/v1/chat/completions"
                headers = {
                    'Content-Type': 'application/json',
                    'Authorization': f'Bearer {openai_key}'
                }
                body = {
                    "model": openai_model,
                    "messages": [
                        {"role": "system", "content": "You are a helpful, culturally grounded handicraft pricing advisor."},
                        {"role": "user", "content": prompt}
                    ],
                    "temperature": 0.3,
                    "max_tokens": 600
                }
                res = requests.post(url, headers=headers, json=body, timeout=15)
                if res.status_code == 200:
                    data = res.json()
                    choices = data.get('choices', [])
                    if choices:
                        return choices[0]['message']['content'].strip()
            except Exception:
                pass

        # Deterministic localized fallback explanation if external AI is not reachable
        return cls._get_deterministic_explanation(product, breakdown, market_stats, language)

    @classmethod
    def _get_deterministic_explanation(cls, product: Product, breakdown: dict, market_stats: dict, language: str) -> str:
        """High-quality localized template explanation ensuring 100% reliable system operation."""
        sugg = breakdown.get('suggested_price', 0)
        sugg_min = breakdown.get('suggested_min_price', 0)
        sugg_max = breakdown.get('suggested_max_price', 0)
        hours = breakdown.get('labor_hours', 0)
        rate = breakdown.get('hourly_rate', 100)
        curr = breakdown.get('current_base_price', 0)
        m_avg = market_stats.get('average_price')
        is_insufficient = market_stats.get('confidence_level') == 'insufficient_data' or not market_stats.get('sample_count')

        if language == 'te':
            if is_insufficient:
                text = (
                    "విశ్వసనీయ సిఫార్సు కోసం ప్రస్తుత మార్కెట్ డేటా సరిపోదు. "
                    f"మీరు వెచ్చించిన {hours} గంటల శ్రమ మరియు ₹{rate}/గంట న్యాయమైన వేతన లెక్కల ఆధారంగా ప్రాథమిక ధర ₹{sugg} గా (పరిధి: ₹{sugg_min} నుండి ₹{sugg_max}) సూచించబడింది. "
                    "ఈ సిఫార్సు మీ ముడిసరుకు ఖర్చులు మరియు జీవనోపాధిని కాపాడుతుంది."
                )
                return text

            text = (
                f"ఈ ఉత్పత్తిని తయారు చేయడానికి మీరు వెచ్చించిన {hours} గంటల శ్రమ మరియు ₹{rate}/గంట న్యాయమైన వేతనాన్ని పరిగణనలోకి తీసుకొని, "
                f"సరసమైన విక్రయ ధరను ₹{sugg} గా (పరిధి: ₹{sugg_min} నుండి ₹{sugg_max}) సిఫార్సు చేస్తున్నాము. "
            )
            if m_avg and curr and curr < m_avg:
                text += (
                    f"మీరు నమోదు చేసిన ప్రాథమిక ధర ₹{curr} మార్కెట్ సగటు ₹{m_avg} కంటే తక్కువగా ఉంది. "
                    f"మధ్యవర్తుల దోపిడీకి గురికాకుండా ఉండటానికి మీ శ్రమకు తగిన విలువ ఇవ్వడం చాలా ముఖ్యం. "
                )
            text += "ఈ ధర మీ ముడిసరుకు ఖర్చులు, నిరంతర శ్రమ మరియు జీవనోపాధిని కాపాడుతూ కొనుగోలుదారులకు న్యాయమైన విలువను అందిస్తుంది."
            return text

        if language == 'hi':
            if is_insufficient:
                text = (
                    "विश्वसनीय सिफारिश के लिए वर्तमान बाज़ार डेटा अपर्याप्त है। "
                    f"आपके {hours} घंटे के परिश्रम और ₹{rate}/घंटे की उचित मजदूरी लागत के आधार पर प्रारंभिक अनुशंसित मूल्य ₹{sugg} (दायरा: ₹{sugg_min} से ₹{sugg_max}) निर्धारित किया गया है। "
                    "यह आपकी उत्पादन लागत और शिल्पकारी के सम्मान को सुनिश्चित करता है।"
                )
                return text

            text = (
                f"इस हस्तनिर्मित रचना में लगे {hours} घंटे के परिश्रम और ₹{rate}/घंटे की उचित मजदूरी के आधार पर, "
                f"हम ₹{sugg} (उचित मूल्य दायरा: ₹{sugg_min} से ₹{sugg_max}) की सिफारिश करते हैं। "
            )
            if m_avg and curr and curr < m_avg:
                text += (
                    f"आपकी दर्ज की गई कीमत ₹{curr} बाज़ार के औसत मूल्य ₹{m_avg} से कम है। "
                    f"बिचौलियों के शोषण से बचने और अपनी पारंपरिक कला का सही मूल्य पाने के लिए उचित मूल्य तय करना आवश्यक है। "
                )
            text += "यह मूल्य निर्धारण आपकी कच्ची सामग्री, पैकेजिंग और वास्तविक कलात्मक कौशल का सम्मान करते हुए खरीदारों के लिए भी पारदर्शी और स्वीकार्य है।"
            return text

        # English default
        if is_insufficient:
            text = (
                "Market data is currently insufficient for a reliable recommendation. "
                f"Based on your stated {hours} hours of crafting at a baseline fair wage of ₹{rate}/hour and material inputs, "
                f"an initial cost-plus selling price of ₹{sugg} (estimated fair range: ₹{sugg_min} – ₹{sugg_max}) is suggested to protect your living wage."
            )
            return text

        text = (
            f"Based on your {hours} hours of dedicated handcrafting at a fair living wage of ₹{rate}/hour and material inputs, "
            f"we recommend a fair market selling price of ₹{sugg} (healthy range: ₹{sugg_min} – ₹{sugg_max}). "
        )
        if m_avg and curr and curr < m_avg:
            text += (
                f"Your current entered price of ₹{curr} is below the observed market benchmark average of ₹{m_avg}. "
                f"To protect yourself from predatory middleman discounting, adjusting closer to ₹{sugg} ensures you receive direct, dignified income. "
            )
        text += "Ethical patrons value genuine artisanal heritage and authentic crafting hours; this breakdown transparently demonstrates the true value of your work."
        return text

    @classmethod
    def analyze_product_pricing(
        cls,
        user_id: str,
        product_id: str = None,
        product_data: dict = None,
        cost_overrides: dict = None,
        language: str = 'en'
    ) -> tuple[dict, int]:
        """
        Executes full evidence-based pricing analysis:
        Supports both existing products (by product_id) and uncreated draft products (by product_data).
        1. Checks artisan ownership or validates category for new products.
        2. Gathers/updates production cost parameters.
        3. Retrieves verified market benchmarks.
        4. Calculates statistical range and fair price recommendation.
        5. Generates AI explanation in target language.
        6. Persists analysis to PostgreSQL when product_id is provided.
        """
        cost_overrides = cost_overrides or {}

        # -------------------------------------------------------------
        # Mode A: Existing saved product
        # -------------------------------------------------------------
        if product_id and str(product_id).lower() not in ('none', 'preview', 'new'):
            product = db.session.get(Product, product_id)
            if not product:
                return {'status': 'error', 'message': 'Product not found.'}, 404

            if str(product.artisan_id) != str(user_id):
                return {'status': 'error', 'error': 'Forbidden', 'message': 'You do not own this product.'}, 403

            # Fetch existing analysis if present to preserve previous cost inputs
            existing_analysis = ProductPricingAnalysis.query.filter_by(product_id=product.id).first()

            cost_inputs = {
                'material_cost': cost_overrides.get('material_cost', existing_analysis.material_cost if existing_analysis else (float(product.base_price or 0) * 0.35)),
                'labor_hours': cost_overrides.get('labor_hours', existing_analysis.labor_hours if existing_analysis else 8.0),
                'hourly_rate': cost_overrides.get('hourly_rate', existing_analysis.hourly_rate if existing_analysis else cls.DEFAULT_HOURLY_RATE),
                'packaging_cost': cost_overrides.get('packaging_cost', existing_analysis.packaging_cost if existing_analysis else 50.0),
                'other_cost': cost_overrides.get('other_cost', existing_analysis.other_cost if existing_analysis else 30.0),
                'desired_margin_percent': cost_overrides.get('desired_margin_percent', existing_analysis.desired_margin_percent if existing_analysis else cls.DEFAULT_MARGIN_PERCENT),
            }

            # 1. Fetch market benchmarks
            comparables = cls.get_market_comparables(product)

            # 2. Compute market statistics
            market_stats = cls.calculate_market_statistics(comparables)

            # 3. Compute fair price breakdown
            breakdown = cls.compute_fair_pricing(cost_inputs, market_stats, current_base_price=float(product.base_price or 0))

            # 4. Generate AI explanation
            ai_explanation = cls.generate_ai_explanation(product, breakdown, market_stats, language=language)

            # 5. Save or update analysis in PostgreSQL
            if not existing_analysis:
                existing_analysis = ProductPricingAnalysis(
                    product_id=product.id,
                    artisan_id=product.artisan_id,
                )
                db.session.add(existing_analysis)

            existing_analysis.material_cost = breakdown['material_cost']
            existing_analysis.labor_hours = breakdown['labor_hours']
            existing_analysis.hourly_rate = breakdown['hourly_rate']
            existing_analysis.packaging_cost = breakdown['packaging_cost']
            existing_analysis.other_cost = breakdown['other_cost']
            existing_analysis.desired_margin_percent = breakdown['desired_margin_percent']
            existing_analysis.total_production_cost = breakdown['total_production_cost']
            existing_analysis.calculated_fair_price = breakdown['cost_plus_price']

            existing_analysis.market_min_price = market_stats['lowest_price']
            existing_analysis.market_avg_price = market_stats['average_price']
            existing_analysis.market_max_price = market_stats['highest_price']
            existing_analysis.market_sample_count = market_stats['sample_count']
            existing_analysis.confidence_level = market_stats['confidence_level']

            existing_analysis.suggested_min_price = breakdown['suggested_min_price']
            existing_analysis.suggested_max_price = breakdown['suggested_max_price']
            existing_analysis.suggested_price = breakdown['suggested_price']

            existing_analysis.price_breakdown = breakdown
            existing_analysis.ai_explanation = ai_explanation
            existing_analysis.ai_explanation_language = language
            existing_analysis.updated_at = datetime.now(timezone.utc)

            # Also update product.suggested_market_price and market_price_insights
            product.suggested_market_price = breakdown['suggested_price']
            product.market_price_insights = ai_explanation
            product.updated_at = datetime.now(timezone.utc)

            try:
                db.session.commit()
                return {
                    'status': 'success',
                    'analysis': existing_analysis.to_dict(),
                    'comparables': [c.to_dict() for c in comparables],
                    'market_stats': market_stats,
                    'breakdown': breakdown,
                    'product': product.to_dict()
                }, 200
            except Exception as e:
                db.session.rollback()
                return {'status': 'error', 'message': f'Failed to persist pricing analysis: {str(e)}'}, 500

        # -------------------------------------------------------------
        # Mode B: Uncreated product (draft in Add Product form)
        # -------------------------------------------------------------
        p_data = product_data or {}
        cat_id = p_data.get('category_id')
        cat_name = p_data.get('category_name')

        if not cat_id and not cat_name:
            return {'status': 'error', 'message': 'Craft category is required for market price analysis.'}, 400

        category = None
        if cat_id:
            from app.models.product import Category
            try:
                category = db.session.get(Category, cat_id)
            except Exception:
                pass

        class CategoryStub:
            def __init__(self, name):
                self.name = name

        resolved_cat = category or (CategoryStub(cat_name) if cat_name else CategoryStub('Handicrafts'))

        class TransientProduct:
            def __init__(self, title, cat, cat_id, mats, desc, base_p, art_id):
                self.id = None
                self.title = title or ''
                self.category = cat
                self.category_id = cat_id
                self.category_name = cat.name if cat else ''
                if isinstance(mats, list):
                    self.materials = mats
                elif isinstance(mats, str) and mats.strip():
                    self.materials = [m.strip() for m in mats.split(',') if m.strip()]
                else:
                    self.materials = []
                self.description = desc or ''
                try:
                    self.base_price = float(base_p) if base_p is not None and str(base_p).strip() != '' else 0.0
                except (ValueError, TypeError):
                    self.base_price = 0.0
                self.artisan_id = art_id
                self.suggested_market_price = None
                self.market_price_insights = None

            def to_dict(self):
                return {
                    'id': None,
                    'title': self.title,
                    'category_id': self.category_id,
                    'category_name': self.category_name,
                    'materials': self.materials,
                    'base_price': self.base_price,
                    'description': self.description
                }

        transient_product = TransientProduct(
            title=p_data.get('title', ''),
            cat=resolved_cat,
            cat_id=category.id if category else None,
            mats=p_data.get('materials', []),
            desc=p_data.get('description', ''),
            base_p=p_data.get('base_price'),
            art_id=user_id
        )

        cost_inputs = {
            'material_cost': cost_overrides.get('material_cost', (float(transient_product.base_price or 0) * 0.35) if transient_product.base_price else 250.0),
            'labor_hours': cost_overrides.get('labor_hours', 8.0),
            'hourly_rate': cost_overrides.get('hourly_rate', cls.DEFAULT_HOURLY_RATE),
            'packaging_cost': cost_overrides.get('packaging_cost', 50.0),
            'other_cost': cost_overrides.get('other_cost', 30.0),
            'desired_margin_percent': cost_overrides.get('desired_margin_percent', cls.DEFAULT_MARGIN_PERCENT),
        }

        # 1. Fetch market benchmarks
        comparables = cls.get_market_comparables(transient_product)

        # 2. Compute market statistics
        market_stats = cls.calculate_market_statistics(comparables)

        # 3. Compute fair price breakdown
        breakdown = cls.compute_fair_pricing(cost_inputs, market_stats, current_base_price=float(transient_product.base_price or 0))

        # 4. Generate AI explanation
        ai_explanation = cls.generate_ai_explanation(transient_product, breakdown, market_stats, language=language)

        analysis_dict = {
            'id': None,
            'product_id': None,
            'artisan_id': str(user_id),
            'material_cost': breakdown['material_cost'],
            'labor_hours': breakdown['labor_hours'],
            'hourly_rate': breakdown['hourly_rate'],
            'packaging_cost': breakdown['packaging_cost'],
            'other_cost': breakdown['other_cost'],
            'desired_margin_percent': breakdown['desired_margin_percent'],
            'total_production_cost': breakdown['total_production_cost'],
            'calculated_fair_price': breakdown['cost_plus_price'],
            'market_min_price': market_stats['lowest_price'],
            'market_avg_price': market_stats['average_price'],
            'market_max_price': market_stats['highest_price'],
            'market_sample_count': market_stats['sample_count'],
            'confidence_level': market_stats['confidence_level'],
            'suggested_min_price': breakdown['suggested_min_price'],
            'suggested_max_price': breakdown['suggested_max_price'],
            'suggested_price': breakdown['suggested_price'],
            'confirmed_price': None,
            'price_breakdown': breakdown,
            'ai_explanation': ai_explanation,
            'ai_explanation_language': language,
            'created_at': datetime.now(timezone.utc).isoformat(),
            'updated_at': datetime.now(timezone.utc).isoformat(),
        }

        return {
            'status': 'success',
            'analysis': analysis_dict,
            'comparables': [c.to_dict() for c in comparables],
            'market_stats': market_stats,
            'breakdown': breakdown,
            'product': transient_product.to_dict()
        }, 200
        existing_analysis.updated_at = datetime.now(timezone.utc)

        # Also update product.suggested_market_price and market_price_insights
        product.suggested_market_price = breakdown['suggested_price']
        product.market_price_insights = ai_explanation
        product.updated_at = datetime.now(timezone.utc)

        try:
            db.session.commit()
            return {
                'status': 'success',
                'analysis': existing_analysis.to_dict(),
                'comparables': [c.to_dict() for c in comparables],
                'market_stats': market_stats,
                'breakdown': breakdown,
                'product': product.to_dict()
            }, 200
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': f'Failed to persist pricing analysis: {str(e)}'}, 500

    @classmethod
    def get_product_pricing(cls, user_id: str, product_id: str, language: str = 'en') -> tuple[dict, int]:
        """Retrieves existing pricing analysis or generates initial analysis if not yet run."""
        product = db.session.get(Product, product_id)
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        if str(product.artisan_id) != str(user_id):
            return {'status': 'error', 'error': 'Forbidden', 'message': 'You do not own this product.'}, 403

        analysis = ProductPricingAnalysis.query.filter_by(product_id=product.id).first()
        comparables = cls.get_market_comparables(product)
        market_stats = cls.calculate_market_statistics(comparables)

        if not analysis:
            # First time opening pricing section: run automated initial analysis
            return cls.analyze_product_pricing(user_id, product_id, language=language)

        # If language requested differs from stored explanation language, update explanation
        if language and analysis.ai_explanation_language != language:
            analysis.ai_explanation = cls.generate_ai_explanation(
                product, analysis.price_breakdown or {}, market_stats, language=language
            )
            analysis.ai_explanation_language = language
            try:
                db.session.commit()
            except Exception:
                db.session.rollback()

        return {
            'status': 'success',
            'analysis': analysis.to_dict(),
            'comparables': [c.to_dict() for c in comparables],
            'market_stats': market_stats,
            'breakdown': analysis.price_breakdown or {},
            'product': product.to_dict()
        }, 200

    @classmethod
    def update_production_costs(cls, user_id: str, product_id: str, cost_inputs: dict, language: str = 'en') -> tuple[dict, int]:
        """Updates cost parameters and immediately recalculates recommendations."""
        return cls.analyze_product_pricing(user_id, product_id, cost_overrides=cost_inputs, language=language)

    @classmethod
    def confirm_final_price(cls, user_id: str, product_id: str, confirmed_price: float) -> tuple[dict, int]:
        """
        Artisan confirms and applies the final selling price.
        Updates product.base_price, product.suggested_market_price, and analysis.confirmed_price.
        """
        try:
            confirmed_price = round(float(confirmed_price), 2)
            if confirmed_price < 0:
                return {'status': 'error', 'message': 'Confirmed selling price cannot be negative.'}, 400
        except (ValueError, TypeError):
            return {'status': 'error', 'message': 'Confirmed price must be a valid number.'}, 400

        product = db.session.get(Product, product_id)
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        if str(product.artisan_id) != str(user_id):
            return {'status': 'error', 'error': 'Forbidden', 'message': 'You do not own this product.'}, 403

        analysis = ProductPricingAnalysis.query.filter_by(product_id=product.id).first()
        if analysis:
            analysis.confirmed_price = confirmed_price
            analysis.updated_at = datetime.now(timezone.utc)

        # Update live product pricing
        product.base_price = confirmed_price
        product.suggested_market_price = confirmed_price
        product.updated_at = datetime.now(timezone.utc)

        try:
            db.session.commit()
            return {
                'status': 'success',
                'message': f'Confirmed selling price of ₹{confirmed_price} applied to your product listing.',
                'confirmed_price': confirmed_price,
                'product': product.to_dict(),
                'analysis': analysis.to_dict() if analysis else None
            }, 200
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': f'Failed to update final price: {str(e)}'}, 500

    @classmethod
    def add_market_comparable(cls, user_id: str, product_id: str, data: dict) -> tuple[dict, int]:
        """Allows artisan to add their own verified local market observation."""
        product = db.session.get(Product, product_id)
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        if str(product.artisan_id) != str(user_id):
            return {'status': 'error', 'error': 'Forbidden', 'message': 'You do not own this product.'}, 403

        source_name = str(data.get('source_name', '')).strip()
        title = str(data.get('comparable_title', '')).strip()
        if not source_name or not title:
            return {'status': 'error', 'message': 'Source name and comparable item title are required.'}, 400

        try:
            price = round(float(data.get('observed_price', 0)), 2)
            if price <= 0:
                return {'status': 'error', 'message': 'Observed market price must be greater than zero.'}, 400
        except (ValueError, TypeError):
            return {'status': 'error', 'message': 'Observed price must be a valid number.'}, 400

        analysis = ProductPricingAnalysis.query.filter_by(product_id=product.id).first()

        benchmark = MarketPriceBenchmark(
            product_id=product.id,
            pricing_analysis_id=analysis.id if analysis else None,
            source_name=source_name[:150],
            comparable_title=title[:255],
            category_name=product.category.name if product.category else None,
            craft_type=data.get('craft_type', product.dimensions or 'Handicraft'),
            observed_price=price,
            region=data.get('region', 'Local Market'),
            source_url=data.get('source_url'),
            is_verified=True,
            is_artisan_entry=True
        )
        db.session.add(benchmark)

        try:
            db.session.commit()
            # Trigger re-analysis with new benchmark
            cls.analyze_product_pricing(user_id, product_id)
            return {
                'status': 'success',
                'message': 'Market comparable benchmark added successfully.',
                'benchmark': benchmark.to_dict()
            }, 201
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': f'Failed to add market benchmark: {str(e)}'}, 500

    @classmethod
    def delete_market_comparable(cls, user_id: str, product_id: str, benchmark_id: str) -> tuple[dict, int]:
        """Allows artisan to delete a manually entered comparable benchmark."""
        product = db.session.get(Product, product_id)
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        if str(product.artisan_id) != str(user_id):
            return {'status': 'error', 'error': 'Forbidden', 'message': 'You do not own this product.'}, 403

        benchmark = db.session.get(MarketPriceBenchmark, benchmark_id)
        if not benchmark or str(benchmark.product_id) != str(product.id):
            return {'status': 'error', 'message': 'Comparable benchmark record not found.'}, 404

        try:
            db.session.delete(benchmark)
            db.session.commit()
            # Trigger re-analysis after deletion
            cls.analyze_product_pricing(user_id, product_id)
            return {'status': 'success', 'message': 'Comparable benchmark removed.'}, 200
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': f'Failed to remove benchmark: {str(e)}'}, 500
