# Database Schema Documentation (PostgreSQL 18)

**Database Name (Local)**: `artisan_marketplace`  
**Cloud Provider Target**: Neon Managed PostgreSQL (SSL required)  
**Driver / Dialect**: Psycopg 3 (`postgresql+psycopg://`)  
**Total Core Tables**: 25 (plus `schema_migrations` when using `database/apply_migrations.py`)

---

## Entity-Relationship Overview

```mermaid
erDiagram
    users ||--o| artisan_profiles : "has profile (1:1)"
    users ||--o{ jwt_blocklist : "revoked tokens"
    users ||--o{ products : "lists (artisan_id)"
    categories ||--o{ products : "categorizes"
    products ||--o{ product_catalogs : "multilingual catalogs"
    products ||--o{ product_image_enhancements : "enhancement versions"
    products ||--o{ product_pricing_analyses : "cost & fair price"
    products ||--o{ market_price_benchmarks : "comparable prices"
    products ||--o{ product_market_analyses : "opportunity analysis"
    market_opportunities ||--o{ saved_artisan_opportunities : "bookmarked by artisan"
    users ||--o{ buyer_enquiries : "sends/receives"
    products ||--o{ buyer_enquiries : "subject of"
    buyer_enquiries ||--o{ enquiry_messages : "thread"
    buyer_enquiries ||--o{ enquiry_status_history : "lifecycle"
    users ||--o{ orders : "places (buyer) / fulfills (artisan)"
    orders ||--o{ order_items : "line items"
    orders ||--o{ order_status_history : "status history"
    users ||--o{ notifications : "receives"
    users ||--o{ cart_items : "buyer cart"
    products ||--o{ cart_items : "in cart"
    users ||--o| buyer_preferences : "explicit preferences"
    users ||--o{ product_interactions : "views/clicks"
    users ||--o{ recommendation_feedback : "likes/dismisses"
    users ||--o{ admin_audit_logs : "performs admin actions"
```

---

## Important Tables & Relationships

### 1. Identity, Auth & Profiles
| Table | Purpose | Key Columns & Constraints |
|---|---|---|
| `users` | Accounts for artisans, buyers, and admins | `id` (UUID PK), `email` (UNIQUE, case-insensitive index), `phone_number` (UNIQUE), `password_hash`, `role` (`CHECK IN ('artisan', 'buyer', 'admin')`), `preferred_language`, `is_active` (`BOOLEAN NOT NULL DEFAULT TRUE`) |
| `artisan_profiles` | Craft identity, geography, onboarding & verification | `id` (UUID PK), `user_id` (`FK -> users.id ON DELETE CASCADE`, `UNIQUE`), `craft_type`, `craft_category`, `state`, `district`, `village_or_town`, `years_of_experience`, `onboarding_completed`, `verification_status`, `moderation_notes` |
| `jwt_blocklist` | Server-side JWT revocation on logout | `id` (SERIAL PK), `jti` (`UNIQUE`), `token_type`, `user_id` (`FK -> users.id ON DELETE CASCADE`), `expires_at` |

### 2. Catalog, Media & AI Pricing / Market Intelligence
| Table | Purpose | Key Columns & Constraints |
|---|---|---|
| `categories` | Traditional Indian craft categories | `id` (SERIAL PK), `name` (UNIQUE), `description` |
| `products` | Master craft listings | `id` (UUID PK), `artisan_id` (`FK -> users.id ON DELETE CASCADE`, `NOT NULL`), `category_id` (`FK -> categories.id ON DELETE SET NULL`), `title`, `base_price`, `suggested_market_price`, `stock_quantity`, `status` (`CHECK IN ('draft','cataloged','listed','archived','approved','rejected','flagged','pending_approval')`), `image_url`, `original_image_url`, `enhanced_image_url`, `image_enhancement_status`, `voice_description`, `description_language`, `highlights` (`TEXT[]`), `tags` (`TEXT[]`), `is_demo` (`BOOLEAN NOT NULL DEFAULT FALSE`), `moderation_notes` |
| `product_catalogs` | Multilingual AI-generated & edited catalogs (`en`, `hi`, `te`) | `id` (UUID PK), `product_id` (`FK -> products.id ON DELETE CASCADE`), `artisan_id` (`FK -> users.id ON DELETE CASCADE`), `language`, `title`, `description`, `story`, `suggested_price`, `raw_ai_response` (`JSONB`), `status` |
| `product_image_enhancements` | Audit trail of non-destructive Pillow image enhancements | `id` (UUID PK), `product_id` (`FK -> products.id ON DELETE CASCADE`), `artisan_id` (`FK -> users.id ON DELETE CASCADE`), `original_image_url`, `enhanced_image_url`, `enhancement_preset`, `enhancement_status`, `applied_options` (`JSONB`) |
| `product_pricing_analyses` | Cost-plus breakdown & fair pricing range | `id` (UUID PK), `product_id` (`FK -> products.id ON DELETE CASCADE`), `artisan_id` (`FK -> users.id ON DELETE CASCADE`), `material_cost`, `labor_hours`, `hourly_rate`, `suggested_price`, `confirmed_price`, `ai_explanation` |
| `market_price_benchmarks` | Verified market comparable prices & artisan benchmarks | `id` (UUID PK), `product_id` (`FK -> products.id ON DELETE SET NULL`), `source_name`, `category_name`, `craft_type`, `observed_price`, `region`, `source_url` |
| `market_opportunities` | Grounded channels (exhibitions, co-ops, ONDC, GI hubs) | `id` (UUID PK), `title`, `opportunity_type`, `category_name`, `state_or_region`, `eligibility_criteria` |
| `product_market_analyses` | Product-level AI & grounded market recommendations | `id` (UUID PK), `product_id` (`FK -> products.id ON DELETE CASCADE`), `artisan_id` (`FK -> users.id ON DELETE CASCADE`), `matched_opportunities` (`JSONB`), `customer_segments` (`JSONB`), `ai_recommendations` |
| `saved_artisan_opportunities` | Artisan bookmarks & application tracking | `id` (UUID PK), `artisan_id` (`FK -> users.id ON DELETE CASCADE`), `opportunity_id` (`FK -> market_opportunities.id ON DELETE CASCADE`), `product_id`, `status` |

### 3. Enquiries, Cart, Orders & Notifications
| Table | Purpose | Key Columns & Constraints |
|---|---|---|
| `buyer_enquiries` | Product enquiries & custom commission requests | `id` (UUID PK), `artisan_id` (`FK -> users.id`), `product_id` (`FK -> products.id`), `buyer_id` (`FK -> users.id`), `subject`, `message`, `status` (`CHECK IN ('pending','new','responded','in_discussion','accepted','rejected','closed')`) |
| `enquiry_messages` | Threaded buyer-artisan conversation messages | `id` (UUID PK), `enquiry_id` (`FK -> buyer_enquiries.id ON DELETE CASCADE`), `sender_id` (`FK -> users.id`), `sender_role`, `recipient_id` (`FK -> users.id`), `is_read` |
| `enquiry_status_history` | Audit trail of enquiry status transitions | `id` (UUID PK), `enquiry_id` (`FK -> buyer_enquiries.id ON DELETE CASCADE`), `changed_by_user_id`, `old_status`, `new_status` |
| `cart_items` | Buyer-exclusive shopping cart | `id` (UUID PK), `buyer_id` (`FK -> users.id ON DELETE CASCADE`), `product_id` (`FK -> products.id ON DELETE CASCADE`), `quantity` (`CHECK (quantity > 0)`), `UNIQUE (buyer_id, product_id)` |
| `orders` | Purchase orders with unit price snapshot | `id` (UUID PK), `buyer_id` (`FK -> users.id`), `artisan_id` (`FK -> users.id`), `product_id` (`FK -> products.id`), `quantity`, `unit_price`, `total_amount`, `status`, `shipping_address` (`JSONB`) |
| `order_items` | Order line items | `id` (UUID PK), `order_id` (`FK -> orders.id ON DELETE CASCADE`), `product_id`, `quantity`, `unit_price`, `total_price` |
| `order_status_history` | Order fulfillment timeline | `id` (UUID PK), `order_id` (`FK -> orders.id ON DELETE CASCADE`), `changed_by_user_id`, `old_status`, `new_status` |
| `notifications` | In-app notifications for orders & enquiries | `id` (UUID PK), `user_id` (`FK -> users.id ON DELETE CASCADE`), `order_id` (`FK -> orders.id ON DELETE CASCADE`), `is_read` |

### 4. Recommendations, Governance & System Health
| Table | Purpose | Key Columns & Constraints |
|---|---|---|
| `buyer_preferences` | Explicit buyer categories, regions, price & languages | `id` (UUID PK), `buyer_id` (`FK -> users.id ON DELETE CASCADE`), `preferred_categories`, `preferred_states`, `min_price`, `max_price` |
| `product_interactions` | Views/clicks for recommendation scoring | `id` (UUID PK), `user_id`, `product_id` (`FK -> products.id ON DELETE CASCADE`), `interaction_type` |
| `recommendation_feedback` | Likes, favourites & anti-recommendation dismissals | `id` (UUID PK), `buyer_id` (`FK -> users.id ON DELETE CASCADE`), `product_id`, `artisan_id`, `feedback_type`, partial unique indexes on `(buyer_id, product_id, feedback_type)` & `(buyer_id, artisan_id, feedback_type)` |
| `admin_audit_logs` | Immutable governance log of admin actions | `id` (UUID PK), `admin_id` (`FK -> users.id ON DELETE SET NULL`), `action_type`, `target_entity_type`, `target_entity_id`, `metadata` (`JSONB`) |
| `system_checks` | Baseline DB health verification table | `id` (SERIAL PK), `check_name`, `status` |

---

## Migration Order

Always apply `database/schema.sql` first, then `database/migrations/001_*.sql` through `013_*.sql` in numerical order. Use the safe runner:

```powershell
python database/apply_migrations.py --database-url "<PRODUCTION_DATABASE_URL>" --apply --verify
```
