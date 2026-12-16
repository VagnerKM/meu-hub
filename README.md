# 🏠 Personal Hub (`meu-hub`) — Integrated Routine Management

> Centralizing personal and household data into a single application: shared event scheduling, daily habit consistency tracking, task management, personal finances, and collaborative shopping lists.

---

## 📋 About the Project

**Personal Hub (`meu-hub`)** was built to eliminate the friction and context-switching caused by using multiple disconnected apps for everyday routines. Built with **Next.js (App Router)** and **Supabase**, the application consolidates core pillars of personal and household organization into a unified, responsive interface.

---

## ✨ Key Features

- **📅 Shared Calendar (`/agenda` & `/api/agenda`)**
    - Create, update, and manage shared events backed by Next.js Route Handlers (`app/api/agenda/route.js`) and Supabase.
    - Designed for household/multi-user schedule alignment and conflict prevention.
    - Date helpers and schedule utilities organized in `lib/dates.js`.

- **📈 Habit Tracker (`/tracker`)**
    - Daily habit logging and consistency tracking powered by domain utilities in `lib/habitos.js`.
    - Visual tracking of recurring habits, streaks, and adherence over time.

- **🛒 Collaborative Shopping List (`/compras`)**
    - Centralized household shopping list (`app/compras/page.js`) for quick item entry and check-off.
    - Shared state persisted via Supabase so updates stay synchronized across devices.

- **✅ Task Management (`/tarefas`)**
    - Dedicated workspace (`app/tarefas/page.js`) to organize and track everyday personal and household to-dos.

- **💰 Personal Finances (`/financas`)**
    - Expense and budget tracking view (`app/financas/page.js`) supported by currency formatting and financial helpers in `lib/dinheiro.js`.

---

## 🏗️ Architecture & Tech Stack

The project follows a modular Next.js App Router architecture, separating route views, API route handlers, reusable UI components, and domain/database utilities:

- **Framework:** Next.js (App Router) with JavaScript (`.js` / `.mjs`)
- **Backend / Data Layer:** Next.js Route Handlers (`app/api/*`) and Supabase (`lib/supabase.js`)
- **Styling & Linting:** Global CSS (`app/globals.css`) and ESLint (`eslint.config.mjs`)

### Project Structure

```text
meu-hub/
├── app/
│   ├── agenda/
│   │   └── page.js
│   ├── api/
│   │   └── agenda/
│   │       └── route.js
│   ├── compras/
│   │   └── page.js
│   ├── financas/
│   │   └── page.js
│   ├── tarefas/
│   │   └── page.js
│   ├── tracker/
│   │   └── page.js
│   ├── globals.css
│   ├── layout.js
│   └── page.js
├── components/
│   ├── Eu.js
│   └── Nav.js
├── lib/
│   ├── dates.js
│   ├── dinheiro.js
│   ├── habitos.js
│   └── supabase.js
├── public/
├── .env.local.example
├── .gitignore
├── AGENTS.md
├── eslint.config.mjs
├── next-env.d.ts
└── package.json
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** (v18+ or v20+ recommended) and **npm**
- A **Supabase** project with your project URL and API keys configured

### Local Setup

1. **Clone the repository:**

    ```bash
    git clone https://github.com/VagnerKM/meu-hub.git
    cd meu-hub
    ```

2. **Install dependencies:**

    ```bash
    npm install
    ```

3. **Configure environment variables:**

    ```bash
    cp .env.local.example .env.local
    ```

    Open `.env.local` and fill in your Supabase credentials and local environment settings.

4. **Run the development server:**

    ```bash
    npm run dev
    ```

5. **Access the application:**
    - **Web Interface:** `http://localhost:3000`

---

## 🗺️ Roadmap

- [ ] Expand Next.js API route handlers and validation across all modules (`/compras`, `/financas`, `/tarefas`, `/tracker`).
- [ ] Add Supabase Auth with household/group-based access control.
- [ ] Push/webhook notifications for habit reminders and upcoming events.
- [ ] Monthly habit consistency and finance report exports in CSV/JSON.
- [ ] Two-way synchronization with the Google Calendar API.
