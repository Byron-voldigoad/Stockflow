# 📦 StockFlow — Gestion d'Inventaire

> Application web de gestion de stock en temps réel destinée aux PME, construite avec **Angular 19** et **Supabase**.

---

## 👤 Auteur

**Tchango Louis Miller**

---

## 📋 Table des matières

- [Présentation](#-présentation)
- [Fonctionnalités](#-fonctionnalités)
- [Stack technique](#-stack-technique)
- [Architecture](#-architecture)
- [Rôles & Permissions](#-rôles--permissions)
- [Schéma de base de données](#-schéma-de-base-de-données)
- [Installation](#-installation)
- [Variables d'environnement](#-variables-denvironnement)
- [Scripts disponibles](#-scripts-disponibles)
- [Structure du projet](#-structure-du-projet)
- [Migrations SQL](#-migrations-sql)
- [Limites & Améliorations futures](#-limites--améliorations-futures)

---

## 🎯 Présentation

**StockFlow** est une application web interne de gestion d'inventaire qui remplace les tableurs Excel par une solution centralisée, sécurisée et traçable. Elle permet de :

- Suivre les **stocks de produits** en temps réel
- Enregistrer tous les **mouvements** (entrées et sorties)
- Organiser les produits par **catégories**
- Gérer les **utilisateurs** avec des niveaux d'accès différenciés
- Consulter des **tableaux de bord** avec indicateurs clés (Chart.js)

---

## ✨ Fonctionnalités

| Module | Description |
|--------|-------------|
| 🔐 **Authentification** | Connexion sécurisée par email/mot de passe via Supabase Auth (JWT) |
| 📊 **Dashboard** | Vue d'ensemble : stocks critiques, graphiques de tendances |
| 📦 **Produits** | CRUD complet avec SKU, seuil d'alerte, images |
| 🗂️ **Catégories** | Organisation hiérarchique des produits |
| 🔄 **Mouvements de stock** | Enregistrement des entrées/sorties avec historique complet |
| 👥 **Utilisateurs** | Gestion des comptes et des rôles (Admin uniquement) |
| 🛡️ **Admin** | Panneau d'administration avancé |
| ⚙️ **Paramètres** | Configuration de l'application |
| 👤 **Profil** | Gestion du compte utilisateur et avatar |

---

## 🛠️ Stack technique

### Frontend
| Technologie | Version | Rôle |
|-------------|---------|------|
| **Angular** | 19.0.x | Framework SPA principal |
| **TypeScript** | ~5.6.2 | Typage statique |
| **Tailwind CSS** | ^3.4.19 | Styles utilitaires responsive |
| **Chart.js** | ^4.5.1 | Graphiques & visualisations |
| **ng2-charts** | ^5.0.4 | Intégration Angular de Chart.js |
| **RxJS** | ~7.8.0 | Gestion des flux asynchrones |

### Backend (BaaS)
| Technologie | Rôle |
|-------------|------|
| **Supabase** | Backend-as-a-Service (Auth, Database, Storage) |
| **PostgreSQL** | Base de données relationnelle ACID |
| **Row Level Security (RLS)** | Sécurité au niveau des lignes en base |
| **Triggers SQL** | Mise à jour automatique des stocks |
| **Supabase Storage** | Stockage des images (produits, avatars) |

---

## 🏗️ Architecture

```
┌─────────────────┐         HTTPS          ┌─────────────────┐
│                 │ ◄──────────────────►   │                 │
│   FRONTEND      │                        │   BACKEND       │
│   (Angular 19)  │                        │   (Supabase)    │
│                 │                        │                 │
│   Navigateur    │                        │   - Auth (JWT)  │
│   de l'user     │                        │   - PostgreSQL  │
│                 │                        │   - Storage (S3)│
└─────────────────┘                        └─────────────────┘
```

L'application suit une architecture **Client / Serveur** stricte :
- Le **frontend Angular** gère uniquement l'affichage et la navigation
- Toute la **logique de sécurité** est appliquée côté serveur via RLS
- Le **stock est calculé par accumulation** de mouvements, assurant une traçabilité complète

---

## 🔐 Rôles & Permissions

| Rôle | Tableau de bord | Produits | Catégories | Mouvements | Utilisateurs | Admin |
|------|:-:|:-:|:-:|:-:|:-:|:-:|
| **Admin** | ✅ | ✅ CRUD | ✅ CRUD | ✅ | ✅ CRUD | ✅ |
| **Manager (Gestionnaire)** | ✅ | ✅ C/R/U | ✅ Lecture | ✅ | ❌ | ❌ |
| **Consultant** | ✅ | 👁️ Lecture | 👁️ Lecture | 👁️ Lecture | ❌ | ❌ |

> ⚠️ Les restrictions sont appliquées par **Row Level Security (RLS)** côté PostgreSQL, pas uniquement côté Angular.

---

## 🗄️ Schéma de base de données

```
┌─────────────┐       ┌─────────────┐       ┌─────────────┐
│   profiles  │       │   products  │       │  categories │
├─────────────┤       ├─────────────┤       ├─────────────┤
│ id (UUID)   │       │ id (UUID)   │──────►│ id (UUID)   │
│ email       │       │ name        │       │ name        │
│ role        │       │ sku         │       │ description │
│ full_name   │       │ current_stock       └─────────────┘
│ avatar_url  │       │ min_stock   │
└─────────────┘       │ category_id │
       │              └─────────────┘
       │                     ▲
       ▼                     │
┌─────────────┐       ┌──────┴──────────┐
│ (1 user     │       │ stock_movements │
│  → N mouvt) │◄──────├─────────────────┤
│             │       │ user_id         │
└─────────────┘       │ product_id      │
                      │ type (IN / OUT) │
                      │ quantity        │
                      │ note            │
                      │ created_at      │
                      └─────────────────┘
```

Le stock courant est calculé automatiquement via un **trigger PostgreSQL** à chaque insertion dans `stock_movements`.

---

## 🚀 Installation

### Prérequis

- [Node.js](https://nodejs.org/) >= 18.x
- [Angular CLI](https://angular.dev/tools/cli) >= 19.x
- Un projet [Supabase](https://supabase.com/) configuré

### 1. Cloner le dépôt

```bash
git clone <url-du-repo>
cd stockflow
```

### 2. Installer les dépendances

```bash
npm install
```

### 3. Configurer les variables d'environnement

Copier le fichier `.env.example` et le renommer en `.env` :

```bash
cp .env.example .env
```

Remplir les valeurs (voir section [Variables d'environnement](#-variables-denvironnement)).

### 4. Appliquer les migrations SQL

Exécuter les fichiers du dossier `supabase/` dans l'éditeur SQL de votre projet Supabase, dans l'ordre chronologique.

### 5. Lancer le serveur de développement

```bash
npm start
# ou
ng serve
```

Naviguer vers `http://localhost:4200/`.

---

## 🔑 Variables d'environnement

Créer un fichier `.env` à la racine du projet :

```env
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=your_anon_key_here
```

> Ces variables sont injectées dans `src/environments/` lors du build via le script de configuration.

---

## 📜 Scripts disponibles

| Commande | Description |
|----------|-------------|
| `npm start` | Lance le serveur de développement (`ng serve`) |
| `npm run build` | Compile le projet pour la production |
| `npm run watch` | Build en mode watch (développement) |
| `npm test` | Exécute les tests unitaires avec Karma/Jasmine |

---

## 📁 Structure du projet

```
stockflow/
├── src/
│   ├── app/
│   │   ├── core/               # Guards, services d'auth, intercepteurs
│   │   ├── features/           # Modules fonctionnels
│   │   │   ├── auth/           # Connexion / déconnexion
│   │   │   ├── dashboard/      # Vue d'ensemble & graphiques
│   │   │   ├── products/       # Gestion des produits
│   │   │   ├── categories/     # Gestion des catégories
│   │   │   ├── stock/          # Mouvements de stock
│   │   │   ├── users/          # Gestion des utilisateurs
│   │   │   ├── admin/          # Panneau administrateur
│   │   │   ├── settings/       # Paramètres
│   │   │   └── profile/        # Profil utilisateur
│   │   ├── layout/             # Composant principal de mise en page
│   │   ├── shared/             # Composants & pipes réutilisables
│   │   ├── app.routes.ts       # Configuration du routage
│   │   └── app.config.ts       # Configuration Angular
│   ├── environments/           # Variables d'environnement
│   └── styles.css              # Styles globaux
├── supabase/                   # Migrations SQL
├── public/                     # Assets statiques
├── angular.json                # Configuration Angular CLI
├── tailwind.config.js          # Configuration Tailwind CSS
└── package.json
```

---

## 🗃️ Migrations SQL

Les migrations sont situées dans le dossier `supabase/` et doivent être appliquées dans l'ordre :

| Fichier | Description |
|---------|-------------|
| `schema.sql` | Schéma initial : tables, triggers, RLS de base |
| `01_02_2026_...` | Correctifs d'authentification |
| `02_02_2026_...` | Ajout du système de catégories |
| `03_02_2026_...` | Gestion des SKU produits |
| `04_02_2026_...` | Seuils d'alerte stocks bas |
| `05_02_2026_...` | Politiques RLS pour le Storage |
| `06_02_2026_...` | Table des paramètres |
| `08_02_2026_...` | Audit de sécurité & journalisation |
| `migration_avatars_bucket.sql` | Bucket Supabase pour les avatars |

---

## ⚠️ Limites & Améliorations futures

### Limites actuelles
- Pas d'export PDF/Excel
- Pas de notifications temps réel (Supabase Realtime non activé)
- Architecture mono-entreprise (pas de multi-tenant)
- Pas de gestion des prix ou de l'historique des prix

### Améliorations prévues
- 📊 Dashboard avancé avec alertes stocks bas automatiques
- 📱 PWA (Progressive Web App) pour usage mobile
- 🏭 Gestion multi-entrepôts
- 🔔 Notifications temps réel via Supabase Realtime
- 📤 Export des rapports (PDF / Excel)
- 🔒 Authentification à deux facteurs (2FA)
- 🤖 CI/CD via GitHub Actions

---

## 📚 Documentation technique

Pour une explication détaillée de l'architecture, des choix techniques, des diagrammes UML et des réponses aux questions de jury, consulter :

📄 [`EXPLICATION_TECHNIQUE_STOCKFLOW.md`](./EXPLICATION_TECHNIQUE_STOCKFLOW.md)

---

> **Stack** : Angular 19 · Supabase · PostgreSQL · Tailwind CSS · Chart.js  
> **Auteur** : Tchango Louis Miller  
> **Année** : 2026
