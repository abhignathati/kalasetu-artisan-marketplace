-- ========================================================
-- AI-Driven Market Linkage & Smart Cataloging for Marginalized Artisans
-- Migration: 007_milestone_9_market_opportunities.sql
-- Safe, repeatable, non-destructive migration for Market Opportunities & Insights
-- ========================================================

-- 1. Create market_opportunities table
CREATE TABLE IF NOT EXISTS market_opportunities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(255) NOT NULL,
    opportunity_type VARCHAR(50) NOT NULL, -- 'exhibition_fair', 'state_emporium', 'tourist_market', 'online_marketplace', 'cooperative_channel'
    category_name VARCHAR(100),            -- e.g. 'Handloom & Textiles', 'Pottery & Ceramics', 'All Crafts'
    craft_types TEXT[],                    -- e.g. ARRAY['Pochampally Ikat Silk', 'Mangalagiri Cotton']
    location VARCHAR(200) NOT NULL,        -- e.g. 'Faridabad, Haryana', 'Hyderabad, Telangana', 'Pan-India Online'
    state_or_region VARCHAR(100) NOT NULL, -- e.g. 'Telangana', 'Delhi NCR', 'Pan-India'
    organizer_or_source VARCHAR(200) NOT NULL,
    source_url VARCHAR(500),
    description TEXT NOT NULL,
    target_customer_segments TEXT[],       -- e.g. ARRAY['Festive Shoppers', 'Heritage Collectors']
    seasonal_timing VARCHAR(150),          -- e.g. 'October - February (Festive Season)', 'Annual February'
    price_tier VARCHAR(50) DEFAULT 'all',  -- 'budget', 'mid_range', 'premium', 'all'
    is_verified BOOLEAN DEFAULT TRUE,
    is_active BOOLEAN DEFAULT TRUE,
    evidence_notes TEXT,
    last_verified_date DATE DEFAULT CURRENT_DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_market_opps_category ON market_opportunities(category_name);
CREATE INDEX IF NOT EXISTS idx_market_opps_region ON market_opportunities(state_or_region);
CREATE INDEX IF NOT EXISTS idx_market_opps_type ON market_opportunities(opportunity_type);

-- 2. Create product_market_analyses table
CREATE TABLE IF NOT EXISTS product_market_analyses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id UUID REFERENCES products(id) ON DELETE CASCADE,
    artisan_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    recommended_opportunity_ids UUID[] DEFAULT '{}',
    customer_segments JSONB DEFAULT '[]',
    demand_indicators JSONB DEFAULT '{}',
    competition_indicators JSONB DEFAULT '{}',
    regional_insights JSONB DEFAULT '{}',
    seasonal_insights JSONB DEFAULT '{}',
    
    confidence_level VARCHAR(30) DEFAULT 'medium',
    confidence_reason TEXT,
    
    ai_recommendations TEXT,
    ai_recommendations_language VARCHAR(10) DEFAULT 'en',
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT uq_product_market_analysis UNIQUE (product_id)
);

CREATE INDEX IF NOT EXISTS idx_market_analysis_product ON product_market_analyses(product_id);
CREATE INDEX IF NOT EXISTS idx_market_analysis_artisan ON product_market_analyses(artisan_id);

-- 3. Create saved_artisan_opportunities table
CREATE TABLE IF NOT EXISTS saved_artisan_opportunities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    artisan_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    opportunity_id UUID NOT NULL REFERENCES market_opportunities(id) ON DELETE CASCADE,
    product_id UUID REFERENCES products(id) ON DELETE SET NULL,
    
    status VARCHAR(50) DEFAULT 'saved', -- 'saved', 'explored', 'applied', 'completed'
    notes TEXT,
    
    saved_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT uq_artisan_saved_opp UNIQUE (artisan_id, opportunity_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_opps_artisan ON saved_artisan_opportunities(artisan_id);
CREATE INDEX IF NOT EXISTS idx_saved_opps_opportunity ON saved_artisan_opportunities(opportunity_id);

-- 4. Seed Verified, Grounded Market Opportunities
INSERT INTO market_opportunities (
    id, title, opportunity_type, category_name, craft_types, location, state_or_region,
    organizer_or_source, source_url, description, target_customer_segments, seasonal_timing,
    price_tier, is_verified, evidence_notes, last_verified_date
) VALUES
(
    '11111111-1111-4111-8111-111111111101',
    'Dastkar Nature Bazaar Crafts Fair',
    'exhibition_fair',
    'All Crafts',
    ARRAY['Handloom & Textiles', 'Pottery & Ceramics', 'Woodcraft & Carving', 'Metal Craft', 'Jewelry & Beadwork'],
    'Nature Bazaar, Kisan Haat, Andheria Modh, New Delhi',
    'Delhi NCR',
    'Dastkar Society for Promotion of Traditional Crafts',
    'https://dastkar.org',
    'Premier national craft fair featuring authentic master artisans selling directly to urban buyers without middleman commissions.',
    ARRAY['Craft Collectors', 'Eco-Conscious Consumers', 'Urban Heritage Buyers', 'Festive Shoppers'],
    'October - February (Autumn & Winter Exhibitions)',
    'mid_range',
    TRUE,
    'Verified NGO artisan society established 1981, operates dedicated craft exhibitions recognized by Development Commissioner (Handicrafts).',
    '2026-11-01'
),
(
    '11111111-1111-4111-8111-111111111102',
    'Surajkund International Crafts Mela',
    'exhibition_fair',
    'All Crafts',
    ARRAY['Handloom & Textiles', 'Pottery & Ceramics', 'Woodcraft & Carving', 'Metal Craft', 'Stone & Marble Work'],
    'Surajkund, Faridabad, Haryana',
    'Delhi NCR',
    'Haryana Tourism & Ministry of Textiles, Govt. of India',
    'https://surajkundmela.com',
    'Largest crafts fair in the world showcasing rural craftspersons and master weavers from all Indian states with millions of domestic and international visitors.',
    ARRAY['Heritage Connoisseurs', 'Domestic & International Tourists', 'Textile Collectors', 'Bulk Buyers'],
    'Annual February (1st to 15th February)',
    'all',
    TRUE,
    'Official national calendar event organized under patronage of Ministry of Textiles and Ministry of Tourism.',
    '2026-11-01'
),
(
    '11111111-1111-4111-8111-111111111103',
    'Shilparamam Arts & Crafts Village Exhibition',
    'tourist_market',
    'All Crafts',
    ARRAY['Handloom & Textiles', 'Pottery & Ceramics', 'Woodcraft & Carving', 'Metal Craft', 'Jewelry & Beadwork'],
    'Madhapur, Hyderabad, Telangana',
    'Telangana',
    'Telangana State Tourism Development Corporation (TSTDC)',
    'https://shilparamam.org',
    'Permanent artisan village with rotating artisan stalls, daily cultural footfall, and major festive craft melas during Sankranti and Dussehra.',
    ARRAY['Urban Tech Community Buyers', 'Festive Shoppers', 'Gift Buyers', 'Tourists'],
    'Year-Round (Peak during October Dussehra and January Sankranti)',
    'all',
    TRUE,
    'Permanent statutory craft village created by Government of Andhra Pradesh/Telangana to provide direct market linkage.',
    '2026-11-01'
),
(
    '11111111-1111-4111-8111-111111111104',
    'TRIFED Tribes India Retail & Procurement Network',
    'state_emporium',
    'All Crafts',
    ARRAY['Handloom & Textiles', 'Pottery & Ceramics', 'Woodcraft & Carving', 'Metal Craft', 'Painting & Folk Art'],
    '120+ Outlets Pan-India & E-Commerce',
    'Pan-India',
    'Tribal Co-operative Marketing Development Federation of India (TRIFED)',
    'https://tribesindia.com',
    'Government enterprise facilitating sustainable retail and wholesale procurement from marginalized and indigenous tribal artisans.',
    ARRAY['Ethical Consumers', 'Government Institutional Buyers', 'Corporate Gifting', 'Heritage Enthusiasts'],
    'Year-Round Procurement & Retailing',
    'mid_range',
    TRUE,
    'Statutory body under Ministry of Tribal Affairs (Govt. of India), supporting verified tribal artisans with minimum support pricing.',
    '2026-11-01'
),
(
    '11111111-1111-4111-8111-111111111105',
    'ONDC (Open Network for Digital Commerce) Craft Seller Channel',
    'online_marketplace',
    'All Crafts',
    ARRAY['Handloom & Textiles', 'Pottery & Ceramics', 'Woodcraft & Carving', 'Metal Craft', 'Jewelry & Beadwork', 'Leather & Footwear'],
    'Pan-India Digital Network (Buyer Apps: Paytm, Mystore, Pincode)',
    'Pan-India',
    'Open Network for Digital Commerce (DPIIT, Ministry of Commerce)',
    'https://ondc.org',
    'Decentralized e-commerce network enabling rural and decentralized artisans to list products once and sell across multiple national buyer platforms without marketplace monopoly fees.',
    ARRAY['Digital Shoppers', 'Everyday Consumers Across India', 'Direct-to-Consumer Buyers'],
    'Year-Round 24x7 Digital Linkage',
    'all',
    TRUE,
    'Government of India digital public infrastructure initiative designed specifically to unbundle digital commerce for small artisans and MSMEs.',
    '2026-11-01'
),
(
    '11111111-1111-4111-8111-111111111106',
    'Dilli Haat Crafts Haat (INA & Janakpuri)',
    'tourist_market',
    'All Crafts',
    ARRAY['Handloom & Textiles', 'Pottery & Ceramics', 'Woodcraft & Carving', 'Metal Craft', 'Jewelry & Beadwork'],
    'Sri Aurobindo Marg, INA, New Delhi',
    'Delhi NCR',
    'Delhi Tourism (DTTDC) & Ministry of Textiles',
    'https://delhitourism.gov.in',
    'Famous open-air craft bazaar where artisans obtain 15-day rotational stalls through DC Handicrafts allotment, serving high-volume urban shoppers and tourists.',
    ARRAY['Urban Families', 'Foreign & Domestic Tourists', 'Boutique Apparel Buyers', 'Gift Shoppers'],
    'Year-Round (Rotating 15-day artisan stall allotments)',
    'all',
    TRUE,
    'Official joint enterprise of DTTDC and Ministry of Textiles, Govt. of India for direct artisan empowerment.',
    '2026-11-01'
),
(
    '11111111-1111-4111-8111-111111111107',
    'GoCoop National Handloom & Handicraft Co-op Marketplace',
    'cooperative_channel',
    'Handloom & Textiles',
    ARRAY['Pochampally Ikat Silk', 'Mangalagiri Cotton', 'Chanderi', 'Kota Doria', 'Handloom Saree'],
    'Pan-India & Global E-Commerce',
    'Pan-India',
    'GoCoop (National Award-winning Social Enterprise)',
    'https://gocoop.com',
    'Direct digital cooperative marketplace connecting primary handloom weavers societies and master artisans with domestic and international craft lovers.',
    ARRAY['Handloom Connoisseurs', 'Sustainable Fashion Enthusiasts', 'Diaspora & NRI Buyers', 'Boutique Owners'],
    'Year-Round (Festive & Wedding Season Campaigns)',
    'mid_range',
    TRUE,
    'First national awardee for marketing of handloom products by Ministry of Textiles, Govt. of India.',
    '2026-11-01'
),
(
    '11111111-1111-4111-8111-111111111108',
    'Saras Aajeevika Mela',
    'exhibition_fair',
    'All Crafts',
    ARRAY['Handloom & Textiles', 'Pottery & Ceramics', 'Woodcraft & Carving', 'Jewelry & Beadwork'],
    'Noida Haat, Sector 33A, Noida / Pragati Maidan, New Delhi',
    'Delhi NCR',
    'Ministry of Rural Development, Govt. of India (NRLM)',
    'https://aajeevika.gov.in',
    'Flagship national exhibition promoting rural women artisans and self-help group craft producers with zero stall fee burden.',
    ARRAY['Value-Conscious Urban Buyers', 'Ethical Supporters', 'Home Goods Shoppers'],
    'Bi-annual (Spring & Autumn Editions)',
    'budget',
    TRUE,
    'Organized directly under Deendayal Antyodaya Yojana - National Rural Livelihoods Mission (DAY-NRLM).',
    '2026-11-01'
),
(
    '11111111-1111-4111-8111-111111111109',
    'Central Cottage Industries Emporium (CCIC)',
    'state_emporium',
    'All Crafts',
    ARRAY['Handloom & Textiles', 'Woodcraft & Carving', 'Metal Craft', 'Pottery & Ceramics', 'Jewelry & Beadwork'],
    'Janpath, New Delhi & Flagship Stores in Bengaluru, Kolkata, Chennai',
    'Pan-India',
    'Central Cottage Industries Corporation of India Ltd. (CCIC)',
    'https://cottageemporium.in',
    'Prestigious premier state emporium curating master artisan handicrafts, authentic silk handlooms, brass sculptures, and heritage home decor.',
    ARRAY['Diplomatic & Institutional Buyers', 'Luxury Home Decorators', 'Art Connoisseurs', 'Corporate Gifting'],
    'Year-Round Procurement & Exhibition',
    'premium',
    TRUE,
    'Public Sector Undertaking under Ministry of Textiles, maintaining direct procurement linkages with National Awardee artisans.',
    '2026-11-01'
),
(
    '11111111-1111-4111-8111-111111111110',
    'Lepakshi Handicrafts Emporium Circuit',
    'state_emporium',
    'All Crafts',
    ARRAY['Handloom & Textiles', 'Woodcraft & Carving', 'Metal Craft', 'Pottery & Ceramics', 'Painting & Folk Art'],
    'Hyderabad, Vijayawada, Visakhapatnam, Tirupati, New Delhi',
    'Andhra Pradesh & Telangana',
    'Andhra Pradesh Handicrafts Development Corporation Ltd.',
    'https://lepakshihandicrafts.gov.in',
    'State handicrafts corporation network specializing in Kondapalli toys, Kalamkari textiles, Bidriware, and bell metal crafts.',
    ARRAY['Regional Heritage Buyers', 'Pilgrim & Temple Tourists', 'Gift Shoppers', 'Traditional Collectors'],
    'Year-Round Direct Retail Network',
    'all',
    TRUE,
    'State government undertaking established for the preservation and promotion of authentic regional handicrafts.',
    '2026-11-01'
),
(
    '11111111-1111-4111-8111-111111111111',
    'Kala Ghoda Arts Festival - Heritage Craft Bazaar',
    'exhibition_fair',
    'All Crafts',
    ARRAY['Handloom & Textiles', 'Pottery & Ceramics', 'Woodcraft & Carving', 'Jewelry & Beadwork'],
    'Kala Ghoda Art Precinct, Fort, Mumbai, Maharashtra',
    'Maharashtra',
    'Kala Ghoda Association',
    'https://kalaghodaassociation.com',
    'Iconic multi-cultural street arts festival drawing over 150,000 discerning urban consumers, architects, designers, and fashion curators.',
    ARRAY['Art Patrons', 'Architects & Interior Designers', 'High-Net-Worth Urban Shoppers', 'Fashion Stylists'],
    'Annual February (Early February, 9 Days)',
    'mid_range',
    TRUE,
    'Long-running premier arts festival operating curated artisan street stalls since 1999.',
    '2026-11-01'
),
(
    '11111111-1111-4111-8111-111111111112',
    'APCO Handloom Cooperative Expos & Bazaars',
    'cooperative_channel',
    'Handloom & Textiles',
    ARRAY['Handloom & Textiles', 'Pochampally Ikat Silk', 'Mangalagiri Cotton', 'Venkatagiri Silk', 'Uppada Jamdani'],
    'Statewide Showrooms & National Handloom Expos (Hyderabad, Vijayawada, Chennai)',
    'Andhra Pradesh & Telangana',
    'Andhra Pradesh State Handloom Weavers Cooperative Society (APCO)',
    'https://apcohandlooms.com',
    'Apex handloom weavers society operating seasonal expo circuits with direct rebate schemes sponsored by National Handloom Development Programme.',
    ARRAY['Saree Collectors', 'Festival & Wedding Shoppers', 'Traditional Handloom Enthusiasts'],
    'Year-Round (Major National Expos during August Handloom Day & Festive Seasons)',
    'mid_range',
    TRUE,
    'State apex weavers cooperative established in 1976 representing over 1,000 primary weavers cooperative societies.',
    '2026-11-01'
),
(
    '11111111-1111-4111-8111-111111111113',
    'Crafts Council of India - Kamala Artisan Fair',
    'exhibition_fair',
    'All Crafts',
    ARRAY['Handloom & Textiles', 'Pottery & Ceramics', 'Metal Craft', 'Woodcraft & Carving', 'Jewelry & Beadwork'],
    'Chennai, Bengaluru, and Mumbai Curated Showcases',
    'Pan-India',
    'Crafts Council of India (CCI)',
    'https://craftscouncilofindia.org',
    'Curated, jury-selected exhibition showcasing exceptional master artisans with special focus on rare, endangered craft traditions and natural dyeing techniques.',
    ARRAY['Design Connoisseurs', 'Textile Researchers', 'Heritage Architects', 'Curated Boutique Buyers'],
    'Bi-annual Curated Exhibitions (Spring & Pre-Festive)',
    'premium',
    TRUE,
    'Affiliated to the World Crafts Council, founded by Kamaladevi Chattopadhyay to champion master craftspeople.',
    '2026-11-01'
),
(
    '11111111-1111-4111-8111-111111111114',
    'Hunar Haat National Artisans Hub',
    'exhibition_fair',
    'All Crafts',
    ARRAY['Handloom & Textiles', 'Pottery & Ceramics', 'Woodcraft & Carving', 'Metal Craft', 'Stone & Marble Work', 'Leather & Footwear'],
    'Rotational Circuit: New Delhi, Mumbai, Hyderabad, Prayagraj, Jaipur',
    'National Circuit',
    'Ministry of Minority Affairs, Govt. of India (USTTAD Scheme)',
    'https://hunarhaat.org',
    'Nationwide platform promoting indigenous culinary, textile, and handicraft master makers with direct buyer linkage and cultural performances.',
    ARRAY['Family Consumers', 'Festive Shoppers', 'Culinary & Craft Enthusiasts'],
    'Quarterly Rotational Expos Across Metros',
    'all',
    TRUE,
    'National flagship scheme "Upgrading Skills and Training in Traditional Arts/Crafts for Development" (USTTAD).',
    '2026-11-01'
),
(
    '11111111-1111-4111-8111-111111111115',
    'Khurja & Jaipur Ceramic Craft Cluster Expos',
    'cooperative_channel',
    'Pottery & Ceramics',
    ARRAY['Pottery & Ceramics', 'Terracotta', 'Blue Pottery', 'Stoneware Tableware'],
    'Khurja (UP) / Jaipur (Rajasthan) / Urban Ceramic Fairs Pan-India',
    'Pan-India',
    'Central Glass and Ceramic Research Institute (CGCRI) & Regional Societies',
    'https://cgcri.res.in',
    'Specialized cluster fairs linking studio potters and traditional terracotta/ceramic artisans with hotel chains, lifestyle retailers, and urban home lovers.',
    ARRAY['Café & Hotel Chains', 'Home Decor Retailers', 'Studio Pottery Collectors', 'Eco-Kitchen Shoppers'],
    'Year-Round Wholesale & Festive Retail (September - March)',
    'mid_range',
    TRUE,
    'Supported by CSIR-CGCRI cluster development programs and Development Commissioner (Handicrafts).',
    '2026-11-01'
)
ON CONFLICT (id) DO NOTHING;
