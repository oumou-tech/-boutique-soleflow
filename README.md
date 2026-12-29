# SoleFlow — Application de Vente de Chaussures

Application e-commerce mobile-first complète (**Client Storefront + Back-Office Administrateur + API RESTful sécurisée**) réalisée à partir du PRD et du TRD du projet.

## ✨ Fonctionnalités incluses

### Côté Client (Mobile-First Web App)
- **Accueil éditorial** : hero sneaker vedette, recherche rapide par pointure, catégories dynamiques, meilleures ventes, nouveautés et promotions.
- **Catalogue intelligent** : recherche temps réel, filtres multi-critères (catégorie, pointure EU, couleur, marque, budget max, promotions), tri, pagination et tiroir de filtres mobile.
- **Fiche Produit** : galerie photo multi-angles, sélecteur de couleur & pointure avec **indicateur de stock en temps réel**, **Guide des tailles interactif** (convertisseur EU / UK / US / CM avec curseur), avis clients vérifiés et formulaire d’avis.
- **Panier & Commande (Checkout)** : tiroir latéral synchronisé (invité & connecté), barre de progression livraison gratuite, validation de codes promo (`SOLE10`, `BIENVENUE15`, `LIVRAISON`, `VIP5000`), livraison Standard/Express, paiement **Mobile Money** (Orange Money, MTN MoMo, Wave), **Carte bancaire** ou **Paiement à la livraison**, confirmation webhook HMAC.
- **Compte & Favoris** : inscription/connexion JWT (Access + Refresh Token rotation), profil avec **pointure par défaut**, CRUD adresses, liste de souhaits et **suivi visuel des commandes** (En attente → Payée → Préparée → En livraison → Livrée).

### Côté Administrateur (Back-Office `/admin`)
- **Tableau de bord Analytics** : chiffre d’affaires, commandes, panier moyen (AOV), graphique des ventes par catégorie, top produits et **alertes de stock faible / rupture**.
- **Gestion du Catalogue** : création/suppression de produits, gestion des variantes (pointure / couleur / SKU) et **mise à jour rapide du stock en ligne**.
- **Gestion des Commandes** : filtres par statut, changement de statut en direct et **génération de facture / bon de livraison imprimable**.

## 🔐 Comptes de démonstration

| Rôle | Email | Mot de passe |
| --- | --- | --- |
| **Administrateur** | `admin@soleflow.com` | `Admin123!` |
| **Client** | `client@soleflow.com` | `Client123!` |

*(Des boutons de connexion rapide « Démo Client » et « Démo Admin » sont disponibles sur `/compte`.)*

## 🚀 Démarrage rapide

```bash
# 1. Installer les dépendances (si nécessaire)
npm run install:all

# 2. Lancer l'API (port 4000) + le frontend Vite (port 5173)
npm run dev
```

* Storefront : `http://localhost:5173`
* API REST : `http://localhost:4000/api/v1`

### Tests & Build

```bash
npm test      # Tests d'intégration API (auth, filtres, commande atomique, webhook, admin)
npm run build # Compilation TypeScript serveur + bundle production frontend
```

## 🗂️ Architecture du projet

```text
projet/
├── server/                 # API REST Node.js / Express 5 / TypeScript
│   ├── src/db/             # Base SQLite native (node:sqlite) + seed automatique
│   ├── src/routes/         # auth, products, cart, wishlist, orders, payments, admin
│   ├── src/middleware/     # JWT Access/Refresh + RBAC admin
│   ├── src/schemas/        # Validation stricte Zod
│   └── tests/              # Tests d'intégration automatisés
├── client/                 # React 19 + Vite + TypeScript + Tailwind CSS
│   ├── public/images/      # Photographies studio sneakers haute résolution
│   └── src/                # Pages, composants, contexte panier/auth, API client
├── database/
│   └── schema.postgres.sql # Schéma PostgreSQL 16 prêt pour la production
├── docker-compose.yml      # Stack Docker (PostgreSQL + Redis + API)
└── .github/workflows/ci.yml
```

## 🔒 Sécurité & Conformité TRD
- Mots de passe hachés avec `bcryptjs`.
- Tokens JWT Access + Refresh avec rotation en base.
- Validation stricte de toutes les entrées via `zod`.
- Décrémentation atomique du stock en transaction SQL (`BEGIN IMMEDIATE`) pour empêcher la survente.
- Signature HMAC-SHA256 sur le webhook de paiement (`POST /api/v1/payments/webhook`).
- En-têtes HTTP sécurisés (`helmet`), CORS contrôlé et limitation de débit sur `/api/v1/auth`.
