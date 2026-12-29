# Technical Requirements Document (TRD) : Application de Vente de Chaussures

## 1. Architecture Globale
L'application adoptera une architecture client-serveur découplée (Headless Commerce) communiquant via une API RESTful (ou GraphQL).

* **Frontend Mobile :** Flutter ou React Native (développement cross-platform iOS & Android à partir d'une seule base de code).
* **Frontend Web / Back-Office Admin :** React.js / Next.js avec Tailwind CSS.
* **Backend (API) :** Node.js (Express ou NestJS) ou Python (Django/FastAPI).
* **Base de données principale :** PostgreSQL (idéal pour les relations complexes produits/variantes/stocks/commandes).
* **Cache & Sessions :** Redis (pour accélérer le catalogue et gérer les paniers temporaires).
* **Stockage Médias :** AWS S3, Cloudinary ou Firebase Storage (images produits optimisées en WebP).

## 2. Modèle de Données (Schéma Conceptuel)

* **`users`** : `id`, `name`, `email`, `phone`, `password_hash`, `role` (client/admin), `created_at`
* **`addresses`** : `id`, `user_id`, `city`, `district`, `details`, `is_default`
* **`products`** : `id`, `name`, `brand`, `description`, `category_id`, `base_price`, `is_active`
* **`product_variants`** : `id`, `product_id`, `size`, `color`, `sku`, `stock_quantity`, `price_override`
* **`product_images`** : `id`, `product_id`, `variant_id` (nullable), `url`, `is_primary`
* **`orders`** : `id`, `user_id`, `total_amount`, `status` (pending, paid, shipped, delivered, cancelled), `payment_method`, `payment_status`, `shipping_address_id`
* **`order_items`** : `id`, `order_id`, `variant_id`, `quantity`, `unit_price`

## 3. Endpoints API Principaux

### Authentification
* `POST /api/v1/auth/register` — Inscription
* `POST /api/v1/auth/login` — Connexion (retourne JWT Access + Refresh Token)

### Produits & Catalogue
* `GET /api/v1/products` — Liste paginée avec filtres (`?size=42&color=black&minPrice=10000&q=nike`)
* `GET /api/v1/products/:id` — Détails du produit + variantes et stocks

### Panier & Commandes
* `GET /api/v1/cart` — Récupérer le panier de l'utilisateur
* `POST /api/v1/cart/items` — Ajouter une variante au panier
* `POST /api/v1/orders` — Créer une commande (décrémente le stock dans une transaction DB)
* `GET /api/v1/orders` — Historique des commandes de l'utilisateur

### Paiements (Webhooks)
* `POST /api/v1/payments/initiate` — Initier une transaction (Stripe, Paystack, CinetPay, Flutterwave, Mobile Money)
* `POST /api/v1/payments/webhook` — Réception asynchrone de la confirmation de paiement

### Administration (Protégé par rôle `admin`)
* `POST /api/v1/admin/products` — Créer un produit
* `PATCH /api/v1/admin/variants/:id/stock` — Mettre à jour le stock
* `PATCH /api/v1/admin/orders/:id/status` — Changer le statut d'une commande

## 4. Exigences Non-Fonctionnelles
* **Sécurité :**
  * Chiffrement des mots de passe avec `bcrypt` ou `argon2`.
  * Communication exclusivement en HTTPS/TLS.
  * Validation stricte des entrées (Zod/Joi) pour éviter les injections SQL et XSS.
  * Transactions atomiques en base de données lors de la commande pour éviter la survente (double achat de la dernière paire).
* **Performance :**
  * Temps de réponse moyen de l'API < 300ms.
  * Lazy loading et compression des images côté client.
* **Notifications :**
  * Firebase Cloud Messaging (FCM) pour les notifications push (statut de commande, promos).

## 5. Déploiement & DevOps
* **Conteneurisation :** Docker pour l'API et la base de données.
* **CI/CD :** GitHub Actions pour les tests automatisés et le déploiement.
* **Hébergement :** Render, Railway, AWS ou VPS (DigitalOcean).
* **Monitoring :** Sentry (suivi des erreurs) et logs structurés.