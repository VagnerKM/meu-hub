# 🏠 Personal Hub — Integrated Routine Management

> Centralizing personal and household data into a single application: shared event scheduling, daily habit consistency tracking, and collaborative shopping list management.

---

## 📋 About the Project

**Personal Hub** was built to eliminate the friction and context-switching caused by using multiple disconnected apps for everyday tasks. The system consolidates three core pillars of daily organization into a unified, responsive interface, ensuring low-latency state synchronization across household members.

---

## ✨ Key Features

- **📅 Shared Calendar**
    - Create, update, and delete events with multi-user support.
    - Real-time state synchronization to prevent scheduling conflicts.
    - Filtering by category, priority, and daily/weekly views.

- **📈 Habit Tracker**
    - Daily goal logging with automated streak calculations and adherence rates.
    - Historical data aggregation for weekly and monthly consistency metrics.
    - Support for recurring habits with customizable frequencies.

- **🛒 Collaborative Shopping List**
    - Quick item entry with manual or automated categorization (e.g., Produce, Cleaning, Pantry).
    - Optimistic UI updates for instant item check-off while shopping.
    - Frequently purchased items history to speed up list creation.

---

## 🏗️ Architecture & Tech Stack

The project follows a decoupled modular architecture, separating the presentation layer from business logic and data persistence.

- **Frontend:** `[e.g., React / Next.js / TypeScript / Tailwind CSS]` — Reactive state management and responsive UI.
- **Backend / API:** `[e.g., Python (FastAPI) / Node.js]` — RESTful API documented via OpenAPI/Swagger, handling business rules and schema validation.
- **Database:** `[e.g., PostgreSQL / SQLite / Supabase]` — Relational data modeling ensuring referential integrity across users, events, and historical logs.
- **Infrastructure & Deployment:** `[e.g., Docker / Docker Compose / GitHub Actions]` — Containerized setup for parity between development and production environments.

### Project Structure

```text
meu-hub/
├── backend/                # API and business logic
│   ├── app/
│   │   ├── models/         # Database models (ORM)
│   │   ├── schemas/        # Input/output validation (Pydantic/Zod)
│   │   ├── routes/         # Endpoints (calendar, habits, shopping)
│   │   └── services/       # Aggregation and synchronization logic
│   └── tests/              # Unit and integration tests
├── frontend/               # Client application
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── hooks/          # Custom API consumption hooks
│   │   └── pages/          # Main Hub views
└── docker-compose.yml      # Service orchestration
```

---

## 🚀 Getting Started

### Prerequisites

- `[Docker & Docker Compose]` or `[Node.js v20+ & Python 3.11+]`

### Local Setup

1. **Clone the repository:**

    ```bash
    git clone https://github.com/VagnerKM/meu-hub.git
    cd meu-hub
    ```

2. **Configure environment variables:**

    ```bash
    cp .env.example .env
    ```

3. **Spin up the containers:**

    ```bash
    docker-compose up --build
    ```

4. **Access the application:**
    - **Web Interface:** `http://localhost:3000`
    - **API Documentation (Swagger):** `http://localhost:8000/docs`

---

## 🗺️ Roadmap

- [ ] OAuth2 / JWT authentication with household/group-based access control.
- [ ] Push/webhook notifications for habit reminders and upcoming events.
- [ ] Monthly consistency report exports in CSV/JSON.
- [ ] Two-way synchronization with the Google Calendar API.
